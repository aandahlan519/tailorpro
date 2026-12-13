import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icons';
import { Avatar, Empty, StatusBadge } from '../components/ui';
import sewingHero from '../assets/dashboard-sewing-user.png';
import { dateISO, formatDate, formatIDR, formatNumber, formatPct, shiftDate } from '../lib/format';
import { customerName, dashboardMetrics, motivation, productOf, recentOrders } from '../lib/insights';
import { useStore } from '../store';

export function Dashboard() {
  const { db, user } = useStore();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const isOwner = user?.role === 'owner';
  const now = new Date();

  useEffect(() => {
    document.title = 'Dashboard · TailorPro';
    const timer = window.setTimeout(() => setReady(true), 420);
    return () => window.clearTimeout(timer);
  }, []);

  const metrics = dashboardMetrics(db);
  const latest = recentOrders(db, 5);
  const today = formatDate(new Date().toISOString());
  const sales = Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(now, index - 6, 0, 0);
    const key = dateISO(date);
    return {
      key,
      label: new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(date).replace('.', ''),
      amount: db.payments.filter((payment) => payment.date.slice(0, 10) === key)
        .reduce((sum, payment) => sum + payment.amount, 0),
    };
  });
  const maxSales = Math.max(...sales.map((point) => point.amount), 1);
  const chartPoints = sales.map((point, index) => ({
    x: 16 + (index * 628) / (sales.length - 1),
    y: 145 - (point.amount / maxSales) * 112,
  }));
  const chartLine = chartPoints.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const chartArea = `${chartLine} L ${chartPoints[chartPoints.length - 1].x} 158 L ${chartPoints[0].x} 158 Z`;
  const weekTotal = sales.reduce((sum, point) => sum + point.amount, 0);

  return (
    <div className="page dashboard-page">
      <section className="hero dashboard-hero">
        <div className="dashboard-hero-copy">
          <p className="dashboard-eyebrow">RUANG KERJA {isOwner ? 'OWNER' : 'KASIR'}</p>
          <h2>Selamat Datang di<br /><strong>Tailor<span>Pro</span></strong></h2>
          <p>{motivation(db)}</p>
          <button className="dashboard-hero-cta" type="button" onClick={() => navigate('/pesanan')}>
            Kelola Pesanan <span aria-hidden="true">→</span>
          </button>
        </div>
        <img className="sewing-illustration" src={sewingHero} alt="" />
        <div className="dashboard-hero-date"><span>Hari ini</span><strong>{today}</strong></div>
      </section>

      <section className="kpi-grid" aria-busy={!ready}>
        <Kpi label="Total Pesanan" value={formatNumber(metrics.orders)} hint="30 hari terakhir" trend={metrics.ordersTrend} tone="tone-blue" icon="orders" ready={ready} />
        <Kpi label="Pelanggan Aktif" value={formatNumber(metrics.activeCustomers)} hint="punya riwayat pesanan" trend={metrics.customersTrend} tone="tone-violet" icon="customers" ready={ready} />
        {isOwner ? (
          <Kpi label="Pendapatan Hari Ini" value={formatIDR(metrics.revenueToday)} hint="pembayaran tercatat" trend={metrics.revenueTrend} tone="tone-green" icon="finance" ready={ready} />
        ) : (
          <Kpi label="Menunggu Kain" value={formatNumber(metrics.waitingFabric)} hint="perlu tindak lanjut" tone="tone-amber" icon="products" ready={ready} />
        )}
        <Kpi label="Pesanan Selesai" value={formatNumber(metrics.completed)} hint="30 hari terakhir" trend={metrics.completedTrend} tone="tone-pink" icon="reports" ready={ready} />
      </section>

      <section className="dashboard-lower">
        <article className="panel dashboard-orders">
          <div className="panel-head">
            <div><h2>Pesanan Terbaru</h2><p>Pesanan yang perlu dipantau</p></div>
            <Link className="link" to="/pesanan">Lihat Semua <span aria-hidden="true">→</span></Link>
          </div>
          {latest.length ? (
            <div className="table-wrap">
              <table className="data-table dashboard-table">
                <thead><tr><th>#</th><th>Pelanggan</th><th>Produk</th><th>Status</th><th>Tenggat</th></tr></thead>
                <tbody>{latest.map((order) => {
                  const product = productOf(db, order.productId);
                  return (
                    <tr key={order.id}>
                      <td><Link className="dashboard-order-link" to={`/pesanan?focus=${order.id}`}>#{order.code}</Link></td>
                      <td><span className="dashboard-person"><Avatar name={customerName(db, order.customerId)} size={28} />{customerName(db, order.customerId)}</span></td>
                      <td>{product?.name ?? 'Produk'}</td>
                      <td><StatusBadge status={order.status} /></td>
                      <td>{formatDate(order.dueDate)}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          ) : <Empty title="Belum ada pesanan" text="Pesanan yang dibuat akan muncul di sini." />}
        </article>
        <article className="panel dashboard-sales">
          <div className="panel-head dashboard-sales-head">
            <div><h2>Grafik Penjualan</h2><p>Ringkasan pembayaran 7 hari terakhir</p></div>
            <span className="sales-total">{formatIDR(weekTotal)}</span>
          </div>
          <div className="sales-chart">
            <svg viewBox="0 0 660 170" role="img" aria-label={`Grafik pembayaran tujuh hari terakhir, total ${formatIDR(weekTotal)}`} preserveAspectRatio="none">
              <defs>
                <linearGradient id="sales-fill" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" stopColor="#0ea5e9" stopOpacity=".25" />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity=".25" />
                </linearGradient>
                <linearGradient id="sales-line" x1="0" x2="1">
                  <stop offset="0%" stopColor="#0787ff" />
                  <stop offset="100%" stopColor="#7c3aed" />
                </linearGradient>
              </defs>
              {[36, 76, 116, 158].map((y) => <line key={y} x1="16" x2="644" y1={y} y2={y} className="sales-grid-line" />)}
              <path d={chartArea} fill="url(#sales-fill)" />
              <path d={chartLine} fill="none" stroke="url(#sales-line)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              {chartPoints.map((point, index) => (
                <circle key={sales[index].key} cx={point.x} cy={point.y} r="5" className="sales-point">
                  <title>{sales[index].label}: {formatIDR(sales[index].amount)}</title>
                </circle>
              ))}
            </svg>
            <div className="sales-labels">{sales.map((point) => <span key={point.key}>{point.label}</span>)}</div>
          </div>
        </article>
      </section>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  trend,
  tone,
  icon,
  ready,
}: {
  label: string;
  value: string;
  hint: string;
  trend?: number;
  tone: string;
  icon: 'orders' | 'customers' | 'finance' | 'products' | 'reports';
  ready: boolean;
}) {
  const direction = trend === undefined ? '' : trend > 0 ? 'up' : trend < 0 ? 'down' : 'flat';
  return (
    <article className={`kpi dashboard-kpi ${tone} ${ready ? '' : 'skeleton'}`}>
      <span className="dashboard-kpi-icon"><Icon name={icon} size={22} /></span>
      <div className="dashboard-kpi-copy">
        <span className="dashboard-kpi-label">{label}</span>
        <strong className="kpi-value">{value}</strong>
        <span className={`dashboard-kpi-trend ${direction}`}>
          {trend !== undefined ? `${trend > 0 ? '↑' : trend < 0 ? '↓' : '•'} ${formatPct(trend)}` : hint}
        </span>
      </div>
      <span className="dashboard-kpi-hint">{hint}</span>
    </article>
  );
}

