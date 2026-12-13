import { useState } from 'react';
import { Field, PageHeader } from '../components/ui';
import { useStore } from '../store';

type SettingsTab = 'usaha' | 'akun' | 'notifikasi' | 'data';

export function Settings() {
  const {
    db,
    user,
    isSaving,
    saveStore,
    saveNotificationPrefs,
    saveProfile,
    changePassword,
    resetDemo,
    notify,
  } = useStore();
  const isOwner = user?.role === 'owner';
  const [tab, setTab] = useState<SettingsTab>(() => isOwner ? 'usaha' : 'akun');
  const activeTab = isOwner || tab === 'akun' ? tab : 'akun';
  const tabs: readonly (readonly [SettingsTab, string])[] = isOwner
    ? [['usaha', 'Profil usaha'], ['akun', 'Akun'], ['notifikasi', 'Notifikasi'], ['data', 'Data demo']]
    : [['akun', 'Akun']];

  const run = async (action: () => Promise<{ ok: true } | { ok: false; message: string }>) => {
    const result = await action();
    if (!result.ok) notify(result.message);
  };

  return (
    <div className="page feature-page settings-page">
      <PageHeader title="Pengaturan" subtitle="Kelola profil usaha, akun, dan preferensi aplikasi." />
      <div className="chips">
        {tabs.map(([value, label]) => (
          <button key={value} className={`chip ${activeTab === value ? 'active' : ''}`} onClick={() => setTab(value)}>{label}</button>
        ))}
      </div>
      <section className="panel">
        {isOwner && activeTab === 'usaha' && (
          <form
            className="form-grid"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              await run(() => saveStore({
                name: String(form.get('name')),
                tagline: String(form.get('tagline')),
                phone: String(form.get('phone')),
                email: String(form.get('email')),
                address: String(form.get('address')),
              }));
            }}
          >
            <Field label="Nama usaha"><input name="name" required defaultValue={db.store.name} /></Field>
            <Field label="Slogan"><input name="tagline" defaultValue={db.store.tagline} /></Field>
            <Field label="Telepon"><input name="phone" defaultValue={db.store.phone} /></Field>
            <Field label="Email"><input name="email" type="email" defaultValue={db.store.email} /></Field>
            <Field label="Alamat"><input name="address" defaultValue={db.store.address} /></Field>
            <div className="form-actions full"><button className="btn primary" disabled={isSaving}>{isSaving ? 'Menyimpan…' : 'Simpan profil'}</button></div>
          </form>
        )}

        {activeTab === 'akun' && (
          <div className="stack">
            <form
              className="form-grid"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const result = await saveProfile({ name: String(form.get('name')) });
                if (!result.ok) notify(result.message);
              }}
            >
              <Field label="Nama"><input name="name" required defaultValue={user?.name} /></Field>
              <Field label="Email akun"><input type="email" readOnly value={user?.email ?? ''} /></Field>
              <div className="form-actions full"><button className="btn primary" disabled={isSaving}>{isSaving ? 'Menyimpan…' : 'Simpan profil'}</button></div>
            </form>
            <hr />
            <form
              className="form-grid"
              onSubmit={async (event) => {
                event.preventDefault();
                const formElement = event.currentTarget;
                const form = new FormData(formElement);
                const result = await changePassword(String(form.get('current')), String(form.get('next')));
                if (!result.ok) notify(result.message);
                else formElement.reset();
              }}
            >
              <Field label="Kata sandi saat ini"><input name="current" type="password" required /></Field>
              <Field label="Kata sandi baru (min. 6 karakter)"><input name="next" type="password" minLength={6} required /></Field>
              <div className="form-actions full"><button className="btn ghost" disabled={isSaving}>Ubah kata sandi</button></div>
            </form>
          </div>
        )}

        {isOwner && activeTab === 'notifikasi' && (
          <form
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const result = await saveNotificationPrefs({
                newOrder: form.get('newOrder') === 'on',
                dueSoon: form.get('dueSoon') === 'on',
                lowFabric: form.get('lowFabric') === 'on',
              });
              if (!result.ok) notify(result.message);
            }}
          >
            {([
              ['newOrder', 'Pesanan baru'],
              ['dueSoon', 'Tenggat dekat atau terlewat'],
              ['lowFabric', 'Stok kain menipis'],
            ] as const).map(([key, label]) => (
              <label key={key} className="list-row">
                <strong>{label}</strong>
                <input type="checkbox" name={key} defaultChecked={db.settings.notifications[key]} />
              </label>
            ))}
            <div className="form-actions"><button className="btn primary" disabled={isSaving}>{isSaving ? 'Menyimpan…' : 'Simpan preferensi'}</button></div>
          </form>
        )}

        {isOwner && activeTab === 'data' && (
          <div className="stack">
            <h2>Reset data demo</h2>
            <p className="muted">Mengganti seluruh data di browser ini dengan seed demo bawaan. Tindakan ini tidak dapat dibatalkan.</p>
            <button className="btn danger" onClick={() => { if (confirm('Ganti semua data lokal dengan data demo awal?')) resetDemo(); }}>
              Muat ulang data demo
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
