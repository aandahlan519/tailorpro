import { z } from 'zod';

export const customerSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(5).max(30),
  email: z.string().trim().email().or(z.literal('')).default(''),
  address: z.string().trim().max(300).default(''),
  notes: z.string().trim().max(1000).default(''),
  measurements: z.object({
    dada: z.number().nullable(),
    pinggang: z.number().nullable(),
    pinggul: z.number().nullable(),
    bahu: z.number().nullable(),
    panjangLengan: z.number().nullable(),
    panjangBaju: z.number().nullable(),
  }),
  createdAt: z.string().min(1),
});

export const productSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().max(1000).default(''),
  unitPrice: z.number().finite().nonnegative(),
  image: z.string().max(2000).default(''),
  tint: z.string().max(50).default('#dbeafe'),
  active: z.boolean(),
});

export const orderSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  customerId: z.string().min(1),
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
  unitPrice: z.number().finite().nonnegative(),
  status: z.enum(['dalam_proses', 'menunggu_kain', 'selesai']),
  modelNotes: z.string().trim().max(1000).default(''),
  sizeNotes: z.string().trim().max(1000).default(''),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  createdAt: z.string().min(1),
  completedAt: z.string().nullable(),
});

export const paymentSchema = z.object({
  id: z.string().min(1),
  orderId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amount: z.number().finite().int().positive(),
  type: z.enum(['dp', 'pelunasan']),
  note: z.string().trim().max(500).default(''),
});

export const expenseSchema = z.object({
  id: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(1000),
  amount: z.number().finite().positive(),
});

export const fabricSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  color: z.string().trim().max(100).default(''),
  stockMeter: z.number().finite().nonnegative(),
  minStock: z.number().finite().nonnegative(),
  supplier: z.string().trim().max(200).default(''),
});

export const storeProfileSchema = z.object({
  name: z.string().trim().min(1).max(100),
  tagline: z.string().trim().max(200).default(''),
  phone: z.string().trim().max(30).default(''),
  email: z.string().trim().email().or(z.literal('')).default(''),
  address: z.string().trim().max(300).default(''),
});
