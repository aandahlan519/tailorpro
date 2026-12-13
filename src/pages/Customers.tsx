import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty, Field, Modal, PageHeader } from '../components/ui';
import { useStore } from '../store';
import type { Customer, Measurements } from '../types';
import { emptyMeasurements, submitWith } from './pageUtils';

export function Customers() {
  const { db, isSaving, saveCustomer, deleteCustomer, notify } = useStore();
  const [searchParams] = useSearchParams();
  const focusId = searchParams.get('focus');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Customer | null>(null);
  const customers = useMemo(() => db.customers.filter((customer) =>
    `${customer.name} ${customer.phone} ${customer.email}`.toLowerCase().includes(query.toLowerCase())), [db.customers, query]);

  useEffect(() => {
    if (focusId) document.getElementById(`customer-focus-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusId, customers]);

  const save = async (form: FormData) => {
    const measurements = { ...emptyMeasurements };
    for (const key of Object.keys(measurements) as (keyof Measurements)[]) {
      const value = form.get(key);
      measurements[key] = value === '' || value === null ? null : Number(value);
    }
    const result = await saveCustomer({
      id: editing?.id || '',
      name: String(form.get('name')),
      phone: String(form.get('phone')),
      email: String(form.get('email')),
      address: String(form.get('address')),
      notes: String(form.get('notes')),
      measurements,
    });
    if (!result.ok) {
      notify(result.message);
      return;
    }
    setEditing(null);
  };

  return (
    <div className="page feature-page customers-page">
      <PageHeader
        title="Pelanggan"
        subtitle="Simpan kontak, catatan, dan ukuran pelanggan."
        actions={<button className="btn primary" onClick={() => setEditing({} as Customer)}>+ Pelanggan</button>}
      />
      <section className="panel">
        <div className="toolbar">
          <input placeholder="Cari nama, telepon, email…" value={query} onChange={(event) => setQuery(event.target.value)} />
          <span className="muted">{customers.length} pelanggan</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Nama</th><th>Kontak</th><th>Pesanan</th><th>Ukuran (dada / pinggang / pinggul)</th><th>Aksi</th></tr></thead>
            <tbody>
              {customers.map((customer) => (
                <tr
                  key={customer.id}
                  id={`customer-focus-${customer.id}`}
                  className={focusId === customer.id ? 'focus-highlight' : undefined}
                >
                  <td><strong>{customer.name}</strong><small className="muted" style={{ display: 'block' }}>{customer.address}</small></td>
                  <td>{customer.phone}<small className="muted" style={{ display: 'block' }}>{customer.email}</small></td>
                  <td>{db.orders.filter((order) => order.customerId === customer.id).length}</td>
                  <td>{[customer.measurements.dada, customer.measurements.pinggang, customer.measurements.pinggul].map((value) => value ?? '—').join(' / ')} cm</td>
                  <td>
                    <div className="actions">
                      <button className="btn ghost" onClick={() => setEditing(customer)}>Edit</button>
                      <button
                        className="btn danger"
                        onClick={async () => {
                          const result = await deleteCustomer(customer.id);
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
        {!customers.length && <Empty title="Pelanggan tidak ditemukan" text="Coba kata kunci lain." />}
      </section>

      {editing && (
        <Modal title={editing.id ? 'Ubah pelanggan' : 'Pelanggan baru'} onClose={() => { if (!isSaving) setEditing(null); }} wide>
          <form className="form-grid" onSubmit={submitWith(save)}>
            <Field label="Nama"><input name="name" required defaultValue={editing.name} /></Field>
            <Field label="Telepon"><input name="phone" required defaultValue={editing.phone} /></Field>
            <Field label="Email"><input name="email" type="email" defaultValue={editing.email} /></Field>
            <Field label="Alamat"><input name="address" defaultValue={editing.address} /></Field>
            <Field label="Catatan"><input name="notes" defaultValue={editing.notes} /></Field>
            <div className="full"><h3>Ukuran badan (cm)</h3></div>
            <div className="measure">
              {(['dada', 'pinggang', 'pinggul', 'bahu', 'panjangLengan', 'panjangBaju'] as (keyof Measurements)[]).map((key) => (
                <Field key={key} label={key}><input name={key} type="number" step="0.1" defaultValue={editing.measurements?.[key] ?? ''} /></Field>
              ))}
            </div>
            <div className="form-actions full">
              <button type="button" className="btn ghost" disabled={isSaving} onClick={() => setEditing(null)}>Batal</button>
              <button className="btn primary" disabled={isSaving}>{isSaving ? 'Menyimpan…' : 'Simpan'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
