import type { FormEvent } from 'react';
import { dateISO } from '../lib/format';
import type { Measurements, OrderStatus } from '../types';

export const today = () => dateISO(new Date());

export const submitWith = (handler: (form: FormData) => void | Promise<void>) =>
  async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await handler(new FormData(event.currentTarget));
  };

export const emptyMeasurements: Measurements = {
  dada: null,
  pinggang: null,
  pinggul: null,
  bahu: null,
  panjangLengan: null,
  panjangBaju: null,
};

export const statuses: OrderStatus[] = ['menunggu_kain', 'dalam_proses', 'selesai'];

export const statusLabel: Record<OrderStatus, string> = {
  menunggu_kain: 'Menunggu kain',
  dalam_proses: 'Dalam proses',
  selesai: 'Selesai',
};

export const inputDate = (days = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dateISO(date);
};
