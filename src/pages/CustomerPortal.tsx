import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { tailorProApi } from '../services/firebaseApi';
import { formatDate, formatIDR } from '../lib/format';
import type { OrderStatus } from '../types';

const statusLabel: Record<OrderStatus, string> = {
  menunggu_kain: 'Menunggu kain',
  dalam_proses: 'Dalam proses',
  selesai: 'Selesai',
};

function isActive(status: OrderStatus) {
  return status !== 'selesai';
}

export function CustomerPortal() {
  const { user, logout } = useStore();
  const profileQuery = useQuery({
    queryKey: ['customer-portal', user?.id, 'profile'],
    queryFn: tailorProApi.customerPortal.profile,
    enabled: Boolean(user),
  });
  const ordersQuery = useQuery({
    queryKey: ['customer-portal', user?.id, 'orders'],
    queryFn: tailorProApi.customerPortal.orders,
    enabled: profileQuery.isSuccess,
  });
  const paymentsQuery = useQuery({
    queryKey: ['customer-portal', user?.id, 'payments', ordersQuery.data?.map((order) => order.id)],
    queryFn: () => tailorProApi.customerPortal.payments((ordersQuery.data ?? []).map((order) => order.id)),
    enabled: ordersQuery.isSuccess,
  });
  const productsQuery = useQuery({
    queryKey: ['customer-portal', user?.id, 'products'],
    queryFn: tailorProApi.customerPortal.products,
    enabled: Boolean(user),
  });
  const storeQuery = useQuery({
    queryKey: ['customer-portal', user?.id, 'store'],
    queryFn: tailorProApi.store.get,
    enabled: Boolean(user),
  });

  const orders = [...(ordersQuery.data ?? [])].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const payments = paymentsQuery.data ?? [];
  const products = new Map((productsQuery.data ?? []).map((product) => [product.id, product]));
  const activeOrders = orders.filter((order) => isActive(order.status));
  const remainingBalance = orders.reduce((sum, order) => {
    const total = order.unitPrice * order.quantity;
    return sum + Math.max(0, total - (order.paidTotal ?? 0));
  }, 0);
  const loadError = profileQuery.error ?? ordersQuery.error ?? paymentsQuery.error ?? productsQuery.error ?? storeQuery.error;

  return (
    <main className="customer-portal">
      <header className="customer-portal-header">
        <Link className="customer-portal-brand" to="/customer">
          <span className="customer-brand-mark">TP</span>
          <span>
            <strong>{storeQuery.data?.name || 'TailorPro'}</strong>
            <small>Portal pelanggan</small>
          </span>
        </Link>
        <div className="customer-portal-account">
          <span>{user?.name}</span>
          <button type="button" className="btn ghost" onClick={() => void logout()}>Keluar</button>
        </div>
      </header>

      <div className="customer-portal-content">
        <section className="customer-portal-welcome">
          <div>
            <p className="customer-eyebrow">RUANG PELANGGAN</p>
            <h1>Halo, {profileQuery.data?.name || user?.name || 'Pelanggan'}!</h1>
            <p>Pantau pesanan jahit dan pembayaran Anda dari satu tempat.</p>
          </div>
          {storeQuery.data?.phone ? (
            <a
              className="btn primary"
              href={`https://wa.me/${storeQuery.data.phone.replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
            >
              Hubungi toko
            </a>
          ) : null}
        </section>

        {loadError ? (
          <div className="customer-portal-error" role="alert">
            Data portal belum dapat dimuat: {loadError.message}
          </div>
        ) : null}

        {profileQuery.isLoading || ordersQuery.isLoading ? (
          <section className="customer-portal-loading" aria-live="polite">Memuat data pesanan…</section>
        ) : (
          <>
            <section className="customer-portal-stats" aria-label="Ringkasan pesanan">
              <article>
                <span>Pesanan aktif</span>
                <strong>{activeOrders.length}</strong>
                <small>sedang dikerjakan atau menunggu bahan</small>
              </article>
              <article>
                <span>Pesanan selesai</span>
                <strong>{orders.length - activeOrders.length}</strong>
                <small>riwayat jahitan Anda</small>
              </article>
              <article>
                <span>Sisa pembayaran</span>
                <strong>{formatIDR(remainingBalance)}</strong>
                <small>berdasarkan pesanan yang tercatat</small>
              </article>
            </section>

            <section className="customer-portal-section">
              <div className="customer-section-heading">
                <div>
                  <h2>Pesanan Anda</h2>
                  <p>Perkembangan dan rincian setiap jahitan.</p>
                </div>
                <span>{orders.length} pesanan</span>
              </div>

              {orders.length === 0 ? (
                <div className="customer-portal-empty">
                  <strong>Belum ada pesanan</strong>
                  <p>Pesanan baru dari toko akan muncul di halaman ini.</p>
                </div>
              ) : (
                <div className="customer-order-list">
                  {orders.map((order) => {
                    const total = order.unitPrice * order.quantity;
                    const paid = Math.min(total, order.paidTotal ?? 0);
                    const due = Math.max(0, total - paid);
                    const orderPayments = payments
                      .filter((payment) => payment.orderId === order.id)
                      .sort((a, b) => b.date.localeCompare(a.date));
                    const product = products.get(order.productId);
                    return (
                      <article className="customer-order-card" key={order.id}>
                        <div className="customer-order-top">
                          <div>
                            <span className="customer-order-code">{order.code}</span>
                            <h3>{product?.name || 'Pesanan jahit'} <small>× {order.quantity}</small></h3>
                          </div>
                          <span className={`customer-order-status ${order.status}`}>
                            {statusLabel[order.status]}
                          </span>
                        </div>
                        <div className="customer-order-details">
                          <div><span>Target selesai</span><strong>{formatDate(order.dueDate)}</strong></div>
                          <div><span>Total pesanan</span><strong>{formatIDR(total)}</strong></div>
                          <div><span>Sudah dibayar</span><strong>{formatIDR(paid)}</strong></div>
                          <div><span>Sisa</span><strong>{formatIDR(due)}</strong></div>
                        </div>
                        <div className="customer-payment-list">
                          <strong>Riwayat pembayaran</strong>
                          {orderPayments.length ? orderPayments.map((payment) => (
                            <div className="customer-payment-row" key={payment.id}>
                              <span>{payment.type === 'dp' ? 'Uang muka' : 'Pelunasan'} · {formatDate(payment.date)}</span>
                              <strong>{formatIDR(payment.amount)}</strong>
                            </div>
                          )) : <p>Belum ada pembayaran tercatat.</p>}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {profileQuery.data ? (
              <section className="customer-portal-profile">
                <div>
                  <h2>Data profil</h2>
                  <p>Jika ada perubahan kontak atau ukuran, silakan hubungi toko.</p>
                </div>
                <dl>
                  <div><dt>Email</dt><dd>{profileQuery.data.email || 'Belum diisi'}</dd></div>
                  <div><dt>Telepon</dt><dd>{profileQuery.data.phone || 'Belum diisi'}</dd></div>
                  <div><dt>Alamat</dt><dd>{profileQuery.data.address || 'Belum diisi'}</dd></div>
                </dl>
              </section>
            ) : null}
          </>
        )}
      </div>
      <footer className="customer-portal-footer">{storeQuery.data?.name || 'TailorPro'} · Informasi akun hanya dapat dilihat oleh pemilik akun.</footer>
    </main>
  );
}
