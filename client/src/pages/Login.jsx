import { useState } from 'react';

export default function Login({ onLogin, error: propError, loading = false }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setLocalError('');

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setLocalError('Harap isi username/email dan password.');
      return;
    }

    if (onLogin) {
      onLogin({ username: trimmedUser, password });
    } else {
      // Form siap dihubungkan ke handler atau auth backend saat integrasi
      setLocalError('Sistem autentikasi backend belum dihubungkan.');
    }
  };

  const errorMessage = propError || localError;

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.brandHeader}>
          <div style={styles.logoBadge}>🍜</div>
          <h1 style={styles.title}>Warmindo Bekawan</h1>
          <p style={styles.subtitle}>Sistem Kasir & Dashboard Operasional</p>
        </div>

        {errorMessage && (
          <div className="alert" style={styles.alert}>
            <span>⚠️</span> {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.fieldGroup}>
            <label htmlFor="username" style={styles.label}>
              Username / Email
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              placeholder="Masukkan username atau email"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={loading}
              required
              style={styles.input}
            />
          </div>

          <div style={styles.fieldGroup}>
            <label htmlFor="password" style={styles.label}>
              Password
            </label>
            <div style={styles.passwordWrapper}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                required
                style={styles.passwordInput}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                style={styles.toggleButton}
                tabIndex={-1}
              >
                {showPassword ? (
                  // Icon Eye Closed / Sembunyikan
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  // Icon Eye Open / Tampilkan
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn primary"
            disabled={loading}
            style={styles.submitBtn}
          >
            {loading ? 'Memproses Masuk...' : 'Masuk ke Sistem'}
          </button>
        </form>

        <div style={styles.footer}>
          <span style={styles.footerText}>
            Akses internal staf & kasir • <strong>Warmindo Bekawan</strong>
          </span>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px 16px',
    backgroundColor: 'var(--bg, #f6f4f1)',
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  card: {
    width: '100%',
    maxWidth: '420px',
    backgroundColor: 'var(--card, #ffffff)',
    border: '1px solid var(--line, #e8e3de)',
    borderRadius: '16px',
    boxShadow: '0 8px 30px rgba(43, 29, 22, 0.08)',
    padding: '36px 32px',
    boxSizing: 'border-box',
  },
  brandHeader: {
    textAlign: 'center',
    marginBottom: '24px',
  },
  logoBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '56px',
    height: '56px',
    backgroundColor: '#fff0e6',
    borderRadius: '50%',
    fontSize: '30px',
    marginBottom: '12px',
  },
  title: {
    fontSize: '22px',
    fontWeight: '700',
    color: 'var(--side, #2b1d16)',
    margin: '0 0 6px 0',
  },
  subtitle: {
    fontSize: '13px',
    color: 'var(--muted, #7a716b)',
    margin: 0,
  },
  alert: {
    margin: '0 0 18px 0',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '13px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    textAlign: 'left',
  },
  label: {
    fontSize: '13px',
    fontWeight: '600',
    color: 'var(--text, #2a2522)',
  },
  input: {
    width: '100%',
    height: '42px',
    padding: '8px 12px',
    border: '1px solid #d6cfc8',
    borderRadius: '8px',
    backgroundColor: '#ffffff',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  passwordWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
  },
  passwordInput: {
    width: '100%',
    height: '42px',
    padding: '8px 44px 8px 12px',
    border: '1px solid #d6cfc8',
    borderRadius: '8px',
    backgroundColor: '#ffffff',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  toggleButton: {
    position: 'absolute',
    right: '8px',
    background: 'none',
    border: 'none',
    padding: '6px',
    cursor: 'pointer',
    color: 'var(--muted, #7a716b)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '6px',
  },
  submitBtn: {
    width: '100%',
    height: '44px',
    fontSize: '15px',
    fontWeight: '600',
    marginTop: '6px',
  },
  footer: {
    marginTop: '24px',
    paddingTop: '18px',
    borderTop: '1px solid var(--line, #e8e3de)',
    textAlign: 'center',
  },
  footerText: {
    fontSize: '12px',
    color: 'var(--muted, #7a716b)',
  },
};

