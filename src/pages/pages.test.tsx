import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '../types';
import { Customers } from './Customers';
import { CustomerLogin } from './CustomerLogin';
import { Orders } from './Orders';
import { Products } from './Products';

const mockStore = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('../store', () => ({ useStore: () => mockStore.value }));
const db: Db = {
  version: 1,
  users: [],
  customers: [{
    id: 'customer-1',
    name: 'Siti Aminah',
    phone: '08123456789',
    email: '',
    address: '',
    notes: '',
    measurements: { dada: null, pinggang: null, pinggul: null, bahu: null, panjangLengan: null, panjangBaju: null },
    createdAt: '2026-01-01',
  }],
  products: [{
    id: 'product-1',
    name: 'Kemeja jahit',
    category: 'Atasan',
    description: '',
    unitPrice: 125000,
    image: '',
    tint: '#dbeafe',
    active: true,
  }],
  orders: [{
    id: 'order-1',
    code: 'ORD-001',
    customerId: 'customer-1',
    productId: 'product-1',
    quantity: 1,
    unitPrice: 125000,
    status: 'dalam_proses',
    modelNotes: '',
    sizeNotes: '',
    dueDate: '2026-07-01',
    createdAt: '2026-06-01',
    completedAt: null,
  }],
  payments: [],
  expenses: [],
  fabrics: [
    { id: 'fabric-low', name: 'Katun tipis', color: 'Putih', stockMeter: 2, minStock: 2, supplier: 'Supplier A' },
    { id: 'fabric-healthy', name: 'Kain wol', color: 'Hitam', stockMeter: 12, minStock: 3, supplier: 'Supplier B' },
  ],
  store: { name: 'TailorPro', tagline: '', phone: '', email: '', address: '' },
  settings: { notifications: { newOrder: true, dueSoon: true, lowFabric: true } },
  seq: {},
  readNotificationIds: [],
};

afterEach(cleanup);

beforeEach(() => {
  mockStore.value = {
    db,
    user: null,
    isSaving: false,
    customerLogin: vi.fn(async () => ({ ok: true })),
    customerLoginWithGoogle: vi.fn(async () => ({ ok: true })),
    saveOrder: vi.fn(async () => ({ ok: true })),
    deleteOrder: vi.fn(async () => ({ ok: true })),
    setOrderStatus: vi.fn(async () => ({ ok: true })),
    addPayment: vi.fn(async () => ({ ok: true })),
    saveProduct: vi.fn(async () => ({ ok: true })),
    deleteProduct: vi.fn(async () => ({ ok: true })),
    saveFabric: vi.fn(async () => ({ ok: true })),
    adjustFabric: vi.fn(async () => ({ ok: true })),
    notify: vi.fn(),
  };
});

describe('page deep links and order defaults', () => {
  it('uses the owner and cashier login layout for the customer portal', () => {
    const { container } = render(<MemoryRouter><CustomerLogin /></MemoryRouter>);

    expect(container.querySelector('.login-screen')).toBeInTheDocument();
    expect(container.querySelector('.login-hero')).toBeInTheDocument();
    expect(container.querySelector('.login-card')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Masuk dengan Google' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /login owner\/kasir/i })).toHaveAttribute('href', '/login');
  });

  it('scrolls to and highlights a customer selected by focus', () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });

    render(<MemoryRouter initialEntries={['/pelanggan?focus=customer-1']}><Customers /></MemoryRouter>);

    expect(document.getElementById('customer-focus-customer-1')).toHaveClass('focus-highlight');
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it('scrolls to and highlights an order selected by focus', () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });

    render(<MemoryRouter initialEntries={['/pesanan?focus=order-1']}><Orders /></MemoryRouter>);

    expect(document.getElementById('order-focus-order-1')).toHaveClass('focus-highlight');
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it('scrolls to and highlights a product selected by focus', () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });

    render(<MemoryRouter initialEntries={['/produk?focus=product-1']}><Products /></MemoryRouter>);

    expect(document.getElementById('product-focus-product-1')).toHaveClass('focus-highlight');
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it('fills the selected product price while keeping the price editable', () => {
    render(<MemoryRouter><Orders /></MemoryRouter>);

    fireEvent.click(screen.getByRole('button', { name: '+ Pesanan baru' }));
    fireEvent.change(screen.getByLabelText('Produk'), { target: { value: 'product-1' } });

    const price = screen.getByLabelText('Harga per item') as HTMLInputElement;
    expect(price).toHaveValue(125000);
    fireEvent.change(price, { target: { value: '130000' } });
    expect(price).toHaveValue(130000);
  });

  it('opens the low-stock filter from stok=1 and excludes stock above its minimum', () => {
    render(<MemoryRouter initialEntries={['/produk?stok=1']}><Products /></MemoryRouter>);

    expect(screen.getByText('Katun tipis')).toBeInTheDocument();
    expect(screen.queryByText('Kain wol')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tampilkan semua stok' })).toBeInTheDocument();
  });
});
