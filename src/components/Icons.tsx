import type { ReactNode } from 'react';

export type IconName =
  | 'dashboard'
  | 'orders'
  | 'customers'
  | 'products'
  | 'finance'
  | 'reports'
  | 'settings'
  | 'search'
  | 'bell'
  | 'plus'
  | 'logout'
  | 'user'
  | 'trendUp'
  | 'trendDown'
  | 'close'
  | 'menu'
  | 'download'
  | 'scissors'
  | 'sewingMachine'
  | 'mail'
  | 'lock'
  | 'eye'
  | 'eyeOff'
  | 'login'
  | 'shirt'
  | 'shield';

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  const paths: Record<IconName, ReactNode> = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    orders: (
      <>
        <path d="M7 7h10M7 12h10M7 17h6" />
        <rect x="3" y="4" width="18" height="16" rx="2" />
      </>
    ),
    customers: (
      <>
        <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1" />
        <circle cx="9.5" cy="7.5" r="3" />
        <path d="M20 19v-1a3.5 3.5 0 0 0-2.5-3.3" />
        <path d="M16 4.2a3 3 0 0 1 0 5.6" />
      </>
    ),
    products: (
      <>
        <path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z" />
        <path d="M12 12 4 8M12 12l8-4M12 12v9" />
      </>
    ),
    finance: (
      <>
        <rect x="3" y="6" width="18" height="13" rx="2" />
        <path d="M3 10h18M7 15h4" />
      </>
    ),
    reports: (
      <>
        <path d="M4 19V5M4 19h16" />
        <path d="M8 16v-4M12 16V8M16 16v-6" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4 4" />
      </>
    ),
    bell: (
      <>
        <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2H4.5L6 16Z" />
        <path d="M10 19a2 2 0 0 0 4 0" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    logout: (
      <>
        <path d="M10 7V5a2 2 0 0 1 2-2h7v18h-7a2 2 0 0 1-2-2v-2" />
        <path d="M4 12h10M11 9l3 3-3 3" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3.2" />
        <path d="M5 19a7 7 0 0 1 14 0" />
      </>
    ),
    trendUp: <path d="M4 16 10 10l4 4 6-7M14 7h6v6" />,
    trendDown: <path d="m4 8 6 6 4-4 6 7M14 17h6V11" />,
    close: (
      <>
        <path d="M6 6l12 12M18 6 6 18" />
      </>
    ),
    menu: (
      <>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </>
    ),
    download: (
      <>
        <path d="M12 4v11M7 11l5 5 5-5" />
        <path d="M5 19h14" />
      </>
    ),
    scissors: (
      <>
        <circle cx="6" cy="7" r="2.2" />
        <circle cx="6" cy="17" r="2.2" />
        <path d="M8 8.5 20 18M8 15.5 20 6" />
      </>
    ),
    sewingMachine: (
      <>
        <path d="M3 19h18M5 19v-3h4v-3h7v3h4v3" />
        <path d="M7 13V6h6a4 4 0 0 1 4 4v3" />
        <path d="M13 6V4h4v2M7 8h4M10 10h4M6 16h2M17 16h2" />
        <circle cx="17.5" cy="8.5" r="1.5" />
      </>
    ),
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m4 7 8 6 8-6" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
      </>
    ),
    eye: (
      <>
        <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
    eyeOff: (
      <>
        <path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6 0 9.5 6 9.5 6a15 15 0 0 1-3.1 3.7M6.2 6.7C3.9 8.2 2.5 12 2.5 12s3.5 6 9.5 6a10 10 0 0 0 3-.5" />
        <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      </>
    ),
    login: (
      <>
        <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
        <path d="m10 8 4 4-4 4M14 12H3" />
      </>
    ),
    shirt: <path d="m8 4 4 2 4-2 5 3-2 4-3-1v10H8V10l-3 1-2-4 5-3Z" />,
    shield: (
      <>
        <path d="m12 3 7 3v5c0 4.5-2.8 7.9-7 10-4.2-2.1-7-5.5-7-10V6l7-3Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  };
  return <svg {...common}>{paths[name]}</svg>;
}
