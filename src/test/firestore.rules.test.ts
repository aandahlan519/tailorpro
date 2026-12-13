import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, runTransaction, setDoc, updateDoc, where } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const tenantId = 'dahlan-tailor';
let environment: RulesTestEnvironment;

function staff(role: 'owner' | 'kasir', uid: string) {
  return environment.authenticatedContext(uid, { role, tenantId }).firestore();
}

function customer(uid: string) {
  return environment.authenticatedContext(uid, { role: 'customer', tenantId }).firestore();
}

function customerData(id: string) {
  return {
    id,
    name: id,
    phone: '08123456789',
    email: `${id}@example.com`,
    address: '',
    notes: '',
    measurements: {
      dada: null,
      pinggang: null,
      pinggul: null,
      bahu: null,
      panjangLengan: null,
      panjangBaju: null,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function productData(id: string, active: boolean) {
  return {
    id,
    name: id,
    category: 'Jahitan',
    description: '',
    unitPrice: 1000,
    image: '',
    tint: '#dbeafe',
    active,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function orderData(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    code: 'PJ-2026-0001',
    customerId: 'customer-1',
    productId: 'product-1',
    quantity: 2,
    unitPrice: 1000,
    status: 'dalam_proses',
    modelNotes: '',
    sizeNotes: '',
    dueDate: '2026-12-10',
    createdAt: '2026-12-01T10:00:00.000Z',
    completedAt: null,
    paidTotal: 500,
    lastPaymentId: null,
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

function paymentData(id: string, orderId: string, amount: number) {
  return {
    id,
    orderId,
    date: '2026-12-01',
    amount,
    type: 'dp',
    note: 'Uang muka',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };
}

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('Firestore authorization rules', () => {
  beforeAll(async () => {
    environment = await initializeTestEnvironment({
      projectId: 'demo-tailorpro-rules',
      firestore: {
        rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
      },
    });
  });

  beforeEach(async () => {
    await environment.clearFirestore();
    await environment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'orders', 'order-1'), orderData('order-1'));
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'orders', 'order-2'), orderData('order-2', {
        customerId: 'customer-2',
      }));
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'customers', 'customer-1'), customerData('customer-1'));
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'customers', 'customer-2'), customerData('customer-2'));
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'payments', 'existing-payment-1'), paymentData('existing-payment-1', 'order-1', 500));
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'products', 'active-product'), productData('active-product', true));
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'products', 'inactive-product'), productData('inactive-product', false));
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'users', 'owner-1'), {
        id: 'owner-1',
        role: 'owner',
      });
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'users', 'cashier-1'), {
        id: 'cashier-1',
        role: 'kasir',
      });
      await setDoc(doc(context.firestore(), 'tenants', tenantId, 'users', 'customer-user-1'), {
        id: 'customer-user-1',
        role: 'customer',
        customerId: 'customer-1',
      });
    });
  });

  afterAll(async () => {
    await environment.cleanup();
  });

  it('allows staff CRUD only inside the claimed tenant', async () => {
    const cashierDb = staff('kasir', 'cashier-1');
    const customer = doc(cashierDb, 'tenants', tenantId, 'customers', 'customer-1');
    await assertSucceeds(setDoc(customer, {
      id: 'customer-1',
      name: 'Rina',
      phone: '08123456789',
      email: '',
      address: '',
      notes: '',
      measurements: {
        dada: null,
        pinggang: null,
        pinggul: null,
        bahu: null,
        panjangLengan: null,
        panjangBaju: null,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
    await assertSucceeds(updateDoc(customer, { name: 'Rina Baru' }));
    await assertSucceeds(deleteDoc(customer));

    await assertFails(getDoc(doc(cashierDb, 'tenants', 'other-tenant', 'customers', 'any')));
  });

  it('keeps owner operations and role documents server-authoritative', async () => {
    const ownerDb = staff('owner', 'owner-1');
    const cashierDb = staff('kasir', 'cashier-1');
    await assertSucceeds(setDoc(doc(ownerDb, 'tenants', tenantId, 'expenses', 'expense-1'), {
      id: 'expense-1',
      date: '2026-12-01',
      category: 'operasional',
      description: 'Benang',
      amount: 100,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
    await assertFails(setDoc(doc(cashierDb, 'tenants', tenantId, 'expenses', 'expense-2'), {
      id: 'expense-2',
      date: '2026-12-01',
      category: 'operasional',
      description: 'Benang',
      amount: 100,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));

    await assertFails(updateDoc(doc(cashierDb, 'tenants', tenantId, 'users', 'cashier-1'), { role: 'owner' }));
    await assertFails(updateDoc(doc(cashierDb, 'tenants', tenantId, 'orders', 'order-1'), { paidTotal: 0 }));
    await assertSucceeds(updateDoc(doc(cashierDb, 'tenants', tenantId, 'orders', 'order-1'), { status: 'selesai' }));
    await assertFails(setDoc(
      doc(ownerDb, 'tenants', tenantId, 'payments', 'payment-invalid'),
      { amount: 100 },
    ));
  });

  it('allows staff to edit order details without changing payment fields or undercutting paid total', async () => {
    const cashierDb = staff('kasir', 'cashier-1');
    const orderRef = doc(cashierDb, 'tenants', tenantId, 'orders', 'order-1');

    await assertSucceeds(updateDoc(orderRef, {
      customerId: 'customer-2',
      productId: 'active-product',
      quantity: 1,
      unitPrice: 1000,
    }));
    await assertFails(updateDoc(orderRef, { quantity: 1, unitPrice: 400 }));
    await assertFails(updateDoc(orderRef, { paidTotal: 0 }));
    await assertFails(updateDoc(orderRef, { code: 'PJ-2026-9999' }));
  });

  it('limits customer reads to their own profile, orders, payments, and active products', async () => {
    const customerDb = customer('customer-user-1');
    const customers = collection(customerDb, 'tenants', tenantId, 'customers');
    const orders = collection(customerDb, 'tenants', tenantId, 'orders');
    const payments = collection(customerDb, 'tenants', tenantId, 'payments');
    const products = collection(customerDb, 'tenants', tenantId, 'products');

    await assertSucceeds(getDoc(doc(customers, 'customer-1')));
    await assertFails(getDoc(doc(customers, 'customer-2')));
    await assertSucceeds(getDoc(doc(orders, 'order-1')));
    await assertFails(getDoc(doc(orders, 'order-2')));
    await assertSucceeds(getDocs(query(orders, where('customerId', '==', 'customer-1'))));
    await assertFails(getDocs(orders));
    await assertSucceeds(getDoc(doc(payments, 'existing-payment-1')));
    await assertSucceeds(getDocs(query(payments, where('orderId', 'in', ['order-1']))));
    await assertFails(getDocs(payments));
    await assertSucceeds(getDocs(query(products, where('active', '==', true))));
    await assertFails(getDoc(doc(products, 'inactive-product')));
    await assertFails(updateDoc(doc(orders, 'order-1'), { status: 'selesai' }));
    await assertFails(updateDoc(doc(customerDb, 'tenants', tenantId, 'users', 'customer-user-1'), {
      customerId: 'customer-2',
    }));
    await assertFails(setDoc(doc(customerDb, 'tenants', tenantId, 'customerAccounts', 'customer-2'), {
      uid: 'customer-user-1',
    }));
  });

  it('requires payment creation and paidTotal increase in the same transaction', async () => {
    const cashierDb = staff('kasir', 'cashier-1');
    const orderRef = doc(cashierDb, 'tenants', tenantId, 'orders', 'order-1');
    const paymentRef = doc(cashierDb, 'tenants', tenantId, 'payments', 'payment-1');

    await assertSucceeds(runTransaction(cashierDb, async (transaction) => {
      const order = await transaction.get(orderRef);
      transaction.set(paymentRef, paymentData('payment-1', 'order-1', 1000));
      transaction.update(orderRef, {
        paidTotal: order.get('paidTotal') + 1000,
        lastPaymentId: 'payment-1',
        updatedAt: new Date().toISOString(),
      });
    }));
  });

  it('rejects overpayment and payment documents without a matching order update', async () => {
    const cashierDb = staff('kasir', 'cashier-1');
    const orderRef = doc(cashierDb, 'tenants', tenantId, 'orders', 'order-1');
    const paymentRef = doc(cashierDb, 'tenants', tenantId, 'payments', 'payment-over');

    await assertFails(runTransaction(cashierDb, async (transaction) => {
      const order = await transaction.get(orderRef);
      transaction.set(paymentRef, paymentData('payment-over', 'order-1', 1501));
      transaction.update(orderRef, {
        paidTotal: order.get('paidTotal') + 1501,
        lastPaymentId: 'payment-over',
      });
    }));

    await assertFails(setDoc(paymentRef, paymentData('payment-over', 'order-1', 100)));
  });

  it('allows an initial payment only when the new order references it atomically', async () => {
    const cashierDb = staff('kasir', 'cashier-1');
    const orderRef = doc(cashierDb, 'tenants', tenantId, 'orders', 'order-new');
    const paymentRef = doc(cashierDb, 'tenants', tenantId, 'payments', 'payment-initial');

    await assertSucceeds(runTransaction(cashierDb, async (transaction) => {
      transaction.set(orderRef, orderData('order-new', {
        paidTotal: 500,
        lastPaymentId: 'payment-initial',
      }));
      transaction.set(paymentRef, paymentData('payment-initial', 'order-new', 500));
    }));
  });
});
