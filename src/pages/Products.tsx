import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Empty, Field, Modal, PageHeader, ProductThumb } from '../components/ui';
import { formatIDR } from '../lib/format';
import { useStore } from '../store';
import type { Fabric, Product } from '../types';
import { submitWith } from './pageUtils';

export function Products() {
  const { db, isSaving, saveProduct, deleteProduct, saveFabric, adjustFabric, notify } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const focusId = searchParams.get('focus');
  const lowStockOnly = searchParams.get('stok') === '1';
  const [tab, setTab] = useState<'produk' | 'kain'>(() => lowStockOnly ? 'kain' : 'produk');
  const [editing, setEditing] = useState<Product | null>(null);
  const [fabric, setFabric] = useState<Fabric | null>(null);
  const [query, setQuery] = useState('');
  const products = useMemo(() => db.products.filter((product) => product.name.toLowerCase().includes(query.toLowerCase())), [db.products, query]);
  const fabrics = useMemo(() => db.fabrics.filter((item) => !lowStockOnly || item.stockMeter <= item.minStock), [db.fabrics, lowStockOnly]);

  useEffect(() => {
    if (lowStockOnly) setTab('kain');
  }, [lowStockOnly]);

  useEffect(() => {
    if (tab === 'produk' && focusId) {
      document.getElementById(`product-focus-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusId, products, tab]);

  const save = async (form: FormData) => {
    const result = await saveProduct({
      id: editing?.id || `prd-${Date.now()}`,
      name: String(form.get('name')),
      category: String(form.get('category')),
      description: String(form.get('description')),
      unitPrice: Number(form.get('unitPrice')),
      image: String(form.get('image')),
      tint: editing?.tint || '#dbeafe',
      active: form.get('active') === 'on',
    });
    if (!result.ok) {
      notify(result.message);
      return;
    }
    setEditing(null);
  };

  const saveStock = async (form: FormData) => {
    const result = await saveFabric({
      id: fabric?.id || `fab-${Date.now()}`,
      name: String(form.get('name')),
      color: String(form.get('color')),
      stockMeter: Number(form.get('stockMeter')),
      minStock: Number(form.get('minStock')),
      supplier: String(form.get('supplier')),
    });
    if (!result.ok) {
      notify(result.message);
      return;
    }
    setFabric(null);
  };

  return (
    <div className="page feature-page products-page">
      <PageHeader
        title="Produk & Layanan"
        subtitle="Atur katalog jahitan dan pantau persediaan kain."
        actions={<button className="btn primary" onClick={() => tab === 'produk' ? setEditing({} as Product) : setFabric({} as Fabric)}>+ {tab === 'produk' ? 'Produk' : 'Stok kain'}</button>}
      />
      <div className="chips">
        <button className={`chip ${tab === 'produk' ? 'active' : ''}`} onClick={() => setTab('produk')}>Katalog produk</button>
        <button className={`chip ${tab === 'kain' ? 'active' : ''}`} onClick={() => setTab('kain')}>Stok kain ({db.fabrics.length})</button>
      </div>

      {tab === 'produk' ? (
        <>
          <div className="toolbar"><input placeholder="Cari produk…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
          <div className="catalog-grid">
            {products.map((product) => (
              <article
                className={`catalog-card ${focusId === product.id ? 'focus-highlight' : ''}`}
                id={`product-focus-${product.id}`}
                key={product.id}
              >
                <ProductThumb product={product} size={80} />
                <div className="catalog-body">
                  <div className="panel-head"><strong>{product.name}</strong><span className="badge st-muted">{product.category}</span></div>
                  <p className="muted">{product.description}</p>
                  <strong>{formatIDR(product.unitPrice)}</strong>
                  <div className="actions">
                    <button className="btn ghost" onClick={() => setEditing(product)}>Edit</button>
                    <button
                      className="btn danger"
                      onClick={async () => {
                        const result = await deleteProduct(product.id);
                        if (!result.ok) notify(result.message);
                      }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </article>
            ))}
            {!products.length && <Empty title="Produk tidak ditemukan" text="Tambahkan produk atau ubah kata pencarian." />}
          </div>
        </>
      ) : (
        <section className="panel">
          {lowStockOnly && (
            <div className="toolbar">
              <span className="muted">Menampilkan kain yang stoknya menyentuh batas minimum.</span>
              <button
                className="btn ghost"
                onClick={() => setSearchParams((current) => {
                  const next = new URLSearchParams(current);
                  next.delete('stok');
                  return next;
                })}
              >
                Tampilkan semua stok
              </button>
            </div>
          )}
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Bahan</th><th>Pemasok</th><th>Stok</th><th>Minimum</th><th>Penyesuaian</th><th>Aksi</th></tr></thead>
              <tbody>
                {fabrics.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong><small className="muted" style={{ display: 'block' }}>{item.color}</small></td>
                    <td>{item.supplier}</td>
                    <td>{item.stockMeter} m {item.stockMeter <= item.minStock && <span className="badge st-amber">Menipis</span>}</td>
                    <td>{item.minStock} m</td>
                    <td>
                      <div className="actions">
                        <button className="btn soft" disabled={isSaving} onClick={async () => { const result = await adjustFabric(item.id, -1); if (!result.ok) notify(result.message); }}>-1 m</button>
                        <button className="btn soft" disabled={isSaving} onClick={async () => { const result = await adjustFabric(item.id, 1); if (!result.ok) notify(result.message); }}>+1 m</button>
                      </div>
                    </td>
                    <td><button className="btn ghost" onClick={() => setFabric(item)}>Ubah</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!fabrics.length && <Empty title="Tidak ada stok kain menipis" text="Semua stok kain masih di atas batas minimum." />}
        </section>
      )}

      {editing && (
        <Modal title={editing.id ? 'Ubah produk' : 'Produk baru'} onClose={() => { if (!isSaving) setEditing(null); }}>
          <form className="stack" onSubmit={submitWith(save)}>
            <Field label="Nama"><input name="name" required defaultValue={editing.name} /></Field>
            <Field label="Kategori"><input name="category" required defaultValue={editing.category} /></Field>
            <Field label="Harga satuan"><input name="unitPrice" type="number" min="0" required defaultValue={editing.unitPrice} /></Field>
            <Field label="URL gambar"><input name="image" defaultValue={editing.image} /></Field>
            <Field label="Deskripsi"><textarea name="description" defaultValue={editing.description} /></Field>
            <label><input type="checkbox" name="active" defaultChecked={editing.active ?? true} /> Aktif</label>
            <div className="form-actions"><button className="btn primary" disabled={isSaving}>{isSaving ? 'Menyimpan…' : 'Simpan'}</button></div>
          </form>
        </Modal>
      )}
      {fabric && (
        <Modal title={fabric.id ? 'Ubah stok kain' : 'Tambah kain'} onClose={() => { if (!isSaving) setFabric(null); }}>
          <form className="stack" onSubmit={submitWith(saveStock)}>
            <Field label="Nama kain"><input name="name" required defaultValue={fabric.name} /></Field>
            <Field label="Warna"><input name="color" defaultValue={fabric.color} /></Field>
            <Field label="Pemasok"><input name="supplier" defaultValue={fabric.supplier} /></Field>
            <Field label="Stok (meter)"><input name="stockMeter" type="number" min="0" step="0.1" required defaultValue={fabric.stockMeter ?? 0} /></Field>
            <Field label="Batas minimum"><input name="minStock" type="number" min="0" step="0.1" required defaultValue={fabric.minStock ?? 1} /></Field>
            <div className="form-actions"><button className="btn primary" disabled={isSaving}>{isSaving ? 'Menyimpan…' : 'Simpan stok'}</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
