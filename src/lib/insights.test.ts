import { describe, expect, it } from 'vitest';
import { buildSeed } from '../data/seed';
import { paidOf, remainingOf, orderTotal, dashboardMetrics } from './insights';

describe('TailorPro calculations', () => {
  const db = buildSeed(new Date('2026-12-02T12:00:00'));

  it('calculates order total and remaining balance', () => {
    const order = db.orders[0];
    expect(orderTotal(order)).toBe(order.unitPrice * order.quantity);
    expect(remainingOf(db, order)).toBeGreaterThanOrEqual(0);
  });

  it('matches total payment for an order', () => {
    const order = db.orders.find((item) => db.payments.some((payment) => payment.orderId === item.id));
    expect(order).toBeDefined();
    if (!order) return;
    expect(paidOf(db, order.id)).toBe(
      db.payments.filter((payment) => payment.orderId === order.id).reduce((sum, payment) => sum + payment.amount, 0),
    );
  });

  it('returns stable dashboard metric structure', () => {
    const metrics = dashboardMetrics(db, new Date('2026-12-02T12:00:00'));
    expect(metrics.orders).toBeGreaterThanOrEqual(0);
    expect(metrics.activeCustomers).toBeGreaterThanOrEqual(0);
    expect(metrics.completed).toBeGreaterThanOrEqual(0);
  });
});
