import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useMutation, useQuery } from '@tanstack/react-query';
import { buildEmptyDb, buildSeed, DB_KEY } from './data/seed';
import { dateISO, dateTimeISO } from './lib/format';
import { paidOf } from './lib/insights';
import { auth, db as firestore } from './lib/firebase';
import { queryClient } from './lib/serverState';
import { tailorProApi } from './services/firebaseApi';
import type { ActionResult, Customer, Db, Expense, Fabric, Order, OrderDraft, OrderStatus, PayType, Payment, Product, Role, StoreProfile, User } from './types';

interface Toast {
  id: number;
  message: string;
}

interface PersistenceOperation {
  write: () => Promise<unknown>;
  rollback: Db;
  invalidate: string[];
  complete?: (result: unknown) => void;
}

interface StoreApi {
  db: Db;
  user: User | null;
  isSaving: boolean;
  toast: Toast | null;
  login: (email: string, password: string) => Promise<ActionResult>;
  loginWithGoogle: () => Promise<ActionResult>;
  customerLogin: (email: string, password: string) => Promise<ActionResult>;
  customerLoginWithGoogle: () => Promise<ActionResult>;
  logout: () => Promise<void>;
  dismissToast: () => void;
  notify: (message: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (ids: string[]) => void;
  saveOrder: (draft: OrderDraft) => Promise<ActionResult>;
  deleteOrder: (id: string) => Promise<ActionResult>;
  setOrderStatus: (id: string, status: OrderStatus) => Promise<ActionResult>;
  addPayment: (input: { orderId: string; amount: number; type: PayType; date: string; note: string }) => Promise<ActionResult>;
  saveCustomer: (input: Omit<Customer, 'createdAt'> & { createdAt?: string }) => Promise<ActionResult>;
  deleteCustomer: (id: string) => Promise<ActionResult>;
  saveProduct: (input: Product) => Promise<ActionResult>;
  deleteProduct: (id: string) => Promise<ActionResult>;
  saveExpense: (input: Expense) => Promise<ActionResult>;
  deleteExpense: (id: string) => Promise<ActionResult>;
  saveFabric: (input: Fabric) => Promise<ActionResult>;
  adjustFabric: (id: string, delta: number) => Promise<ActionResult>;
  saveStore: (input: StoreProfile) => Promise<ActionResult>;
  saveNotificationPrefs: (input: Db['settings']['notifications']) => Promise<ActionResult>;
  saveProfile: (input: { name: string }) => Promise<ActionResult>;
  changePassword: (current: string, next: string) => Promise<ActionResult>;
  resetDemo: () => void;
}

const StoreContext = createContext<StoreApi | null>(null);

function loadDb(): Db {
  return import.meta.env.DEV ? buildSeed() : buildEmptyDb();
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

function authErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && 'code' in error) {
    const code = String(error.code);
    if (code.includes('cancelled') || code.includes('closed')) return 'Login Google dibatalkan.';
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function appUser(
  id: string,
  role: Role,
  email: string,
  name?: string | null,
  avatar?: string | null,
): User {
  return {
    id,
    role,
    email,
    name: name || (role === 'owner' ? 'Owner' : role === 'kasir' ? 'Kasir' : 'Pelanggan'),
    avatar: avatar ?? '',
  };
}

function appUserFromFirebase(user: FirebaseUser, role: Role): User {
  return appUser(user.uid, role, user.email ?? '', user.displayName, user.photoURL);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db>(() => loadDb());
  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const queryEnabled = sessionUserId !== null;
  const activeRole = db.users.find((item) => item.id === sessionUserId)?.role;
  const userQueryKey = auth.currentUser?.uid ?? 'signed-out';
  const staffQueriesEnabled = queryEnabled && (activeRole === 'owner' || activeRole === 'kasir');
  const customersQuery = useQuery({
    queryKey: ['customers', userQueryKey],
    queryFn: tailorProApi.customers.list,
    enabled: staffQueriesEnabled,
  });
  const productsQuery = useQuery({
    queryKey: ['products', userQueryKey],
    queryFn: tailorProApi.products.list,
    enabled: staffQueriesEnabled,
  });
  const ordersQuery = useQuery({
    queryKey: ['orders', userQueryKey],
    queryFn: tailorProApi.orders.list,
    enabled: staffQueriesEnabled,
  });
  const paymentsQuery = useQuery({
    queryKey: ['payments', userQueryKey],
    queryFn: tailorProApi.payments.list,
    enabled: staffQueriesEnabled,
  });
  const expensesQuery = useQuery({
    queryKey: ['expenses', userQueryKey],
    queryFn: tailorProApi.expenses.list,
    enabled: staffQueriesEnabled && activeRole === 'owner',
  });
  const fabricsQuery = useQuery({
    queryKey: ['fabrics', userQueryKey],
    queryFn: tailorProApi.fabrics.list,
    enabled: staffQueriesEnabled,
  });
  const usersQuery = useQuery({
    queryKey: ['tenant-users', userQueryKey],
    queryFn: async () => {
      const currentUid = auth.currentUser?.uid;
      if (!currentUid) return [];
      const snapshot = await getDoc(doc(firestore, 'tenants', 'dahlan-tailor', 'users', currentUid));
      return snapshot.exists() ? [{ id: snapshot.id, ...snapshot.data() } as User] : [];
    },
    enabled: staffQueriesEnabled,
  });
  const storeQuery = useQuery({
    queryKey: ['store-profile', userQueryKey],
    queryFn: tailorProApi.store.get,
    enabled: staffQueriesEnabled,
  });
  const sequenceQuery = useQuery({
    queryKey: ['order-sequences', userQueryKey],
    queryFn: async () => {
      const snapshot = await getDoc(doc(firestore, 'tenants', 'dahlan-tailor', 'metadata', 'order-sequences'));
      return snapshot.exists() ? snapshot.data().seq as Record<string, number> : {};
    },
    enabled: staffQueriesEnabled,
  });
  const tenantQuery = useQuery({
    queryKey: ['tenant', userQueryKey],
    queryFn: async () => {
      const snapshot = await getDoc(doc(firestore, 'tenants', 'dahlan-tailor'));
      return snapshot.exists() ? snapshot.data() : {};
    },
    enabled: queryEnabled,
  });

  useEffect(() => {
    if (!queryEnabled) return;
    setDb((current) => ({
      ...current,
      customers: customersQuery.data ?? current.customers,
      products: productsQuery.data ?? current.products,
      orders: ordersQuery.data ?? current.orders,
      payments: paymentsQuery.data ?? current.payments,
      expenses: expensesQuery.data ?? current.expenses,
      fabrics: fabricsQuery.data ?? current.fabrics,
      users: usersQuery.data?.length ? usersQuery.data : current.users,
      store: storeQuery.data ?? current.store,
      settings: tenantQuery.data?.settings ?? current.settings,
      seq: sequenceQuery.data ?? current.seq,
    }));
  }, [
    queryEnabled,
    customersQuery.data,
    productsQuery.data,
    ordersQuery.data,
    paymentsQuery.data,
    expensesQuery.data,
    fabricsQuery.data,
    usersQuery.data,
    storeQuery.data,
    tenantQuery.data,
    sequenceQuery.data,
  ]);

  const queryError = [
    customersQuery.error,
    productsQuery.error,
    ordersQuery.error,
    paymentsQuery.error,
    expensesQuery.error,
    fabricsQuery.error,
    usersQuery.error,
    storeQuery.error,
    sequenceQuery.error,
    tenantQuery.error,
  ].find((error) => error !== null);
  useEffect(() => {
    if (queryEnabled && queryError) {
      setToast({ id: Date.now(), message: `Gagal memuat data: ${queryError.message}` });
    }
  }, [queryEnabled, queryError]);

  useEffect(() => {
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setSessionUserId(null);
        setDb(buildEmptyDb());
        return;
      }

      if (!firebaseUser.emailVerified) {
        setSessionUserId(null);
        return;
      }

      try {
        const role = await tailorProApi.auth.ensureRole();
        const id = firebaseUser.uid;
        setDb({
          ...buildEmptyDb(),
          users: [appUser(id, role, firebaseUser.email ?? '', firebaseUser.displayName, firebaseUser.photoURL)],
        });
        setSessionUserId(id);
      } catch (error) {
        setSessionUserId(null);
        const message = error instanceof Error ? error.message : 'Tidak dapat memverifikasi role akun.';
        if (!message.includes('Role belum disiapkan')) {
          setToast({ id: Date.now(), message: `Gagal memuat akun: ${message}` });
        }
      }
    });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const user = db.users.find((item) => item.id === sessionUserId) ?? null;

  const notify = (message: string) => setToast({ id: Date.now(), message });
  const persistence = useMutation<unknown, Error, PersistenceOperation>({
    mutationFn: (operation) => operation.write(),
    onError: (_error, operation) => {
      setDb(operation.rollback);
      for (const key of operation.invalidate) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
    onSuccess: (result, operation) => {
      operation.complete?.(result);
      for (const key of operation.invalidate) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });
  const persist = (
    write: () => Promise<unknown>,
    invalidate: string[],
    complete?: (result: unknown) => void,
  ): Promise<ActionResult> => {
    return persistence.mutateAsync({ write, rollback: db, invalidate, complete })
      .then((): ActionResult => ({ ok: true }))
      .catch((error: unknown) => ({
        ok: false,
        message: error instanceof Error ? error.message : 'Gagal menyimpan perubahan.',
      }));
  };

  const api: StoreApi = {
    db,
    user,
    isSaving: persistence.isPending,
    toast,
    dismissToast: () => setToast(null),
    notify,
    login: async (email, password) => {
      const normalizedEmail = email.trim().toLowerCase();
      try {
        await signInWithEmailAndPassword(auth, normalizedEmail, password);
        const role = await tailorProApi.auth.ensureRole();
        const firebaseUser = auth.currentUser;
        if (!firebaseUser) return { ok: false, message: 'Sesi Firebase tidak ditemukan.' };
        const foundId = firebaseUser.uid;
        setDb((current) => ({
          ...current,
          users: [...current.users.filter((item) => item.id !== foundId), appUser(
            foundId,
            role,
            firebaseUser.email ?? normalizedEmail,
            firebaseUser.displayName,
            firebaseUser.photoURL,
          )],
        }));
        setSessionUserId(foundId);
        return { ok: true };
      } catch (error) {
        return { ok: false, message: authErrorMessage(error, 'Email atau kata sandi tidak sesuai.') };
      }
    },
    loginWithGoogle: async () => {
      try {
        const credential = await signInWithPopup(auth, new GoogleAuthProvider());
        const role = await tailorProApi.auth.ensureRole();
        const id = credential.user.uid;
        setDb((current) => ({
          ...current,
          users: [...current.users.filter((item) => item.id !== id), appUser(
            id,
            role,
            credential.user.email ?? '',
            credential.user.displayName,
            credential.user.photoURL,
          )],
        }));
        setSessionUserId(id);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          message: authErrorMessage(error, 'Login Google gagal atau akun belum diprovisikan administrator.'),
        };
      }
    },
    customerLogin: async (email, password) => {
      try {
        const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
        if (!credential.user.emailVerified) {
          await signOut(auth);
          return { ok: false, message: 'Email akun belum terverifikasi. Hubungi toko untuk bantuan.' };
        }
        const role = await tailorProApi.auth.ensureRole();
        if (role !== 'customer') {
          await signOut(auth);
          return { ok: false, message: 'Akun ini untuk operasional toko. Silakan gunakan halaman login Owner/Kasir.' };
        }
        setDb({ ...buildEmptyDb(), users: [appUserFromFirebase(credential.user, role)] });
        setSessionUserId(credential.user.uid);
        return { ok: true };
      } catch (error) {
        await signOut(auth);
        return { ok: false, message: authErrorMessage(error, 'Login customer gagal. Periksa akun dan koneksi Anda.') };
      }
    },
    customerLoginWithGoogle: async () => {
      try {
        const credential = await signInWithPopup(auth, new GoogleAuthProvider());
        const role = await tailorProApi.auth.ensureRole();
        if (role !== 'customer') {
          await signOut(auth);
          return { ok: false, message: 'Akun ini untuk operasional toko. Silakan gunakan halaman login Owner/Kasir.' };
        }
        setDb({ ...buildEmptyDb(), users: [appUserFromFirebase(credential.user, role)] });
        setSessionUserId(credential.user.uid);
        return { ok: true };
      } catch (error) {
        await signOut(auth);
        return { ok: false, message: authErrorMessage(error, 'Login Google customer gagal.') };
      }
    },
    logout: async () => {
      setSessionUserId(null);
      setDb(buildEmptyDb());
      await signOut(auth);
    },
    markNotificationRead: (id) => {
      setDb((current) =>
        current.readNotificationIds.includes(id)
          ? current
          : { ...current, readNotificationIds: [...current.readNotificationIds, id] },
      );
    },
    markAllNotificationsRead: (ids) => {
      setDb((current) => ({
        ...current,
        readNotificationIds: Array.from(new Set([...current.readNotificationIds, ...ids])),
      }));
    },
    saveOrder: async (draft) => {
      if (!draft.customerId || !draft.productId) return { ok: false, message: 'Pelanggan dan produk wajib diisi.' };
      if (draft.quantity < 1) return { ok: false, message: 'Jumlah minimal 1.' };
      if (draft.unitPrice < 0) return { ok: false, message: 'Harga tidak valid.' };
      const total = draft.unitPrice * draft.quantity;
      const initialPay = draft.initialPay ?? 0;
      if (initialPay < 0 || initialPay > total) {
        return { ok: false, message: 'Uang muka tidak boleh melebihi total pesanan.' };
      }
      const existing = draft.id ? db.orders.find((order) => order.id === draft.id) : undefined;
      if (existing && total < paidOf(db, existing.id)) {
        return { ok: false, message: 'Total baru lebih kecil dari pembayaran yang sudah masuk.' };
      }
      const now = new Date();
      const id = existing?.id ?? uid('ord');
      const year = String(now.getFullYear());
      const next = db.seq[year] ?? 1;
      const savedOrder: Order = {
        id,
        code: existing?.code ?? `PJ-${year}-${String(next).padStart(4, '0')}`,
        customerId: draft.customerId,
        productId: draft.productId,
        quantity: draft.quantity,
        unitPrice: draft.unitPrice,
        status: draft.status,
        modelNotes: draft.modelNotes.trim(),
        sizeNotes: draft.sizeNotes.trim(),
        dueDate: draft.dueDate,
        createdAt: existing?.createdAt ?? dateTimeISO(now),
        completedAt:
          draft.status === 'selesai' ? existing?.completedAt ?? dateTimeISO(now) : null,
      };
      const savedPayment = !existing && initialPay > 0 ? {
        id: uid('pay'),
        orderId: id,
        date: dateISO(now),
        amount: initialPay,
        type: initialPay >= total ? 'pelunasan' as const : 'dp' as const,
        note: initialPay >= total ? 'Pelunasan di muka' : 'Uang muka',
      } : undefined;
      setDb((current) => ({
        ...current,
        orders: existing
          ? current.orders.map((item) => item.id === id ? savedOrder : item)
          : [savedOrder, ...current.orders],
        payments: savedPayment ? [savedPayment, ...current.payments] : current.payments,
        seq: existing ? current.seq : { ...current.seq, [year]: next + 1 },
      }));
      const result = await persist(
        () => tailorProApi.orders.saveTransactional(savedOrder, savedPayment),
        ['orders', 'payments', 'order-sequences'],
        (code) => {
          if (typeof code !== 'string') return;
          setDb((current) => ({
            ...current,
            orders: current.orders.map((order) => order.id === savedOrder.id
              ? { ...order, code }
              : order),
          }));
        },
      );
      if (!result.ok) return result;
      notify('Pesanan tersimpan');
      return { ok: true };
    },
    deleteOrder: async (id) => {
      setDb((current) => ({
        ...current,
        orders: current.orders.filter((order) => order.id !== id),
        payments: current.payments.filter((payment) => payment.orderId !== id),
      }));
      const result = await persist(() => tailorProApi.orders.remove(id), ['orders', 'payments']);
      if (!result.ok) return result;
      notify('Pesanan dihapus');
      return { ok: true };
    },
    setOrderStatus: async (id, status) => {
      const order = db.orders.find((item) => item.id === id);
      if (!order) return { ok: false, message: 'Pesanan tidak ditemukan.' };
      const updated = {
        ...order,
        status,
        completedAt: status === 'selesai' ? order.completedAt ?? dateTimeISO(new Date()) : null,
      };
      setDb((current) => ({
        ...current,
        orders: current.orders.map((item) => item.id === id ? updated : item),
      }));
      const result = await persist(() => tailorProApi.orders.save(id, {
        status: updated.status,
        completedAt: updated.completedAt,
      }), ['orders']);
      if (!result.ok) return result;
      notify('Status pesanan diperbarui');
      return { ok: true };
    },
    addPayment: async (input) => {
      if (input.amount <= 0) return { ok: false, message: 'Nominal pembayaran harus lebih dari nol.' };
      const order = db.orders.find((item) => item.id === input.orderId);
      if (!order) return { ok: false, message: 'Pesanan tidak ditemukan.' };
      const remain = order.unitPrice * order.quantity - paidOf(db, order.id);
      if (input.amount > remain) return { ok: false, message: 'Nominal melebihi sisa tagihan.' };
      const savedPayment: Payment = {
        id: uid('pay'),
        orderId: input.orderId,
        date: input.date,
        amount: input.amount,
        type: input.type,
        note: input.note.trim() || (input.type === 'dp' ? 'Uang muka' : 'Pelunasan'),
      };
      setDb((current) => ({ ...current, payments: [savedPayment, ...current.payments] }));
      const result = await persist(() => tailorProApi.payments.addTransactional(savedPayment), ['payments', 'orders']);
      if (!result.ok) return result;
      notify('Pembayaran tercatat');
      return { ok: true };
    },
    saveCustomer: async (input) => {
      if (!input.name.trim() || !input.phone.trim()) {
        return { ok: false, message: 'Nama dan nomor telepon wajib diisi.' };
      }
      const existing = db.customers.find((item) => item.id === input.id);
      const saved: Customer = {
        id: existing?.id ?? (input.id || uid('cus')),
        name: input.name.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        notes: input.notes.trim(),
        measurements: input.measurements,
        createdAt: existing?.createdAt ?? input.createdAt ?? dateTimeISO(new Date()),
      };
      setDb((current) => {
        return {
          ...current,
          customers: existing
            ? current.customers.map((item) => (item.id === saved.id ? saved : item))
            : [saved, ...current.customers],
        };
      });
      const result = await persist(() => tailorProApi.customers.save(saved), ['customers']);
      if (!result.ok) return result;
      notify('Data pelanggan tersimpan');
      return { ok: true };
    },
    deleteCustomer: async (id) => {
      if (db.orders.some((order) => order.customerId === id)) {
        return { ok: false, message: 'Pelanggan masih punya riwayat pesanan.' };
      }
      setDb((current) => ({ ...current, customers: current.customers.filter((item) => item.id !== id) }));
      const result = await persist(() => tailorProApi.customers.remove(id), ['customers']);
      if (!result.ok) return result;
      notify('Pelanggan dihapus');
      return { ok: true };
    },
    saveProduct: async (input) => {
      if (!input.name.trim() || input.unitPrice < 0) {
        return { ok: false, message: 'Nama dan harga produk wajib valid.' };
      }
      const existing = db.products.find((item) => item.id === input.id);
      const saved: Product = { ...input, name: input.name.trim(), description: input.description.trim() };
      setDb((current) => {
        return {
          ...current,
          products: existing
            ? current.products.map((item) => (item.id === saved.id ? saved : item))
            : [saved, ...current.products],
        };
      });
      const result = await persist(() => tailorProApi.products.save(saved), ['products']);
      if (!result.ok) return result;
      notify('Produk tersimpan');
      return { ok: true };
    },
    deleteProduct: async (id) => {
      if (db.orders.some((order) => order.productId === id)) {
        return { ok: false, message: 'Produk sudah dipakai di pesanan dan tidak bisa dihapus.' };
      }
      setDb((current) => ({ ...current, products: current.products.filter((item) => item.id !== id) }));
      const result = await persist(() => tailorProApi.products.remove(id), ['products']);
      if (!result.ok) return result;
      notify('Produk dihapus');
      return { ok: true };
    },
    saveExpense: async (input) => {
      if (input.amount <= 0 || !input.description.trim()) {
        return { ok: false, message: 'Isi keterangan dan nominal pengeluaran.' };
      }
      const existing = db.expenses.find((item) => item.id === input.id);
      const saved: Expense = { ...input, description: input.description.trim() };
      setDb((current) => {
        return {
          ...current,
          expenses: existing
            ? current.expenses.map((item) => (item.id === saved.id ? saved : item))
            : [saved, ...current.expenses],
        };
      });
      const result = await persist(() => tailorProApi.expenses.save(saved), ['expenses']);
      if (!result.ok) return result;
      notify('Pengeluaran tersimpan');
      return { ok: true };
    },
    deleteExpense: async (id) => {
      setDb((current) => ({ ...current, expenses: current.expenses.filter((item) => item.id !== id) }));
      const result = await persist(() => tailorProApi.expenses.remove(id), ['expenses']);
      if (!result.ok) return result;
      notify('Pengeluaran dihapus');
      return { ok: true };
    },
    saveFabric: async (input) => {
      setDb((current) => {
        const existing = current.fabrics.find((item) => item.id === input.id);
        return {
          ...current,
          fabrics: existing
            ? current.fabrics.map((item) => (item.id === input.id ? input : item))
            : [input, ...current.fabrics],
        };
      });
      const result = await persist(() => tailorProApi.fabrics.save(input), ['fabrics']);
      if (!result.ok) return result;
      notify('Stok kain diperbarui');
      return { ok: true };
    },
    adjustFabric: async (id, delta) => {
      const currentFabric = db.fabrics.find((item) => item.id === id);
      if (!currentFabric) return { ok: false, message: 'Stok kain tidak ditemukan.' };
      const adjusted = {
        ...currentFabric,
        stockMeter: Math.max(0, Math.round((currentFabric.stockMeter + delta) * 10) / 10),
      };
      setDb((current) => ({
        ...current,
        fabrics: current.fabrics.map((item) => item.id === id ? adjusted : item),
      }));
      const result = await persist(() => tailorProApi.fabrics.save(adjusted), ['fabrics']);
      if (!result.ok) return result;
      notify('Stok kain diperbarui');
      return { ok: true };
    },
    saveStore: async (input) => {
      setDb((current) => ({ ...current, store: input }));
      const result = await persist(() => tailorProApi.store.save(input), ['store-profile']);
      if (!result.ok) return result;
      notify('Profil usaha tersimpan');
      return { ok: true };
    },
    saveNotificationPrefs: async (input) => {
      setDb((current) => ({ ...current, settings: { ...current.settings, notifications: input } }));
      const result = await persist(() => tailorProApi.notifications.savePreferences(input), ['tenant']);
      if (!result.ok) return result;
      notify('Preferensi notifikasi tersimpan');
      return { ok: true };
    },
    saveProfile: async (input) => {
      if (!user) return { ok: false, message: 'Sesi tidak ditemukan.' };
      if (!input.name.trim()) return { ok: false, message: 'Nama wajib diisi.' };
      setDb((current) => ({
        ...current,
        users: current.users.map((item) =>
          item.id === user.id ? { ...item, name: input.name.trim() } : item,
        ),
      }));
      if (auth.currentUser) {
        const result = await persist(() => tailorProApi.users.saveProfile({
          name: input.name.trim(),
        }), ['tenant-users']);
        if (!result.ok) return result;
      }
      notify('Profil akun tersimpan');
      return { ok: true };
    },
    changePassword: async (currentPassword, next) => {
      const firebaseUser = auth.currentUser;
      if (!firebaseUser?.email) return { ok: false, message: 'Sesi tidak ditemukan.' };
      if (next.trim().length < 6) return { ok: false, message: 'Kata sandi baru minimal 6 karakter.' };
      try {
        await signInWithEmailAndPassword(auth, firebaseUser.email, currentPassword);
        await updatePassword(firebaseUser, next);
        notify('Kata sandi diperbarui');
        return { ok: true };
      } catch {
        return { ok: false, message: 'Kata sandi lama tidak sesuai.' };
      }
    },
    resetDemo: () => {
      if (!import.meta.env.DEV) {
        notify('Reset demo hanya tersedia saat development.');
        return;
      }
      const fresh = buildSeed();
      localStorage.removeItem(DB_KEY);
      setDb(fresh);
      notify('Data demo dimuat ulang');
    },
  };

  return (
    <StoreContext.Provider value={api}>
      {children}
      {toast && (
        <div className="toast" role="status">
          {toast.message}
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreApi {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore harus dipakai di dalam StoreProvider');
  return ctx;
}
