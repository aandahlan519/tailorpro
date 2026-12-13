import { useEffect, useState, type ReactNode } from 'react';
import type { OrderStatus, Product } from '../types';
import { useStore } from '../store';

const STATUS: Record<OrderStatus, { label: string; className: string }> = {
  dalam_proses: { label: 'Dalam Proses', className: 'st-blue' },
  menunggu_kain: { label: 'Menunggu Kain', className: 'st-amber' },
  selesai: { label: 'Selesai', className: 'st-green' },
};

export function statusMeta(status: OrderStatus) {
  return STATUS[status];
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const meta = STATUS[status];
  return <span className={`badge ${meta.className}`}>{meta.label}</span>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} · TailorPro`;
  }, [title]);
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className={`modal ${wide ? 'wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            ×
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.max(11, size * 0.34) }}>
      {!failed && src ? <img src={src} alt="" onError={() => setFailed(true)} /> : initials}
    </span>
  );
}

export function ProductThumb({ product, size = 48 }: { product?: Product | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="thumb" style={{ width: size, height: size, background: product?.tint ?? '#e2e8f0' }}>
      {product && !failed && product.image ? (
        <img src={product.image} alt="" onError={() => setFailed(true)} />
      ) : (
        <span>{product?.name.slice(0, 1) ?? '?'}</span>
      )}
    </span>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}

export function OwnerGate({ children }: { children: ReactNode }) {
  const { user } = useStore();
  if (user?.role === 'owner') return children;
  return (
    <section className="locked card">
      <h2>Khusus Owner</h2>
      <p>Data pendapatan, laporan, dan langganan hanya bisa dibuka akun pemilik usaha.</p>
    </section>
  );
}

export function Progress({ value }: { value: number }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div className="progress" aria-hidden>
      <span style={{ width: `${width}%` }} />
    </div>
  );
}
