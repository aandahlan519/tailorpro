import { Suspense, lazy, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Shell } from './components/Shell';
import { useStore } from './store';

const Customers = lazy(() => import('./pages/Customers').then((module) => ({ default: module.Customers })));
const CustomerLogin = lazy(() => import('./pages/CustomerLogin').then((module) => ({ default: module.CustomerLogin })));
const CustomerPortal = lazy(() => import('./pages/CustomerPortal').then((module) => ({ default: module.CustomerPortal })));
const Dashboard = lazy(() => import('./pages/Dashboard').then((module) => ({ default: module.Dashboard })));
const Finance = lazy(() => import('./pages/Finance').then((module) => ({ default: module.Finance })));
const Login = lazy(() => import('./pages/Login').then((module) => ({ default: module.Login })));
const Orders = lazy(() => import('./pages/Orders').then((module) => ({ default: module.Orders })));
const Products = lazy(() => import('./pages/Products').then((module) => ({ default: module.Products })));
const Reports = lazy(() => import('./pages/Reports').then((module) => ({ default: module.Reports })));
const Settings = lazy(() => import('./pages/Settings').then((module) => ({ default: module.Settings })));

function RequireAuth() {
  const { user } = useStore();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role === 'customer') return <Navigate to="/customer" replace />;
  return <Shell />;
}

function RequireCustomer({ children }: { children: ReactNode }) {
  const { user } = useStore();
  if (!user) return <Navigate to="/customer/login" replace />;
  if (user.role !== 'customer') return <Navigate to="/" replace />;
  return children;
}

export function App() {
  return (
    <Suspense fallback={<div className="route-loading" role="status">Memuat halaman…</div>}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/customer/login" element={<CustomerLogin />} />
        <Route path="/customer" element={<RequireCustomer><CustomerPortal /></RequireCustomer>} />
        <Route element={<RequireAuth />}>
          <Route index element={<Dashboard />} />
          <Route path="pesanan" element={<Orders />} />
          <Route path="pelanggan" element={<Customers />} />
          <Route path="produk" element={<Products />} />
          <Route path="keuangan" element={<Finance />} />
          <Route path="laporan" element={<Reports />} />
          <Route path="pengaturan" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
