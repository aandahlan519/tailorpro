import type { Db, Order, OrderStatus } from '../types';
import { dateISO, pctChange, shiftDate } from './format';

export function inRange(value: string, start: string, end: string): boolean {
  const day = value.slice(0, 10);
  return day >= start.slice(0, 10) && day <= end.slice(0, 10);
}

export function orderTotal(order: Order): number {
  return order.unitPrice * order.quantity;
}

export function paidOf(db: Db, orderId: string): number {
  return db.payments.filter((p) => p.orderId === orderId).reduce((sum, p) => sum + p.amount, 0);
}

export function remainingOf(db: Db, order: Order): number {
  return Math.max(0, orderTotal(order) - paidOf(db, order.id));
}

export function customerName(db: Db, id: string): string {
  return db.customers.find((c) => c.id === id)?.name ?? 'Pelanggan';
}

export function productName(db: Db, id: string): string {
  return db.products.find((p) => p.id === id)?.name ?? 'Produk';
}

export function productOf(db: Db, id: string) {
  return db.products.find((p) => p.id === id);
}

export interface TopProduct {
  id: string;
  name: string;
  category: string;
  image: string;
  tint: string;
  units: number;
  revenue: number;
}

export function topProducts(db: Db): TopProduct[] {
  const units = new Map<string, number>();
  const revenue = new Map<string, number>();
  for (const order of db.orders) {
    const paid = paidOf(db, order.id);
    if (paid <= 0 && order.status !== 'selesai') continue;
    units.set(order.productId, (units.get(order.productId) ?? 0) + order.quantity);
    revenue.set(order.productId, (revenue.get(order.productId) ?? 0) + orderTotal(order));
  }
  return db.products
    .map((product) => ({
      id: product.id,
      name: product.name,
      category: product.category,
      image: product.image,
      tint: product.tint,
      units: units.get(product.id) ?? 0,
      revenue: revenue.get(product.id) ?? 0,
    }))
    .sort((a, b) => b.units - a.units || b.revenue - a.revenue);
}

export interface DashboardMetrics {
  orders: number;
  ordersTrend: number;
  activeCustomers: number;
  customersTrend: number;
  revenueToday: number;
  revenueTrend: number;
  completed: number;
  completedTrend: number;
  waitingFabric: number;
}

export function dashboardMetrics(db: Db, now = new Date()): DashboardMetrics {
  const start = dateISO(shiftDate(now, -29, 0, 0));
  const end = dateISO(now);
  const prevStart = dateISO(shiftDate(now, -59, 0, 0));
  const prevEnd = dateISO(shiftDate(now, -30, 0, 0));
  const today = dateISO(now);
  const yesterday = dateISO(shiftDate(now, -1, 0, 0));

  const ordersNow = db.orders.filter((o) => inRange(o.createdAt, start, end)).length;
  const ordersPrev = db.orders.filter((o) => inRange(o.createdAt, prevStart, prevEnd)).length;

  const active = db.customers.filter((c) => db.orders.some((o) => o.customerId === c.id));
  const base = active.filter((c) => c.createdAt.slice(0, 10) < start).length;

  const sumPay = (day: string) =>
    db.payments.filter((p) => p.date === day).reduce((sum, p) => sum + p.amount, 0);

  const done = (a: string, b: string) =>
    db.orders.filter((o) => o.status === 'selesai' && o.completedAt && inRange(o.completedAt, a, b)).length;

  return {
    orders: ordersNow,
    ordersTrend: pctChange(ordersNow, ordersPrev),
    activeCustomers: active.length,
    customersTrend: pctChange(active.length, base),
    revenueToday: sumPay(today),
    revenueTrend: pctChange(sumPay(today), sumPay(yesterday)),
    completed: done(start, end),
    completedTrend: pctChange(done(start, end), done(prevStart, prevEnd)),
    waitingFabric: db.orders.filter((o) => o.status === 'menunggu_kain').length,
  };
}

export interface MonthPoint {
  key: string;
  label: string;
  orders: number;
  revenue: number;
  partial: boolean;
}

export function monthlySeries(db: Db, now = new Date(), months = 6): MonthPoint[] {
  const points: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const startDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const endDate = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
    const start = dateISO(startDate);
    const end = dateISO(endDate);
    const label = new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(startDate);
    points.push({
      key: start.slice(0, 7),
      label: label.replace('.', ''),
      orders: db.orders.filter((o) => inRange(o.createdAt, start, end)).length,
      revenue: db.payments.filter((p) => inRange(p.date, start, end)).reduce((sum, p) => sum + p.amount, 0),
      partial: i === 0,
    });
  }
  return points;
}

export interface SearchHit {
  type: 'pesanan' | 'pelanggan' | 'produk';
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

export function globalSearch(db: Db, query: string): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHit[] = [];
  for (const order of db.orders) {
    const customer = customerName(db, order.customerId);
    const product = productName(db, order.productId);
    const hay = `${order.code} ${customer} ${product}`.toLowerCase();
    if (hay.includes(q)) {
      hits.push({
        type: 'pesanan',
        id: order.id,
        title: `#${order.code}`,
        subtitle: `${customer} · ${product}`,
        href: `/pesanan?focus=${order.id}`,
      });
    }
  }
  for (const customer of db.customers) {
    const hay = `${customer.name} ${customer.phone} ${customer.email}`.toLowerCase();
    if (hay.includes(q)) {
      hits.push({
        type: 'pelanggan',
        id: customer.id,
        title: customer.name,
        subtitle: customer.phone,
        href: `/pelanggan?focus=${customer.id}`,
      });
    }
  }
  for (const product of db.products) {
    const hay = `${product.name} ${product.category}`.toLowerCase();
    if (hay.includes(q)) {
      hits.push({
        type: 'produk',
        id: product.id,
        title: product.name,
        subtitle: product.category,
        href: `/produk?focus=${product.id}`,
      });
    }
  }
  return hits.slice(0, 8);
}

export interface AppNotification {
  id: string;
  tone: 'blue' | 'amber' | 'green';
  title: string;
  body: string;
  href: string;
}

const STATUS_RANK: Record<OrderStatus, number> = {
  menunggu_kain: 0,
  dalam_proses: 1,
  selesai: 2,
};

export function buildNotifications(db: Db, now = new Date()): AppNotification[] {
  const today = dateISO(now);
  const soon = dateISO(shiftDate(now, 3, 0, 0));
  const prefs = db.settings.notifications;
  const items: AppNotification[] = [];

  if (prefs.dueSoon) {
    const open = db.orders.filter((o) => o.status !== 'selesai');
    for (const order of open) {
      if (order.dueDate < today) {
        items.push({
          id: `overdue-${order.id}`,
          tone: 'amber',
          title: `Tenggat terlewat ${order.code}`,
          body: `${customerName(db, order.customerId)} · ${productName(db, order.productId)}`,
          href: `/pesanan?focus=${order.id}`,
        });
      } else if (order.dueDate <= soon) {
        items.push({
          id: `due-${order.id}`,
          tone: 'amber',
          title: `Tenggat dekat ${order.code}`,
          body: `Jatuh pada ${order.dueDate.split('-').reverse().join('/')} · ${productName(db, order.productId)}`,
          href: `/pesanan?focus=${order.id}`,
        });
      }
    }
  }

  if (prefs.lowFabric) {
    for (const fabric of db.fabrics) {
      if (fabric.stockMeter <= fabric.minStock) {
        items.push({
          id: `fabric-${fabric.id}`,
          tone: 'amber',
          title: `Stok kain menipis`,
          body: `${fabric.name} tersisa ${fabric.stockMeter} m (minimum ${fabric.minStock} m)`,
          href: '/produk?stok=1',
        });
      }
    }
  }

  if (prefs.newOrder) {
    const fresh = db.orders
      .filter((o) => o.createdAt.slice(0, 10) === today)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 3);
    for (const order of fresh) {
      items.push({
        id: `new-${order.id}`,
        tone: 'blue',
        title: `Pesanan baru ${order.code}`,
        body: `${customerName(db, order.customerId)} memesan ${productName(db, order.productId)}`,
        href: `/pesanan?focus=${order.id}`,
      });
    }
  }

  return items
    .sort((a, b) => {
      const score = (tone: AppNotification['tone']) => (tone === 'amber' ? 0 : tone === 'blue' ? 1 : 2);
      return score(a.tone) - score(b.tone);
    })
    .slice(0, 8);
}

export function recentOrders(db: Db, limit = 4): Order[] {
  return [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || STATUS_RANK[a.status] - STATUS_RANK[b.status]).slice(0, limit);
}

export function motivation(db: Db): string {
  const waiting = db.orders.filter((o) => o.status === 'menunggu_kain').length;
  const today = dateISO(new Date());
  const soon = dateISO(shiftDate(new Date(), 3, 0, 0));
  const due = db.orders.filter((o) => o.status !== 'selesai' && o.dueDate >= today && o.dueDate <= soon).length;
  const overdue = db.orders.filter((o) => o.status !== 'selesai' && o.dueDate < today).length;
  if (overdue > 0) {
    return `${overdue} pesanan sudah melewati tenggat. Utamakan penyelesaian sebelum menerima potongan baru.`;
  }
  if (waiting > 0) {
    return `${waiting} pesanan menunggu kain. Cek stok bahan supaya produksi tidak tertahan.`;
  }
  if (due > 0) {
    return `${due} pesanan mendekati tenggat. Selesaikan yang paling dekat agar pelanggan bisa mengambil tepat waktu.`;
  }
  return 'Alur jahitan hari ini terlihat terkendali. Jaga kualitas finishing dan kabari pelanggan yang sudah selesai.';
}

export function sumInRange(values: { date: string; amount: number }[], start: string, end: string): number {
  return values.filter((v) => inRange(v.date, start, end)).reduce((sum, v) => sum + v.amount, 0);
}
