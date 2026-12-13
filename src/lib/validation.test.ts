import { describe, expect, it } from 'vitest';
import { paymentSchema, orderSchema } from './validation';

describe('TailorPro request validation', () => {
  it('rejects zero and negative payments', () => {
    expect(paymentSchema.safeParse({
      id: 'pay-1',
      orderId: 'ord-1',
      date: '2026-12-02',
      amount: 0,
      type: 'dp',
      note: '',
    }).success).toBe(false);
  });

  it('rejects invalid order quantities', () => {
    expect(orderSchema.safeParse({
      id: 'ord-1',
      code: 'PJ-2026-0001',
      customerId: 'cus-1',
      productId: 'prd-1',
      quantity: 0,
      unitPrice: 100000,
      status: 'dalam_proses',
      modelNotes: '',
      sizeNotes: '',
      dueDate: '2026-12-09',
      createdAt: '2026-12-02T10:00:00',
      completedAt: null,
    }).success).toBe(false);
  });
});
