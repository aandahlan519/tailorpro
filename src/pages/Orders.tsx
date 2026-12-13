import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty, Field, Modal, PageHeader } from '../components/ui';
import { customerName, orderTotal, productName, remainingOf } from '../lib/insights';
import { formatDate, formatIDR } from '../lib/format';
import { useStore } from '../store';
import type { Order, OrderDraft, OrderStatus } from '../types';
import { inputDate, statusLabel, statuses, submitWith, today } from './pageUtils';

export function Orders() {
  const { db, isSaving, saveOrder, deleteOrder, setOrderStatus, addPayment, notify } = useStore();
  const [searchParams] = useSearchParams();
  const focusId = searchParams.get('focus');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('semua');
  const [editing, setEditing] = useState<Order | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [unitPrice, setUnitPrice] = useState('');

  const orders = useMemo(() => db.orders
    .filter((order) => (filter === 'semua' || order.status === filter)
      && `${order.code} ${customerName(db, order.customerId)} ${productName(db, order.productId)}`
        .toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [db, filter, query]);
  const activeProducts = db.products.filter((product) => product.active);

  useEffect(() => {
    if (focusId) document.getElementById(`order-focus-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusId, orders]);

  const openNewOrder = () => {
    setSelectedProductId('');
    setUnitPrice('');
    setEditing({} as Order);
  };

  const openEditOrder = (order: Order) => {
    setSelectedProductId(order.productId);
    setUnitPrice(String(order.unitPrice));
    setEditing(order);
  };

  const save = async (form: FormData) => {
    const draft: OrderDraft = {
      id: editing?.id,
      customerId: String(form.get('customerId')),
      productId: String(form.get('productId')),
      quantity: Number(form.get('quantity')),
      unitPrice: Number(form.get('unitPrice')),
      status: String(form.get('status')) as OrderStatus,
      dueDate: String(form.get('dueDate')),
      modelNotes: String(form.get('modelNotes')),
      sizeNotes: String(form.get('sizeNotes')),
      initialPay: editing?.id ? undefined : Number(form.get('initialPay') || 0),
    };
    const result = await saveOrder(draft);
    if (!result.ok) {
      notify(result.message);
      return;
    }
    setEditing(null);
  };

  return (
    <div className="page feature-page orders-page">
      <PageHeader
        title="Pesanan"
        subtitle="Kelola antrean jahitan, tenggat, dan pembayaran."
        actions={<button className="btn primary" onClick={openNewOrder}>+ Pesanan baru</button>}
      />
      <section className="panel">
        <div className="toolbar">
          <input placeholder="Cari kode, pelanggan, produk…" value={query} onChange={(event) => setQuery(event.target.value)} />
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="semua">Semua status</option>
            {statuses.map((status) => <option key={status} value={status}>{statusLabel[status]}</option>)}
          </select>
          <span className="muted">{orders.length} pesanan</span>
        </div>
        {orders.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Kode / Pelanggan</th><th>Produk</th><th>Tenggat</th><th>Total / Sisa</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    id={`order-focus-${order.id}`}
                    className={focusId === order.id ? 'focus-highlight' : undefined}
                  >
                    <td><strong>{order.code}</strong><small className="muted" style={{ display: 'block' }}>{customerName(db, order.customerId)}</small></td>
                    <td>{productName(db, order.productId)} × {order.quantity}</td>
                    <td>{formatDate(order.dueDate)}</td>
                    <td>{formatIDR(orderTotal(order))}<small className="muted" style={{ display: 'block' }}>Sisa {formatIDR(remainingOf(db, order))}</small></td>
                    <td>
                      <select
                        aria-label={`Status ${order.code}`}
                        value={order.status}
                        onChange={async (event) => {
                          const result = await setOrderStatus(order.id, event.target.value as OrderStatus);
                          if (!result.ok) notify(result.message);
                        }}
                      >
                        {statuses.map((status) => <option key={status} value={status}>{statusLabel[status]}</option>)}
                      </select>
                    </td>
                    <td>
                      <div className="actions">
                        <button className="btn soft" onClick={() => setPaymentOrder(order)}>Bayar</button>
                        <button className="btn ghost" onClick={() => openEditOrder(order)}>Edit</button>
                        <button
                          className="btn danger"
                          onClick={async () => {
                            if (!confirm(`Hapus pesanan ${order.code} beserta catatan pembayarannya?`)) return;
                            const result = await deleteOrder(order.id);
                            if (!result.ok) notify(result.message);
                          }}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="Belum ada pesanan" text="Buat pesanan pertama atau ubah kata pencarian." />}
      </section>

      {editing && (
        <Modal title={editing.id ? 'Ubah pesanan' : 'Pesanan baru'} onClose={() => { if (!isSaving) setEditing(null); }} wide>
          <form className="form-grid" onSubmit={submitWith(save)}>
            <Field label="Pelanggan">
              <select required name="customerId" defaultValue={editing.customerId || ''}>
                <option value="">{db.customers.length ? 'Pilih pelanggan' : 'Belum ada pelanggan'}</option>
                {db.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.phone}</option>)}
              </select>
              {!db.customers.length && <small className="field-help">Tambahkan pelanggan terlebih dahulu di menu Pelanggan.</small>}
            </Field>
            <Field label="Produk">
              <select
                required
                name="productId"
                value={selectedProductId}
                onChange={(event) => {
                  const productId = event.target.value;
                  setSelectedProductId(productId);
                  const product = db.products.find((item) => item.id === productId);
                  if (product) setUnitPrice(String(product.unitPrice));
                }}
              >
                <option value="">{activeProducts.length ? 'Pilih produk' : 'Belum ada produk aktif'}</option>
                {activeProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                {editing.productId && !activeProducts.some((product) => product.id === editing.productId) && (
                  <option value={editing.productId}>{productName(db, editing.productId)} (nonaktif)</option>
                )}
              </select>
              {!activeProducts.length && <small className="field-help">Tambahkan produk atau aktifkan produk di menu Produk & Layanan.</small>}
            </Field>
            <Field label="Jumlah"><input name="quantity" type="number" min="1" required defaultValue={editing.quantity || 1} /></Field>
            <Field label="Harga per item"><input name="unitPrice" type="number" min="0" required value={unitPrice} onChange={(event) => setUnitPrice(event.target.value)} /></Field>
            <Field label="Tenggat"><input name="dueDate" type="date" required defaultValue={editing.dueDate || inputDate(7)} /></Field>
            <Field label="Status">
              <select name="status" defaultValue={editing.status || 'menunggu_kain'}>
                {statuses.map((status) => <option key={status} value={status}>{statusLabel[status]}</option>)}
              </select>
            </Field>
            {!editing.id && <Field label="Uang muka awal"><input name="initialPay" type="number" min="0" defaultValue="0" /></Field>}
            <Field label="Catatan model"><input name="modelNotes" defaultValue={editing.modelNotes || ''} /></Field>
            <Field label="Catatan ukuran"><input name="sizeNotes" defaultValue={editing.sizeNotes || ''} /></Field>
            <div className="form-actions full">
              <button type="button" className="btn ghost" disabled={isSaving} onClick={() => setEditing(null)}>Batal</button>
              <button className="btn primary" disabled={isSaving}>{isSaving ? 'Menyimpan…' : 'Simpan pesanan'}</button>
            </div>
          </form>
        </Modal>
      )}

      {paymentOrder && (
        <Modal title={`Pembayaran ${paymentOrder.code}`} onClose={() => { if (!isSaving) setPaymentOrder(null); }}>
          <form
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const result = await addPayment({
                orderId: paymentOrder.id,
                amount: Number(form.get('amount')),
                type: form.get('type') as 'dp' | 'pelunasan',
                date: String(form.get('date')),
                note: String(form.get('note')),
              });
              if (!result.ok) {
                notify(result.message);
                return;
              }
              setPaymentOrder(null);
            }}
          >
            <p className="muted">Sisa tagihan: <strong>{formatIDR(remainingOf(db, paymentOrder))}</strong></p>
            <Field label="Nominal"><input type="number" name="amount" min="1" max={remainingOf(db, paymentOrder)} required /></Field>
            <Field label="Jenis"><select name="type"><option value="dp">Uang muka</option><option value="pelunasan">Pelunasan</option></select></Field>
            <Field label="Tanggal"><input type="date" name="date" defaultValue={today()} required /></Field>
            <Field label="Catatan"><input name="note" /></Field>
            <div className="form-actions"><button className="btn primary" disabled={isSaving}>{isSaving ? 'Mencatat…' : 'Catat pembayaran'}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
