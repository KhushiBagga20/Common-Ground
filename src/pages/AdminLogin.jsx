import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import Smiley from '../components/common/Smiley';
import '../components/auth/SignInDialog.css';
import '../components/auth/AuthShell.css';

const ADMIN_REVIEWER_KEY = 'cg-admin-reviewer-email';

/* /admin/login — Admin review portal entry (no public admin signup page) */
export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => sessionStorage.getItem(ADMIN_REVIEWER_KEY) || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter your admin email to continue.');
      return;
    }
    setError('');
    try {
      sessionStorage.setItem(ADMIN_REVIEWER_KEY, email.trim());
    } catch {
      // ignore storage errors
    }
    navigate('/admin/events');
  };

  return (
    <motion.main
      className="auth-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <KineticCheckerboard tint="var(--purple)" />

      <header className="auth-page__top">
        <Link to="/" className="auth-page__brand font-rounded">CommonGround</Link>
        <Link to="/events" className="auth-page__skip">← Back to Events</Link>
      </header>

      <motion.div
        className="signin-card auth-page__card"
        initial={{ y: 24, rotate: -1.5, opacity: 0 }}
        animate={{ y: 0, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      >
        <form onSubmit={handleSubmit} noValidate>
          <span className="signin-card__eyebrow mono-label">
            <span className="signin-card__led" style={{ background: 'var(--blue)' }} aria-hidden="true" />
            Admin Portal · Event Review
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
            <Smiley size={34} mood="happy" />
            <h1 className="signin-card__title" style={{ margin: 0 }}>Admin Log In</h1>
          </div>

          <p className="signin-card__text" style={{ marginTop: 10 }}>
            Review submitted community events, publish approved listings, and provide feedback on rejections.
          </p>

          <label className="signin-card__field">
            <Mail size={16} aria-hidden="true" />
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="admin@commonground.edu"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(''); }}
              aria-label="Admin email address"
              autoFocus
            />
          </label>

          <label className="signin-card__field signin-card__field--stacked">
            <Lock size={16} aria-hidden="true" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-label="Admin password"
            />
            <button
              type="button"
              className="signin-card__peek"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </label>

          {error && (
            <p className="signin-card__error" role="alert">{error}</p>
          )}

          <button type="submit" className="signin-card__submit">
            Open Event Moderation →
          </button>

          <div
            style={{
              marginTop: 16,
              padding: '10px 12px',
              borderRadius: 12,
              border: '1.5px dashed var(--border)',
              background: 'var(--bg)',
              fontSize: 'var(--text-xs)',
              color: 'var(--muted)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
            }}
          >
            <ShieldCheck size={16} style={{ flexShrink: 0, color: 'var(--blue)', marginTop: 1 }} />
            <span>
              Prototype mode: role-based admin verification will connect to Supabase Auth &amp; RLS in the backend integration step.
            </span>
          </div>
        </form>
      </motion.div>
    </motion.main>
  );
}
