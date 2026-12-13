import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icons';
import { useStore } from '../store';

export function CustomerLogin() {
  const { user, customerLogin, customerLoginWithGoogle } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  if (user) return <Navigate to={user.role === 'customer' ? '/customer' : '/'} replace />;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const result = await customerLogin(email, password);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      navigate('/customer', { replace: true });
    } finally {
      setPending(false);
    }
  };

  const loginGoogle = async () => {
    setError('');
    setPending(true);
    try {
      const result = await customerLoginWithGoogle();
      if (!result.ok) {
        setError(result.message);
        return;
      }
      navigate('/customer', { replace: true });
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="login-screen">
      <section className="login-hero">
        <Link className="login-brand" to="/customer/login" aria-label="TailorPro">
          <span className="login-brand-mark" aria-hidden="true">T</span>
          <strong>TailorPro</strong>
        </Link>

        <div className="login-hero-copy">
          <h1>Tailor<span>Pro</span></h1>
          <h2>Jahitan Rapi, <span>Nyaman di Hati</span></h2>
          <p>Lihat progres jahitan, jadwal selesai,<br className="login-desktop-break" /> dan pembayaran Anda kapan saja.</p>
          <div className="login-benefits">
            <div className="login-benefit">
              <span><Icon name="shirt" size={22} /></span>
              <strong>Pantau<br />Pesanan</strong>
            </div>
            <i aria-hidden="true" />
            <div className="login-benefit">
              <span><Icon name="trendUp" size={22} /></span>
              <strong>Lihat<br />Pembayaran</strong>
            </div>
            <i aria-hidden="true" />
            <div className="login-benefit">
              <span><Icon name="shield" size={22} /></span>
              <strong>Aman &<br />Pribadi</strong>
            </div>
          </div>
        </div>

        <div className="login-machine-art" aria-hidden="true">
          <Icon name="sewingMachine" size={250} />
        </div>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <header className="login-card-header">
            <span className="login-emblem"><Icon name="sewingMachine" size={34} /></span>
            <h2>Masuk ke portal</h2>
            <p>Gunakan akun yang telah dihubungkan toko ke profil pelanggan Anda.</p>
          </header>

          <label className="login-field">
            <span className="login-field-label"><Icon name="mail" size={19} />Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              placeholder="Masukkan email Anda"
              required
            />
          </label>

          <label className="login-field">
            <span className="login-field-label"><Icon name="lock" size={19} />Kata sandi</span>
            <span className="login-password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                minLength={6}
                required
              />
              <button
                type="button"
                className="login-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} size={19} />
              </button>
            </span>
          </label>

          <p className="customer-login-hint">
            Belum memiliki akses? Hubungi toko agar akun Anda dibuat atau dihubungkan ke data pelanggan.
          </p>
          {error ? <div className="form-error" role="alert">{error}</div> : null}

          <button className="login-submit" type="submit" disabled={pending}>
            <Icon name="login" size={18} />
            {pending ? 'Memproses…' : 'Masuk ke portal'}
          </button>

          <div className="login-divider"><span>atau</span></div>

          <button type="button" className="login-google" onClick={loginGoogle} disabled={pending}>
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
              <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
              <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 17.9l6.8-5.2Z" />
              <path fill="#EA4335" d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4Z" />
            </svg>
            Masuk dengan Google
          </button>

          <Link className="customer-login-link" to="/login">
            Login Owner/Kasir <span aria-hidden="true">›</span>
          </Link>
        </form>
      </section>
    </main>
  );
}
