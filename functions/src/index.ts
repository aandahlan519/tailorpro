import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentWrittenWithAuthContext } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions';
import { defineBoolean, defineString } from 'firebase-functions/params';
import { getStorage } from 'firebase-admin/storage';
import { GoogleAuth } from 'google-auth-library';
import { z } from 'zod';

if (!getApps().length) initializeApp();

const db = getFirestore();
const auth = getAuth();
const region = 'asia-southeast2';
const tenantId = 'dahlan-tailor';
const allowedOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173', 'https://tailor-pro-4cc80.web.app'];
const ownerEmail = defineString('TAILORPRO_OWNER_EMAIL');
const cashierEmail = defineString('TAILORPRO_CASHIER_EMAIL');
const backupBucket = defineString('TAILORPRO_BACKUP_BUCKET', { default: '' });
const enforceAppCheck = defineBoolean('TAILORPRO_ENFORCE_APP_CHECK', { default: false });

const orderSchema = z.object({
  id: z.string().min(1).max(128),
  code: z.string().min(1).max(50),
  customerId: z.string().min(1).max(128),
  productId: z.string().min(1).max(128),
  quantity: z.number().int().positive().max(10000),
  unitPrice: z.number().int().nonnegative().max(1_000_000_000),
  status: z.enum(['dalam_proses', 'menunggu_kain', 'selesai']),
  modelNotes: z.string().max(1000),
  sizeNotes: z.string().max(1000),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
});

const paymentSchema = z.object({
  id: z.string().min(1).max(128),
  orderId: z.string().min(1).max(128),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  type: z.enum(['dp', 'pelunasan']),
  note: z.string().max(500),
});

function parseInput<T>(schema: z.ZodType<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new HttpsError('invalid-argument', 'Data request tidak valid.');
  return parsed.data;
}

async function requireIdentity(request: { auth?: { uid: string; token: Record<string, unknown> } | undefined }) {
  const identity = request.auth;
  if (!identity) throw new HttpsError('unauthenticated', 'Login diperlukan.');
  if (identity.token.tenantId !== tenantId) throw new HttpsError('permission-denied', 'Tenant tidak valid.');
  if (!['owner', 'kasir'].includes(String(identity.token.role))) {
    throw new HttpsError('permission-denied', 'Akses khusus Owner dan Kasir.');
  }
  const member = await db.doc(`tenants/${tenantId}/users/${identity.uid}`).get();
  if (!member.exists || member.get('role') !== identity.token.role) {
    throw new HttpsError('permission-denied', 'Role akun sudah berubah atau tidak aktif.');
  }
  return identity;
}

async function requireOwner(request: { auth?: { uid: string; token: Record<string, unknown> } | undefined }) {
  const identity = await requireIdentity(request);
  if (identity.token.role !== 'owner') throw new HttpsError('permission-denied', 'Akses khusus Owner.');
  return identity;
}

function resolveApprovedRole(email: string | undefined, verified: boolean) {
  if (!email || !verified) return null;
  const normalized = email.toLowerCase();
  if (normalized === ownerEmail.value().toLowerCase()) return 'owner' as const;
  if (normalized === cashierEmail.value().toLowerCase()) return 'kasir' as const;
  return null;
}

export const ensureMyRole = onCall({ region, cors: allowedOrigins }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login diperlukan.');
  const user = await auth.getUser(request.auth.uid);
  const assignedRole = user.customClaims?.tenantId === tenantId
    && ['owner', 'kasir', 'customer'].includes(String(user.customClaims?.role))
    ? user.customClaims?.role as 'owner' | 'kasir' | 'customer'
    : null;
  const role = assignedRole
    ?? resolveApprovedRole(user.email, user.emailVerified);
  if (!role) throw new HttpsError('permission-denied', 'Email belum terdaftar untuk TailorPro.');

  const memberRef = db.doc(`tenants/${tenantId}/users/${user.uid}`);
  const existingMember = await memberRef.get();
  if (role === 'customer' && (
    !existingMember.exists
    || existingMember.get('role') !== 'customer'
    || typeof existingMember.get('customerId') !== 'string'
  )) {
    throw new HttpsError('permission-denied', 'Akun customer belum terhubung ke profil pelanggan.');
  }

  const claims = { ...(user.customClaims ?? {}), role, tenantId };
  await auth.setCustomUserClaims(user.uid, claims);
  await memberRef.set({
    id: user.uid,
    email: user.email,
    name: user.displayName ?? user.email,
    avatar: user.photoURL ?? '',
    role,
    provider: user.providerData.map((item) => item.providerId).join(','),
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  if (!assignedRole) {
    await db.collection(`tenants/${tenantId}/auditLogs`).add({
      action: 'role.claims_assigned',
      actorUid: user.uid,
      targetUid: user.uid,
      role,
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  return { role, tenantId };
});

export const setUserRole = onCall({ region, cors: allowedOrigins, enforceAppCheck: enforceAppCheck.value() }, async (request) => {
  const actor = await requireOwner(request);
  const input = parseInput(z.object({
    email: z.string().email(),
    role: z.enum(['owner', 'kasir']),
  }), request.data);
  const target = await auth.getUserByEmail(input.email);
  if (!target.emailVerified) {
    throw new HttpsError('failed-precondition', 'Email pengguna harus diverifikasi terlebih dahulu.');
  }
  const claims = { ...(target.customClaims ?? {}), role: input.role, tenantId };
  await auth.setCustomUserClaims(target.uid, claims);
  await db.doc(`tenants/${tenantId}/users/${target.uid}`).set({
    id: target.uid,
    email: target.email,
    name: target.displayName ?? target.email,
    avatar: target.photoURL ?? '',
    role: input.role,
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
  await db.collection(`tenants/${tenantId}/auditLogs`).add({
    action: 'role.changed',
    actorUid: actor.uid,
    targetUid: target.uid,
    role: input.role,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { uid: target.uid, role: input.role };
});

export const updateMyProfile = onCall({ region, cors: allowedOrigins }, async (request) => {
  const identity = await requireIdentity(request);
  const authTime = Number(identity.token.auth_time ?? 0);
  if (Date.now() / 1000 - authTime > 300) {
    throw new HttpsError('failed-precondition', 'Login ulang diperlukan sebelum mengubah profil.');
  }
  const input = parseInput(z.object({
    name: z.string().trim().min(1).max(100),
  }), request.data);
  const user = await auth.updateUser(identity.uid, { displayName: input.name });
  await db.doc(`tenants/${tenantId}/users/${identity.uid}`).set({
    name: input.name,
    email: user.email,
    avatar: user.photoURL ?? '',
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });
  return { name: input.name };
});

export const migrateLegacyData = onCall({ region, cors: allowedOrigins, enforceAppCheck: enforceAppCheck.value() }, async (request) => {
  const actor = await requireOwner(request);
  const migrationId = '002-paid-total-backfill';
  const markerRef = db.doc(`migrations/${migrationId}`);
  const marker = await markerRef.get();
  if (marker.exists) return { migrated: false };

  const [existingPayments, existingOrders] = await Promise.all([
    db.collection(`tenants/${tenantId}/payments`).get(),
    db.collection(`tenants/${tenantId}/orders`).get(),
  ]);
  const actualPaid = new Map<string, number>();
  const existingOrderIds = new Set(existingOrders.docs.map((order) => order.id));
  for (const payment of existingPayments.docs) {
    const orderId = payment.get('orderId');
    const amount = Number(payment.get('amount') ?? 0);
    if (
      typeof orderId !== 'string'
      || !existingOrderIds.has(orderId)
      || !Number.isSafeInteger(amount)
      || amount <= 0
    ) {
      throw new HttpsError('failed-precondition', `Data pembayaran tidak valid: ${payment.id}.`);
    }
    const updatedTotal = (actualPaid.get(orderId) ?? 0) + amount;
    if (!Number.isSafeInteger(updatedTotal)) {
      throw new HttpsError('failed-precondition', `Total pembayaran tidak valid untuk pesanan ${orderId}.`);
    }
    actualPaid.set(orderId, updatedTotal);
  }
  for (let offset = 0; offset < existingOrders.docs.length; offset += 400) {
    const batch = db.batch();
    let updateCount = 0;
    existingOrders.docs.slice(offset, offset + 400).forEach((order) => {
      const actualTotal = actualPaid.get(order.id) ?? 0;
      if (Number(order.get('paidTotal') ?? 0) !== actualTotal) {
        batch.update(order.ref, {
          paidTotal: actualTotal,
          updatedAt: FieldValue.serverTimestamp(),
        });
        updateCount += 1;
      }
    });
    if (updateCount) await batch.commit();
  }

  const migrationRecorded = await db.runTransaction(async (transaction) => {
    const currentMarker = await transaction.get(markerRef);
    if (currentMarker.exists) return false;
    transaction.create(markerRef, {
      workspaceId: tenantId,
      version: 2,
      completedBy: actor.uid,
      completedRole: 'owner',
      completedAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
  if (migrationRecorded) {
    await db.collection(`tenants/${tenantId}/auditLogs`).add({
      action: 'migration.paid_total_backfilled',
      actorUid: actor.uid,
      documentCount: existingOrders.size,
      createdAt: FieldValue.serverTimestamp(),
    });
  }
  return { migrated: migrationRecorded };
});

export const saveOrderWithPayment = onCall({ region, cors: allowedOrigins, enforceAppCheck: enforceAppCheck.value() }, async (request) => {
  const actor = await requireIdentity(request);
  const input = parseInput(z.object({
    order: orderSchema,
    initialPayment: paymentSchema.optional(),
  }), request.data);
  const order = input.order;
  if (input.initialPayment && input.initialPayment.orderId !== order.id) {
    throw new HttpsError('invalid-argument', 'Pembayaran tidak cocok dengan pesanan.');
  }
  const orderRef = db.doc(`tenants/${tenantId}/orders/${order.id}`);
  const customerRef = db.doc(`tenants/${tenantId}/customers/${order.customerId}`);
  const productRef = db.doc(`tenants/${tenantId}/products/${order.productId}`);
  const sequenceRef = db.doc(`tenants/${tenantId}/metadata/order-sequences`);
  const migrationRef = db.doc('migrations/002-paid-total-backfill');
  const paymentRef = input.initialPayment
    ? db.doc(`tenants/${tenantId}/payments/${input.initialPayment.id}`)
    : null;

  const savedCode = await db.runTransaction(async (transaction) => {
    const [snapshot, sequenceSnapshot, customerSnapshot, productSnapshot, migrationSnapshot] = await Promise.all([
      transaction.get(orderRef),
      transaction.get(sequenceRef),
      transaction.get(customerRef),
      transaction.get(productRef),
      transaction.get(migrationRef),
    ]);
    if (!migrationSnapshot.exists) {
      throw new HttpsError('failed-precondition', 'Owner harus menyelesaikan migrasi saldo sebelum membuat pesanan.');
    }
    if (!customerSnapshot.exists || !productSnapshot.exists) {
      throw new HttpsError('failed-precondition', 'Pelanggan atau produk tidak ditemukan.');
    }
    const previousPaid = snapshot.exists ? Number(snapshot.get('paidTotal') ?? 0) : 0;
    const orderTotal = order.unitPrice * order.quantity;
    if (!Number.isSafeInteger(orderTotal) || previousPaid < 0 || !Number.isSafeInteger(previousPaid)) {
      throw new HttpsError('failed-precondition', 'Nilai pesanan atau total pembayaran tidak valid.');
    }
    if (snapshot.exists && input.initialPayment) {
      throw new HttpsError('invalid-argument', 'Uang muka hanya dapat dicatat saat membuat pesanan.');
    }
    if (orderTotal < previousPaid) {
      throw new HttpsError('failed-precondition', 'Total baru di bawah jumlah yang sudah dibayar.');
    }
    if (input.initialPayment && input.initialPayment.amount > orderTotal) {
      throw new HttpsError('invalid-argument', 'Uang muka melebihi total pesanan.');
    }

    let code = order.code;
    if (!snapshot.exists) {
      const currentSequence = (sequenceSnapshot.get('seq') ?? {}) as Record<string, number>;
      const year = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
      }).format(new Date());
      const next = Number(currentSequence[year] ?? 1);
      if (!Number.isSafeInteger(next) || next < 1) {
        throw new HttpsError('failed-precondition', 'Nomor urut pesanan tidak valid.');
      }
      code = `PJ-${year}-${String(next).padStart(4, '0')}`;
      transaction.set(sequenceRef, {
        seq: { ...currentSequence, [year]: next + 1 },
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    }

    transaction.set(orderRef, {
      ...order,
      code,
      paidTotal: input.initialPayment?.amount ?? previousPaid,
      updatedAt: FieldValue.serverTimestamp(),
      createdAt: snapshot.exists ? snapshot.get('createdAt') : order.createdAt,
    }, { merge: true });

    if (paymentRef && input.initialPayment) {
      transaction.create(paymentRef, {
        ...input.initialPayment,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    transaction.create(db.collection(`tenants/${tenantId}/auditLogs`).doc(), {
      action: snapshot.exists ? 'order.updated' : 'order.created',
      actorUid: actor.uid,
      resourceId: order.id,
      createdAt: FieldValue.serverTimestamp(),
    });
    return code;
  });
  return { ok: true, code: savedCode };
});

export const addPayment = onCall({ region, cors: allowedOrigins, enforceAppCheck: enforceAppCheck.value() }, async (request) => {
  const actor = await requireIdentity(request);
  const payment = parseInput(paymentSchema, request.data);
  const orderRef = db.doc(`tenants/${tenantId}/orders/${payment.orderId}`);
  const paymentRef = db.doc(`tenants/${tenantId}/payments/${payment.id}`);
  const migrationRef = db.doc('migrations/002-paid-total-backfill');

  await db.runTransaction(async (transaction) => {
    const [orderSnapshot, migrationSnapshot] = await Promise.all([
      transaction.get(orderRef),
      transaction.get(migrationRef),
    ]);
    if (!migrationSnapshot.exists) {
      throw new HttpsError('failed-precondition', 'Owner harus menyelesaikan migrasi saldo sebelum mencatat pembayaran.');
    }
    if (!orderSnapshot.exists) throw new HttpsError('not-found', 'Pesanan tidak ditemukan.');
    const orderTotal = Number(orderSnapshot.get('unitPrice')) * Number(orderSnapshot.get('quantity'));
    const paid = Number(orderSnapshot.get('paidTotal') ?? 0);
    if (!Number.isSafeInteger(orderTotal) || !Number.isSafeInteger(paid) || paid < 0) {
      throw new HttpsError('failed-precondition', 'Saldo pesanan tidak valid.');
    }
    if (payment.amount > orderTotal - paid) {
      throw new HttpsError('failed-precondition', 'Pembayaran melebihi sisa tagihan.');
    }
    transaction.create(paymentRef, {
      ...payment,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.update(orderRef, {
      paidTotal: paid + payment.amount,
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(db.collection(`tenants/${tenantId}/auditLogs`).doc(), {
      action: 'payment.created',
      actorUid: actor.uid,
      resourceId: payment.id,
      orderId: payment.orderId,
      amount: payment.amount,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  return { ok: true };
});

export const deleteOrder = onCall({ region, cors: allowedOrigins, enforceAppCheck: enforceAppCheck.value() }, async (request) => {
  const actor = await requireIdentity(request);
  const input = parseInput(z.object({ orderId: z.string().min(1).max(128) }), request.data);
  const orderRef = db.doc(`tenants/${tenantId}/orders/${input.orderId}`);
  await db.runTransaction(async (transaction) => {
    const order = await transaction.get(orderRef);
    if (!order.exists) return;
    const payments = await transaction.get(
      db.collection(`tenants/${tenantId}/payments`).where('orderId', '==', input.orderId),
    );
    transaction.delete(orderRef);
    payments.docs.forEach((payment) => transaction.delete(payment.ref));
    transaction.create(db.collection(`tenants/${tenantId}/auditLogs`).doc(), {
      action: 'order.deleted',
      actorUid: actor.uid,
      resourceId: input.orderId,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  return { ok: true };
});

export const auditTenantWrite = onDocumentWrittenWithAuthContext({
  document: `tenants/${tenantId}/{collectionName}/{documentId}`,
  region,
}, async (event) => {
  if (event.authType === 'service_account') return;
  const collectionName = event.params.collectionName;
  if (!['customers', 'products', 'orders', 'payments', 'expenses', 'fabrics'].includes(collectionName)) return;
  const before = event.data?.before.exists;
  const after = event.data?.after.exists;
  const action = !before && after ? 'created' : before && !after ? 'deleted' : 'updated';
  await db.collection(`tenants/${tenantId}/auditLogs`).add({
    action: `${collectionName}.${action}`,
    actorUid: event.authId ?? 'system',
    resourceId: event.params.documentId,
    createdAt: FieldValue.serverTimestamp(),
  });
});

export const scheduledFirestoreBackup = onSchedule({
  schedule: 'every day 02:00',
  timeZone: 'Asia/Jakarta',
  region,
}, async () => {
  const bucket = backupBucket.value().trim();
  if (!bucket) {
    logger.error('Firestore backup skipped: TAILORPRO_BACKUP_BUCKET is not configured.');
    throw new Error('TAILORPRO_BACKUP_BUCKET is required for scheduled Firestore backups.');
  }
  const googleAuth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] });
  const client = await googleAuth.getClient();
  const projectId = await googleAuth.getProjectId();
  const response = await client.request({
    url: `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default):exportDocuments`,
    method: 'POST',
    data: {
      outputUriPrefix: `gs://${bucket}/firestore/${new Date().toISOString().slice(0, 10)}/${Date.now()}`,
      collectionIds: [],
    },
  });
  logger.info('Firestore backup export started.', { operation: response.data });

  const bucketName = bucket.replace(/^gs:\/\//, '');
  const storageBucket = getStorage().bucket(bucketName);
  const [files] = await storageBucket.getFiles({ prefix: 'firestore/' });
  const retentionCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const expiredFiles = files.filter((file) => {
    const createdAt = file.metadata.timeCreated ? Date.parse(file.metadata.timeCreated) : NaN;
    return Number.isFinite(createdAt) && createdAt < retentionCutoff;
  });
  await Promise.all(expiredFiles.map((file) => file.delete()));
  logger.info('Expired Firestore backup files removed.', { count: expiredFiles.length });
});
