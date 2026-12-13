import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  writeBatch,
  serverTimestamp,
  runTransaction,
  query,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { getIdTokenResult } from 'firebase/auth';
import { auth, db as firestore } from '../lib/firebase';
import type { Customer, Expense, Fabric, Order, Payment, Product, StoreProfile } from '../types';
import { customerSchema, expenseSchema, fabricSchema, orderSchema, paymentSchema, productSchema, storeProfileSchema } from '../lib/validation';

const TENANT_ID = 'dahlan-tailor';

function tenantCollection(name: string) {
  return collection(firestore, 'tenants', TENANT_ID, name);
}

function auditRecord(action: string, resourceId: string, orderId?: string, amount?: number) {
  const actor = requireAuth();
  return {
    ref: doc(tenantCollection('auditLogs')),
    data: {
      action,
      actorUid: actor.uid,
      resourceId,
      ...(orderId ? { orderId } : {}),
      ...(amount === undefined ? {} : { amount }),
      createdAt: serverTimestamp(),
    },
  };
}

function tenantDoc(collectionName: string, id: string) {
  return doc(firestore, 'tenants', TENANT_ID, collectionName, id);
}

function requireAuth() {
  if (!auth.currentUser) throw new Error('Sesi Firebase tidak ditemukan.');
  return auth.currentUser;
}

async function readCollection<T>(name: string): Promise<T[]> {
  requireAuth();
  const snapshot = await getDocs(tenantCollection(name));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as T);
}

function timestamps(createdAt?: string) {
  return {
    createdAt: createdAt ?? serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export interface TailorProApi {
  auth: {
    ensureRole: () => Promise<'owner' | 'kasir' | 'customer'>;
  };
  customerPortal: {
    profile: () => Promise<Customer>;
    orders: () => Promise<Order[]>;
    payments: (orderIds: string[]) => Promise<Payment[]>;
    products: () => Promise<Product[]>;
  };
  users: {
    saveProfile: (value: { name: string }) => Promise<void>;
  };
  customers: {
    list: () => Promise<Customer[]>;
    get: (id: string) => Promise<Customer | null>;
    save: (value: Customer) => Promise<void>;
    remove: (id: string) => Promise<void>;
  };
  products: {
    list: () => Promise<Product[]>;
    get: (id: string) => Promise<Product | null>;
    save: (value: Product) => Promise<void>;
    remove: (id: string) => Promise<void>;
  };
  orders: {
    list: () => Promise<Order[]>;
    get: (id: string) => Promise<Order | null>;
    save: (id: string, changes: Partial<Pick<Order,
      'customerId' | 'productId' | 'quantity' | 'unitPrice' | 'status' |
      'modelNotes' | 'sizeNotes' | 'dueDate' | 'completedAt'
    >>) => Promise<void>;
    remove: (id: string) => Promise<void>;
    saveTransactional: (value: Order, initialPayment?: Payment) => Promise<string>;
  };
  payments: {
    list: () => Promise<Payment[]>;
    addTransactional: (value: Payment) => Promise<void>;
  };
  expenses: {
    list: () => Promise<Expense[]>;
    save: (value: Expense) => Promise<void>;
    remove: (id: string) => Promise<void>;
  };
  fabrics: {
    list: () => Promise<Fabric[]>;
    save: (value: Fabric) => Promise<void>;
  };
  store: {
    get: () => Promise<StoreProfile | null>;
    save: (value: StoreProfile) => Promise<void>;
  };
  notifications: {
    savePreferences: (value: DocumentData) => Promise<void>;
  };
}

async function getOne<T>(collectionName: string, id: string): Promise<T | null> {
  requireAuth();
  const snapshot = await getDoc(tenantDoc(collectionName, id));
  return snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as T) : null;
}

async function getCustomerProfile(): Promise<Customer> {
  const currentUser = requireAuth();
  const member = await getDoc(tenantDoc('users', currentUser.uid));
  const customerId = member.data()?.customerId;
  if (!member.exists() || member.get('role') !== 'customer' || typeof customerId !== 'string') {
    throw new Error('Akun belum terhubung ke profil pelanggan.');
  }
  const customer = await getOne<Customer>('customers', customerId);
  if (!customer) throw new Error('Profil pelanggan tidak ditemukan. Hubungi toko.');
  return customer;
}

async function getCustomerOrders(): Promise<Order[]> {
  const customer = await getCustomerProfile();
  const snapshot = await getDocs(query(
    tenantCollection('orders'),
    where('customerId', '==', customer.id),
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Order);
}

async function getCustomerPayments(orderIds: string[]): Promise<Payment[]> {
  requireAuth();
  const uniqueIds = Array.from(new Set(orderIds));
  const chunks: string[][] = [];
  for (let offset = 0; offset < uniqueIds.length; offset += 30) {
    chunks.push(uniqueIds.slice(offset, offset + 30));
  }
  const snapshots = await Promise.all(chunks.map((ids) => getDocs(query(
    tenantCollection('payments'),
    where('orderId', 'in', ids),
  ))));
  return snapshots.flatMap((snapshot) =>
    snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Payment),
  );
}

async function saveOne(collectionName: string, value: { id: string }, createdAt?: string) {
  requireAuth();
  const batch = writeBatch(firestore);
  const audit = auditRecord(`${collectionName}.upsert`, value.id);
  batch.set(
    tenantDoc(collectionName, value.id),
    { ...value, ...timestamps(createdAt) },
  );
  batch.set(audit.ref, audit.data);
  await batch.commit();
}

async function removeOne(collectionName: string, id: string) {
  requireAuth();
  const batch = writeBatch(firestore);
  const audit = auditRecord(`${collectionName}.delete`, id);
  batch.delete(tenantDoc(collectionName, id));
  batch.set(audit.ref, audit.data);
  await batch.commit();
}

export const tailorProApi: TailorProApi = {
  auth: {
    ensureRole: async () => {
      const currentUser = requireAuth();
      const token = await getIdTokenResult(currentUser);
      if (token.claims.tenantId !== TENANT_ID || !['owner', 'kasir', 'customer'].includes(String(token.claims.role))) {
        throw new Error('Role belum disiapkan. Minta administrator menjalankan skrip provisioning Spark.');
      }
      return token.claims.role as 'owner' | 'kasir' | 'customer';
    },
  },
  customerPortal: {
    profile: getCustomerProfile,
    orders: getCustomerOrders,
    payments: getCustomerPayments,
    products: async () => {
      requireAuth();
      const snapshot = await getDocs(query(tenantCollection('products'), where('active', '==', true)));
      return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Product);
    },
  },
  users: {
    saveProfile: async (value) => {
      const currentUser = requireAuth();
      await setDoc(tenantDoc('users', currentUser.uid), {
        name: value.name,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    },
  },
  customers: {
    list: () => readCollection<Customer>('customers'),
    get: (id) => getOne<Customer>('customers', id),
    save: (value) => saveOne('customers', customerSchema.parse(value), value.createdAt),
    remove: (id) => removeOne('customers', id),
  },
  products: {
    list: () => readCollection<Product>('products'),
    get: (id) => getOne<Product>('products', id),
    save: (value) => saveOne('products', productSchema.parse(value)),
    remove: (id) => removeOne('products', id),
  },
  orders: {
    list: () => readCollection<Order>('orders'),
    get: (id) => getOne<Order>('orders', id),
    save: async (id, changes) => {
      requireAuth();
      const patch = {
        ...(changes.customerId === undefined ? {} : { customerId: changes.customerId }),
        ...(changes.productId === undefined ? {} : { productId: changes.productId }),
        ...(changes.quantity === undefined ? {} : { quantity: changes.quantity }),
        ...(changes.unitPrice === undefined ? {} : { unitPrice: changes.unitPrice }),
        ...(changes.status === undefined ? {} : { status: changes.status }),
        ...(changes.modelNotes === undefined ? {} : { modelNotes: changes.modelNotes }),
        ...(changes.sizeNotes === undefined ? {} : { sizeNotes: changes.sizeNotes }),
        ...(changes.dueDate === undefined ? {} : { dueDate: changes.dueDate }),
        ...(changes.completedAt === undefined ? {} : { completedAt: changes.completedAt }),
      };
      if (Object.keys(patch).length === 0) throw new Error('Tidak ada perubahan pesanan untuk disimpan.');
      const batch = writeBatch(firestore);
      const audit = auditRecord('orders.update', id);
      batch.update(tenantDoc('orders', id), { ...patch, updatedAt: serverTimestamp() });
      batch.set(audit.ref, audit.data);
      await batch.commit();
    },
    saveTransactional: async (value, initialPayment) => {
      requireAuth();
      const order = orderSchema.parse(value);
      const payment = initialPayment ? paymentSchema.parse(initialPayment) : undefined;
      if (payment && payment.orderId !== order.id) throw new Error('Pembayaran tidak cocok dengan pesanan.');

      const orderRef = tenantDoc('orders', order.id);
      const sequenceRef = tenantDoc('metadata', 'order-sequences');
      const customerRef = tenantDoc('customers', order.customerId);
      const productRef = tenantDoc('products', order.productId);
      const paymentRef = payment ? tenantDoc('payments', payment.id) : null;

      return runTransaction(firestore, async (transaction) => {
        const [existing, sequenceSnapshot, customer, product] = await Promise.all([
          transaction.get(orderRef),
          transaction.get(sequenceRef),
          transaction.get(customerRef),
          transaction.get(productRef),
        ]);
        if (!customer.exists() || !product.exists()) {
          throw new Error('Pelanggan atau produk tidak ditemukan.');
        }

        const orderAudit = auditRecord(existing.exists() ? 'orders.update' : 'orders.create', order.id);
        const orderTotal = order.unitPrice * order.quantity;
        const paid = existing.exists() ? Number(existing.get('paidTotal') ?? 0) : 0;
        if (existing.exists() && typeof existing.get('paidTotal') !== 'number') {
          throw new Error('Saldo pesanan lama harus dimigrasikan oleh administrator terlebih dahulu.');
        }
        if (!Number.isSafeInteger(orderTotal) || !Number.isSafeInteger(paid) || paid < 0) {
          throw new Error('Total pesanan atau saldo pembayaran tidak valid.');
        }
        if (existing.exists() && payment) {
          throw new Error('Uang muka hanya dapat dicatat saat membuat pesanan.');
        }
        if (orderTotal < paid) {
          throw new Error('Total baru lebih kecil dari pembayaran yang sudah masuk.');
        }
        if (payment && payment.amount > orderTotal) {
          throw new Error('Uang muka melebihi total pesanan.');
        }

        const sequenceData = sequenceSnapshot.exists() ? sequenceSnapshot.data().seq ?? {} : {};
        const year = /^\D*(\d{4})/.exec(order.code)?.[1] ?? String(new Date().getFullYear());
        const sequence = Number(sequenceData[year] ?? 1);
        if (!existing.exists() && (!Number.isSafeInteger(sequence) || sequence < 1)) {
          throw new Error('Nomor urut pesanan tidak valid.');
        }
        const code = existing.exists()
          ? order.code
          : `PJ-${year}-${String(sequence).padStart(4, '0')}`;
        if (!existing.exists()) {
          transaction.set(sequenceRef, {
            seq: { ...sequenceData, [year]: sequence + 1 },
            updatedAt: serverTimestamp(),
          }, { merge: true });
        }

        if (existing.exists()) {
          transaction.update(orderRef, {
            customerId: order.customerId,
            productId: order.productId,
            quantity: order.quantity,
            unitPrice: order.unitPrice,
            status: order.status,
            modelNotes: order.modelNotes,
            sizeNotes: order.sizeNotes,
            dueDate: order.dueDate,
            completedAt: order.completedAt,
            updatedAt: serverTimestamp(),
          });
        } else {
          transaction.set(orderRef, {
            ...order,
            code,
            paidTotal: payment?.amount ?? paid,
            lastPaymentId: payment?.id ?? null,
            ...timestamps(order.createdAt),
          });
        }

        if (paymentRef && payment) {
          transaction.set(paymentRef, { ...payment, ...timestamps(payment.date) });
        }
        transaction.set(orderAudit.ref, orderAudit.data);
        return code;
      });
    },
    remove: async (id) => {
      requireAuth();
      const order = await getDoc(tenantDoc('orders', id));
      if (!order.exists()) return;
      if (typeof order.get('paidTotal') !== 'number') {
        throw new Error('Saldo pesanan lama harus dimigrasikan oleh administrator terlebih dahulu.');
      }
      if (order.get('paidTotal') > 0) {
        throw new Error('Pesanan yang sudah menerima pembayaran tidak dapat dihapus.');
      }
      await runTransaction(firestore, async (transaction) => {
        const freshOrder = await transaction.get(order.ref);
        if (!freshOrder.exists()) return;
        if (typeof freshOrder.get('paidTotal') !== 'number') {
          throw new Error('Saldo pesanan lama harus dimigrasikan oleh administrator terlebih dahulu.');
        }
        if (freshOrder.get('paidTotal') > 0 || freshOrder.get('lastPaymentId') != null) {
          throw new Error('Pesanan yang sudah menerima pembayaran tidak dapat dihapus.');
        }
        const audit = auditRecord('orders.delete', id);
        transaction.delete(order.ref);
        transaction.set(audit.ref, audit.data);
      });
    },
  },
  payments: {
    list: () => readCollection<Payment>('payments'),
    addTransactional: async (value) => {
      requireAuth();
      const payment = paymentSchema.parse(value);
      const orderRef = tenantDoc('orders', payment.orderId);
      const paymentRef = tenantDoc('payments', payment.id);
      await runTransaction(firestore, async (transaction) => {
        const orderSnapshot = await transaction.get(orderRef);
        if (!orderSnapshot.exists()) throw new Error('Pesanan tidak ditemukan.');
        const order = orderSnapshot.data();
        const paid = Number(order.paidTotal);
        const total = Number(order.unitPrice) * Number(order.quantity);
        if (!Number.isSafeInteger(paid) || paid < 0 || !Number.isSafeInteger(total)) {
          throw new Error('Saldo pesanan belum dimigrasikan atau tidak valid.');
        }
        if (payment.amount > total - paid) throw new Error('Nominal melebihi sisa tagihan.');
        transaction.set(paymentRef, { ...payment, ...timestamps(payment.date) });
        transaction.update(orderRef, {
          paidTotal: paid + payment.amount,
          lastPaymentId: payment.id,
          updatedAt: serverTimestamp(),
        });
        const audit = auditRecord('payments.create', payment.id, payment.orderId, payment.amount);
        transaction.set(audit.ref, audit.data);
      });
    },
  },
  expenses: {
    list: () => readCollection<Expense>('expenses'),
    save: (value) => saveOne('expenses', expenseSchema.parse(value), value.date),
    remove: (id) => removeOne('expenses', id),
  },
  fabrics: {
    list: () => readCollection<Fabric>('fabrics'),
    save: (value) => saveOne('fabrics', fabricSchema.parse(value)),
  },
  store: {
    get: async () => {
      requireAuth();
      const snapshot = await getDoc(doc(firestore, 'tenants', TENANT_ID));
      return snapshot.exists() ? snapshot.data().store as StoreProfile : null;
    },
    save: async (value) => {
      requireAuth();
      await setDoc(doc(firestore, 'tenants', TENANT_ID), {
        store: storeProfileSchema.parse(value),
        name: storeProfileSchema.parse(value).name,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    },
  },
  notifications: {
    savePreferences: async (value) => {
      requireAuth();
      await setDoc(doc(firestore, 'tenants', TENANT_ID), {
        settings: { notifications: value },
        updatedAt: serverTimestamp(),
      }, { merge: true });
    },
  },
};
