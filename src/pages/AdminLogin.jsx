import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, LogOut, Mail, ShieldCheck,
} from 'lucide-react';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import Smiley from '../components/common/Smiley';
import { useAuth } from '../context/AuthContext';
import { authMessage } from '../lib/authErrors';
import { toast } from '../lib/toast';
import { checkIsAdmin } from '../services/eventService';
import '../components/auth/SignInDialog.css';
import '../components/auth/AuthShell.css';
import './AdminLogin.css';

/* /admin/login — Supabase-authenticated admin portal entry */
export default function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const { configured, user, loading: authLoading, logIn, signOut } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [nonAdminEmail, setNonAdminEmail] = useState('');
  const [error, setError] = useState(() => location.state?.message || '');

  // If a session already exists, verify on the backend whether it belongs to an admin
  useEffect(() => {
    if (!configured || authLoading || !user || submitting) {
      if (!user) setNonAdminEmail('');
      return;
    }

    let cancelled = false;
    setCheckingExisting(true);

    checkIsAdmin()
      .then((isAdmin) => {
        if (cancelled) return;
        if (isAdmin) {
          navigate('/admin/events', { replace: true });
          return;
        }
        setNonAdminEmail(user.email || 'your current account');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || 'Could not verify admin permissions with Supabase.');
      })
      .finally(() => {
        if (!cancelled) setCheckingExisting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [configured, authLoading, user, submitting, navigate]);

  const handleSignOutCurrent = async () => {
    setSigningOut(true);
    setError('');
    try {
      await signOut();
      setNonAdminEmail('');
      toast({ title: 'Signed out', body: 'Enter your admin credentials below.', tone: 'ink' });
    } catch (err) {
      setError(authMessage(err));
    } finally {
      setSigningOut(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || authLoading) return;

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Enter your admin email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    if (!configured) {
      setError('Supabase is not configured. Admin login requires a live Supabase project.');
      return;
    }

    setSubmitting(true);
    setError('');
    setNonAdminEmail('');

    try {
      await logIn(cleanEmail, password);
      const isAdmin = await checkIsAdmin();

      if (!isAdmin) {
        await signOut().catch(() => {});
        setError('Access denied. This account does not have admin privileges.');
        return;
      }

      toast({ title: 'Admin session verified', body: 'Welcome to the Event Review queue.', tone: 'blue' });
      navigate('/admin/events', { replace: true });
    } catch (err) {
      if (err?.code === 'ADMIN_SCHEMA_MISSING') {
        await signOut().catch(() => {});
        setError(err.message);
      } else {
        setError(authMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const busy = authLoading || checkingExisting || submitting;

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
        className="al-card auth-page__card"
        initial={{ y: 24, rotate: -1.2, opacity: 0 }}
        animate={{ y: 0, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      >
        {!configured ? (
          <div className="al-checking">
            <Smiley size={50} mood="neutral" />
            <span className="al-badge al-badge--pink">Configuration Required</span>
            <h1 className="al-title">Admin Auth Offline</h1>
            <p className="al-sub" style={{ marginBottom: 0 }}>
              Supabase environment variables (<code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>) are
              required for admin authentication and row-level security.
            </p>
            <Link to="/events" className="al-submit" style={{ textDecoration: 'none' }}>
              Return to Events →
            </Link>
          </div>
        ) : authLoading || (checkingExisting && !nonAdminEmail && !error) ? (
          <div className="al-checking" aria-live="polite">
            <Loader2 size={32} className="al-spin" style={{ color: 'var(--blue)' }} />
            <span className="mono-label">Verifying admin session…</span>
            <p className="al-sub" style={{ marginBottom: 0 }}>
              Checking your Supabase credentials and backend permissions.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div className="al-top-badges">
              <span className="al-badge al-badge--blue">
                <ShieldCheck size={12} aria-hidden="true" />
                Admin Portal
              </span>
              <span className="al-badge al-badge--yellow">Event Moderation</span>
            </div>

            <div className="al-header">
              <Smiley size={38} mood="happy" />
              <h1 className="al-title">Admin Log In</h1>
            </div>

            <p className="al-sub">
              Sign in with an authorized CommonGround admin account to review pending event submissions.
            </p>

            {nonAdminEmail && (
              <div className="al-notice" role="status">
                <div className="al-notice__head">
                  <AlertCircle size={15} />
                  <span>Signed in as {nonAdminEmail} (Member account)</span>
                </div>
                <p>
                  This account is not marked as an admin. Sign in with an admin account below, or sign out first.
                </p>
                <button
                  type="button"
                  className="al-notice__btn"
                  onClick={handleSignOutCurrent}
                  disabled={signingOut}
                >
                  <LogOut size={13} />
                  {signingOut ? 'Signing out…' : 'Sign out current account'}
                </button>
              </div>
            )}

            <div className="al-field-group">
              <label htmlFor="admin-login-email" className="al-field-label mono-label">
                Admin Email
              </label>
              <label className="signin-card__field">
                <Mail size={16} aria-hidden="true" />
                <input
                  id="admin-login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="admin@commonground.edu"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  disabled={busy}
                  autoFocus
                />
              </label>
            </div>

            <div className="al-field-group">
              <label htmlFor="admin-login-password" className="al-field-label mono-label">
                Password
              </label>
              <label className="signin-card__field">
                <Lock size={16} aria-hidden="true" />
                <input
                  id="admin-login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  disabled={busy}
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
            </div>

            {error && (
              <div className="al-error-box" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="al-submit" disabled={busy}>
              {submitting ? (
                <>
                  <Loader2 size={16} className="al-spin" />
                  Signing in &amp; verifying…
                </>
              ) : (
                <>
                  Sign In to Moderation
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            <div className="al-footer-note">
              <ShieldCheck size={16} style={{ flexShrink: 0, color: 'var(--blue)', marginTop: 1 }} />
              <span>
                Admin access is verified server-side via Supabase Auth and Row Level Security. There is no public admin sign-up.
              </span>
            </div>
          </form>
        )}
      </motion.div>
    </motion.main>
  );
}
