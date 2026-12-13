const { applicationDefault, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { FieldValue, getFirestore } = require('firebase-admin/firestore');

const tenantId = 'dahlan-tailor';
const projectId = process.env.GCLOUD_PROJECT;

if (!projectId) {
  throw new Error('Set GCLOUD_PROJECT sebelum menjalankan skrip.');
}

initializeApp({ credential: applicationDefault(), projectId });

const auth = getAuth();
const db = getFirestore();

async function provision(email, role) {
  if (!email || !['owner', 'kasir'].includes(role)) {
    throw new Error('Gunakan: node scripts/spark-admin.cjs provision <email> <owner|kasir>');
  }

  const user = await auth.getUserByEmail(email.trim().toLowerCase());
  if (!user.emailVerified) {
    throw new Error('Akun Firebase Auth harus memiliki email terverifikasi.');
  }

  const membershipRef = db.doc(`tenants/${tenantId}/users/${user.uid}`);
  const membership = await membershipRef.get();
  const tenantRef = db.doc(`tenants/${tenantId}`);
  const tenant = await tenantRef.get();

  if (!tenant.exists) {
    await tenantRef.set({
      id: tenantId,
      name: process.env.TAILORPRO_TENANT_NAME || 'Tailor Pro',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await membershipRef.set({
    id: user.uid,
    name: user.displayName || email,
    email: user.email || email,
    role,
    avatar: user.photoURL || '',
    ...(!membership.exists ? { createdAt: FieldValue.serverTimestamp() } : {}),
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  await auth.setCustomUserClaims(user.uid, {
    ...(user.customClaims || {}),
    role,
    tenantId,
  });

  console.log(`Role ${role} dan tenant ${tenantId} diberikan kepada ${user.email}.`);
  console.log('Minta pengguna logout lalu login kembali agar token custom claims diperbarui.');
}

async function provisionCustomer(email, customerId) {
  if (!email || !customerId) {
    throw new Error('Gunakan: node scripts/spark-admin.cjs provision-customer <email> <customerId>');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await auth.getUserByEmail(normalizedEmail);
  if (!user.emailVerified || !user.email) {
    throw new Error('Akun Firebase Auth harus memiliki email terverifikasi.');
  }
  if (
    (user.customClaims?.role && user.customClaims.role !== 'customer')
    || (user.customClaims?.tenantId && user.customClaims.tenantId !== tenantId)
  ) {
    throw new Error('Akun sudah memiliki role operasional atau terhubung ke tenant lain.');
  }

  const customerRef = db.doc(`tenants/${tenantId}/customers/${customerId}`);
  const accountRef = db.doc(`tenants/${tenantId}/customerAccounts/${customerId}`);
  const membershipRef = db.doc(`tenants/${tenantId}/users/${user.uid}`);
  const auditRef = db.collection(`tenants/${tenantId}/auditLogs`).doc();
  const customers = await db.collection(`tenants/${tenantId}/customers`).get();
  const emailMatches = customers.docs.filter((customer) =>
    String(customer.get('email') || '').trim().toLowerCase() === normalizedEmail,
  );
  if (emailMatches.length !== 1 || emailMatches[0].id !== customerId) {
    throw new Error('Email harus cocok dengan tepat satu profil customer yang dipilih.');
  }

  await db.runTransaction(async (transaction) => {
    const [customer, account, membership] = await Promise.all([
      transaction.get(customerRef),
      transaction.get(accountRef),
      transaction.get(membershipRef),
    ]);

    if (!customer.exists) throw new Error(`Profil customer tidak ditemukan: ${customerId}.`);
    if (String(customer.get('email') || '').trim().toLowerCase() !== normalizedEmail) {
      throw new Error('Email akun harus sama dengan email pada profil customer.');
    }
    if (account.exists && account.get('uid') !== user.uid) {
      throw new Error('Profil customer sudah terhubung ke akun lain.');
    }
    if (
      membership.exists
      && (membership.get('role') !== 'customer'
        || (membership.get('customerId') && membership.get('customerId') !== customerId))
    ) {
      throw new Error('Akun sudah terhubung ke role atau profil customer lain.');
    }

    transaction.set(accountRef, {
      uid: user.uid,
      email: normalizedEmail,
      ...(!account.exists ? { createdAt: FieldValue.serverTimestamp() } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    transaction.set(membershipRef, {
      id: user.uid,
      name: user.displayName || customer.get('name') || normalizedEmail,
      email: normalizedEmail,
      role: 'customer',
      customerId,
      avatar: user.photoURL || '',
      ...(!membership.exists ? { createdAt: FieldValue.serverTimestamp() } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    transaction.set(auditRef, {
      action: 'customer.account.provisioned',
      actorUid: 'admin-sdk',
      targetUid: user.uid,
      resourceId: customerId,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await auth.setCustomUserClaims(user.uid, {
    ...(user.customClaims || {}),
    role: 'customer',
    tenantId,
  });

  console.log(`Akun ${normalizedEmail} dihubungkan ke profil customer ${customerId}.`);
  console.log('Minta customer logout lalu login kembali agar token role diperbarui.');
}

async function backfillPaidTotal() {
  const ordersRef = db.collection(`tenants/${tenantId}/orders`);
  const paymentsRef = db.collection(`tenants/${tenantId}/payments`);
  const [orders, payments] = await Promise.all([ordersRef.get(), paymentsRef.get()]);
  const existingOrderIds = new Set(orders.docs.map((order) => order.id));
  const totals = new Map();
  const latestPayments = new Map();

  for (const payment of payments.docs) {
    const orderId = payment.get('orderId');
    const amount = payment.get('amount');
    if (
      typeof orderId !== 'string'
      || !existingOrderIds.has(orderId)
      || !Number.isSafeInteger(amount)
      || amount <= 0
    ) {
      throw new Error(`Data pembayaran tidak valid: ${payment.id}.`);
    }

    const nextTotal = (totals.get(orderId) || 0) + amount;
    if (!Number.isSafeInteger(nextTotal)) {
      throw new Error(`Total pembayaran tidak valid untuk pesanan ${orderId}.`);
    }
    totals.set(orderId, nextTotal);

    const previous = latestPayments.get(orderId);
    const date = String(payment.get('date') || '');
    if (!previous || date > previous.date || (date === previous.date && payment.id > previous.id)) {
      latestPayments.set(orderId, { id: payment.id, date });
    }
  }

  const updates = [];
  for (const order of orders.docs) {
    const paidTotal = totals.get(order.id) || 0;
    const total = Number(order.get('unitPrice')) * Number(order.get('quantity'));
    if (!Number.isSafeInteger(total) || total < 0 || paidTotal > total) {
      throw new Error(`Total pembayaran melampaui nilai pesanan ${order.id}.`);
    }

    const lastPaymentId = latestPayments.get(order.id)?.id || null;
    if (
      order.get('paidTotal') !== paidTotal
      || (order.get('lastPaymentId') ?? null) !== lastPaymentId
    ) {
      updates.push({ ref: order.ref, paidTotal, lastPaymentId });
    }
  }

  for (let offset = 0; offset < updates.length; offset += 400) {
    const batch = db.batch();
    for (const update of updates.slice(offset, offset + 400)) {
      batch.update(update.ref, {
        paidTotal: update.paidTotal,
        lastPaymentId: update.lastPaymentId,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  }

  console.log(`Backfill selesai: ${updates.length} pesanan diperbarui dari ${payments.size} pembayaran.`);
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'provision') {
    await provision(args[0], args[1]);
  } else if (command === 'provision-customer') {
    await provisionCustomer(args[0], args[1]);
  } else if (command === 'backfill-paid-total') {
    await backfillPaidTotal();
  } else {
    throw new Error(
      'Gunakan: node scripts/spark-admin.cjs provision <email> <owner|kasir>\n'
      + '       node scripts/spark-admin.cjs provision-customer <email> <customerId>\n'
      + '       node scripts/spark-admin.cjs backfill-paid-total',
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
