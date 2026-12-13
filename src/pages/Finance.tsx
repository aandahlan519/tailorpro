import { useState } from 'react';
import { Empty, Field, Modal, OwnerGate, PageHeader } from '../components/ui';
import { customerName, remainingOf, sumInRange } from '../lib/insights';
import { formatDate, formatIDR } from '../lib/format';
import { useStore } from '../store';
import type { Expense } from '../types';
import { inputDate, submitWith, today } from './pageUtils';

type FinanceTab = 'ringkasan' | 'pembayaran' | 'pengeluaran';

export function Finance() {
  const { db, isSaving, saveExpense, deleteExpense, notify } = useStore();
  const [tab, setTab] = useState<FinanceTab>('ringkasan');
  const [editing, setEditing] = useState<Expense | null>(null);
  const start = inputDate(-29);
  const end = today();
  const income = sumInRange(db.payments, start, end);
  const expense = sumInRange(db.expenses, start, end);

  const save = async (form: FormData) => {
    const result = await saveExpense({
      id: editing?.id || `exp-${Date.now()}`,
      date: String(form.get('date')),
      category: String(form.get('category')),
      description: String(form.get('description')),
      amount: Number(form.get('amount')),
    });
    if (!result.ok) {
      notify(result.message);
      return;
    }
    setEditing(null);
  };

  const recent = [
    ...db.payments.map((payment) => ({
      date: payment.date,
      label: `${payment.type === 'dp' ? 'DP' : 'Pelunasan'} · ${payment.note}`,
      amount: payment.amount,
    })),
    ...db.expenses.map((item) => ({
      date: item.date,
      label: `${item.category} · ${item.description}`,
      amount: -item.amount,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);

  return (
    <OwnerGate>
      <div className="page feature-page finance-page">
        <PageHeader
          title="Keuangan"
          subtitle="Pantau uang masuk, pembayaran, dan pengeluaran."
          actions={<button className="btn primary" onClick={() => setEditing({} as Expense)}>+ Pengeluaran</button>}
        />
        <div className="kpi-grid">
          <article className="kpi"><span className="muted">Pemasukan 30 hari</span><strong className="kpi-value">{formatIDR(income)}</strong></article>
          <article className="kpi"><span className="muted">Pengeluaran 30 hari</span><strong className="kpi-value">{formatIDR(expense)}</strong></article>
          <article className="kpi"><span className="muted">Selisih kas</span><strong className="kpi-value">{formatIDR(income - expense)}</strong></article>
          <article className="kpi"><span className="muted">Belum tertagih</span><strong className="kpi-value">{formatIDR(db.orders.reduce((total, order) => total + remainingOf(db, order), 0))}</strong></article>
        </div>
        <div className="chips">
          {(['ringkasan', 'pembayaran', 'pengeluaran'] as const).map((value) => (
            <button key={value} className={`chip ${tab === value ? 'active' : ''}`} onClick={() => setTab(value)}>{value}</button>
          ))}
        </div>
        <section className="panel">
          {tab === 'ringkasan' && (
            <>
              <h2 className="section-title">Transaksi terbaru</h2>
              {recent.map((item, index) => (
                <div className="list-row" key={`${item.date}-${index}`}>
                  <span><strong>{item.label}</strong><small>{formatDate(item.date)}</small></span>
                  <strong style={{ color: item.amount < 0 ? 'var(--red)' : 'var(--green)' }}>
                    {item.amount < 0 ? '−' : '+'}{formatIDR(Math.abs(item.amount))}
                  </strong>
                </div>
              ))}
              {!recent.length && <Empty title="Belum ada transaksi" text="Pembayaran dan pengeluaran akan muncul di sini." />}
            </>
          )}
          {tab === 'pembayaran' && (
            <>
              {db.payments.map((payment) => (
                <div className="list-row" key={payment.id}>
                  <span>
                    <strong>{payment.note} · {payment.type}</strong>
                    <small>{customerName(db, db.orders.find((order) => order.id === payment.orderId)?.customerId || '')} · {formatDate(payment.date)}</small>
                  </span>
                  <strong>{formatIDR(payment.amount)}</strong>
                </div>
              ))}
              {!db.payments.length && <Empty title="Belum ada pembayaran" text="Pembayaran pesanan akan muncul di sini." />}
            </>
          )}
          {tab === 'pengeluaran' && (
            <>
              {db.expenses.map((item) => (
                <div className="list-row" key={item.id}>
                  <span><strong>{item.description}</strong><small>{item.category} · {formatDate(item.date)}</small></span>
                  <strong>{formatIDR(item.amount)}</strong>
                  <div className="actions">
                    <button className="btn ghost" onClick={() => setEditing(item)}>Edit</button>
                    <button
                      className="btn danger"
                      onClick={async () => {
                        const result = await deleteExpense(item.id);
                        if (!result.ok) notify(result.message);
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
              {!db.expenses.length && <Empty title="Belum ada pengeluaran" text="Tambahkan pengeluaran usaha untuk mencatatnya." />}
            </>
          )}
        </section>

        {editing && (
          <Modal title={editing.id ? 'Ubah pengeluaran' : 'Catat pengeluaran'} onClose={() => { if (!isSaving) setEditing(null); }}>
            <form className="stack" onSubmit={submitWith(save)}>
              <Field label="Tanggal"><input type="date" name="date" required defaultValue={editing.date || today()} /></Field>
              <Field label="Kategori"><input name="category" required defaultValue={editing.category} /></Field>
              <Field label="Keterangan"><input name="description" required defaultValue={editing.description} /></Field>
              <Field label="Nominal"><input type="number" min="1" name="amount" required defaultValue={editing.amount} /></Field>
              <div className="form-actions"><button className="btn primary" disabled={isSaving}>{isSaving ? 'Menyimpan…' : 'Simpan'}</button></div>
            </form>
          </Modal>
        )}
      </div>
    </OwnerGate>
  );
}
