export type Role = 'owner' | 'kasir' | 'customer';
export type OrderStatus = 'dalam_proses' | 'menunggu_kain' | 'selesai';
export type PayType = 'dp' | 'pelunasan';

export interface Measurements {
  dada: number | null;
  pinggang: number | null;
  pinggul: number | null;
  bahu: number | null;
  panjangLengan: number | null;
  panjangBaju: number | null;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatar: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  measurements: Measurements;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  unitPrice: number;
  image: string;
  tint: string;
  active: boolean;
}

export interface Order {
  id: string;
  code: string;
  customerId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  status: OrderStatus;
  modelNotes: string;
  sizeNotes: string;
  dueDate: string;
  createdAt: string;
  completedAt: string | null;
  paidTotal?: number;
  lastPaymentId?: string | null;
}

export interface Payment {
  id: string;
  orderId: string;
  date: string;
  amount: number;
  type: PayType;
  note: string;
}

export interface Expense {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
}

export interface Fabric {
  id: string;
  name: string;
  color: string;
  stockMeter: number;
  minStock: number;
  supplier: string;
}

export interface StoreProfile {
  name: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
}

export interface NotificationPrefs {
  newOrder: boolean;
  dueSoon: boolean;
  lowFabric: boolean;
}

export interface AppSettings {
  notifications: NotificationPrefs;
}

export interface Db {
  version: number;
  users: User[];
  customers: Customer[];
  products: Product[];
  orders: Order[];
  payments: Payment[];
  expenses: Expense[];
  fabrics: Fabric[];
  store: StoreProfile;
  settings: AppSettings;
  seq: Record<string, number>;
  readNotificationIds: string[];
}

export interface OrderDraft {
  id?: string;
  customerId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  status: OrderStatus;
  dueDate: string;
  modelNotes: string;
  sizeNotes: string;
  initialPay?: number;
}

export type ActionResult = { ok: true } | { ok: false; message: string };
