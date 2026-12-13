import { Empty, OwnerGate, PageHeader, Progress } from '../components/ui';
import { customerName, orderTotal, paidOf, productName, remainingOf, topProducts } from '../lib/insights';
import { formatIDR, formatNumber } from '../lib/format';
import { useStore } from '../store';
import { statusLabel, statuses, today } from './pageUtils';

export function Reports() {
  const { db } = useStore();
  const ranking = topProducts(db);
  const total = db.orders.reduce((sum, order) => sum + orderTotal(order), 0);
  const paid = db.payments.reduce((sum, payment) => sum + payment.amount, 0);

  const download = () => {
    const rows: (string | number)[][] = [
      ['Kode', 'Pelanggan', 'Produk', 'Status', 'Tanggal', 'Total', 'Terbayar', 'Sisa'],
      ...db.orders.map((order) => [
        order.code,
        customerName(db, order.customerId),
        productName(db, order.productId),
        statusLabel[order.status],
        order.createdAt.slice(0, 10),
        orderTotal(order),
        paidOf(db, order.id),
        remainingOf(db, order),
      ]),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `laporan-tailorpro-${today()}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <OwnerGate>
      <div className="page feature-page reports-page">
        <PageHeader
          title="Laporan"
          subtitle="Ringkasan kinerja usaha dari catatan lokal saat ini."
          actions={<button className="btn primary" onClick={download}>Ekspor CSV</button>}
        />
        <div className="kpi-grid">
          <article className="kpi"><span className="muted">Jumlah pesanan</span><strong className="kpi-value">{formatNumber(db.orders.length)}</strong></article>
          <article className="kpi"><span className="muted">Nilai pesanan</span><strong className="kpi-value">{formatIDR(total)}</strong></article>
          <article className="kpi"><span className="muted">Pembayaran masuk</span><strong className="kpi-value">{formatIDR(paid)}</strong></article>
          <article className="kpi"><span className="muted">Pengeluaran tercatat</span><strong className="kpi-value">{formatIDR(db.expenses.reduce((sum, item) => sum + item.amount, 0))}</strong></article>
        </div>
        <div className="split">
          <section className="panel">
            <h2 className="section-title">Produk terlaris</h2>
            {ranking.map((product) => (
              <div className="list-row" key={product.id}>
                <span><strong>{product.name}</strong><small>{product.units} item · {formatIDR(product.revenue)}</small></span>
                <Progress value={ranking[0]?.units ? 100 * product.units / ranking[0].units : 0} />
              </div>
            ))}
            {!ranking.length && <Empty title="Belum ada data produk" text="Produk terlaris akan muncul setelah ada pesanan." />}
          </section>
          <section className="panel">
            <h2 className="section-title">Pesanan menurut status</h2>
            {statuses.map((status) => {
              const count = db.orders.filter((order) => order.status === status).length;
              return (
                <div className="list-row" key={status}>
                  <span><strong>{statusLabel[status]}</strong><small>{count} pesanan</small></span>
                  <strong>{db.orders.length ? Math.round(100 * count / db.orders.length) : 0}%</strong>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </OwnerGate>
  );
}
