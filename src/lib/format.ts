export function dateISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dateTimeISO(d: Date): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dateISO(d)}T${hh}:${mm}:00`;
}

export function shiftDate(base: Date, days: number, hour = 12, minute = 0): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

export function formatIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatDate(value: string): string {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(y || 2026, (m || 1) - 1, d || 1));
}

export function formatPct(value: number): string {
  if (value > 0) return `+${value}%`;
  return `${value}%`;
}

export function pctChange(current: number, previous: number): number {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Math.round(((current - previous) / previous) * 100);
}

export function roleLabel(role: Role): string {
  if (role === 'owner') return 'Owner';
  if (role === 'kasir') return 'Kasir';
  return 'Pelanggan';
}

export function greetingName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}
import type { Role } from '../types';

