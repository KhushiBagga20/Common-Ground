import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authMessage } from '../../lib/authErrors';
import Smiley from '../common/Smiley';

/**
 * Email + password log-in, with an emailed sign-in link for when you've forgotten it.
 * Used by the log-in dialog and the /login page.
 */
export default function LoginForm({ reason = '', onLeave, autoFocus = false, titleId = 'login-title', asPage = false }) {
  // The page's main heading on /login, a dialog title elsewhere
  const Heading = asPage ? 'h1' : 'h2';
  const { logIn, sendMagicLink, resendConfirmation } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | busy | link-sent | confirm-sent
  const [error, setError] = useState(null);

  const run = async (task, doneStatus = 'idle') => {
    setStatus('busy');
    setError(null);
    try {
      await task();
      setStatus(doneStatus);
    } catch (err) {
      setError(err);
      setStatus('idle');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    run(() => logIn(email.trim(), password));
  };

  const emailLink = () => {
    if (!email.trim()) {
      setError({ message: 'Type your email above first, then we’ll send the link there.' });
      return;
    }
    run(() => sendMagicLink(email.trim()), 'link-sent');
  };

  if (status === 'link-sent' || status === 'confirm-sent') {
    return (
      <div className="signin-card__sent">
        <Smiley size={52} mood="happy" />
        <Heading id={titleId} className="signin-card__title">Check your inbox ✨</Heading>
        <p className="signin-card__text">
          {status === 'link-sent'
            ? <>We sent a sign-in link to <strong>{email}</strong>. Open it on any device and you’re in.</>
            : <>We sent a new confirmation link to <strong>{email}</strong>. Open it and you’re in.</>}
        </p>
        <button type="button" className="signin-card__link" onClick={() => setStatus('idle')}>
          ← Back to log in
        </button>
      </div>
    );
  }

  const busy = status === 'busy';
  const unconfirmed = error?.code === 'email_not_confirmed' || /not confirmed/i.test(error?.message ?? '');

  return (
    <form onSubmit={handleSubmit}>
      <span className="signin-card__eyebrow mono-label">
        <span className="signin-card__led" aria-hidden="true" />
        Welcome back
      </span>
      <Heading id={titleId} className="signin-card__title">Log in to CommonGround</Heading>
      <p className="signin-card__text">
        {reason || 'Pick up where you left off: your communities, events and people.'}
      </p>

      <label className="signin-card__field">
        <Mail size={16} aria-hidden="true" />
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="you@college.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Email address"
          autoFocus={autoFocus}
        />
      </label>

      <label className="signin-card__field signin-card__field--stacked">
        <Lock size={16} aria-hidden="true" />
        <input
          type={showPassword ? 'text' : 'password'}
          required
          autoComplete="current-password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-label="Password"
        />
        <button
          type="button"
          className="signin-card__peek"
          onClick={() => setShowPassword(v => !v)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-pressed={showPassword}
        >
          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </label>

      {error && (
        <p className="signin-card__error" role="alert">
          {authMessage(error)}
          {unconfirmed && (
            <>
              {' '}
              <button
                type="button"
                className="signin-card__link"
                onClick={() => run(() => resendConfirmation(email.trim()), 'confirm-sent')}
              >
                Resend the confirmation email
              </button>
            </>
          )}
        </p>
      )}

      <button type="submit" className="signin-card__submit" disabled={busy}>
        {busy ? 'One sec…' : 'Log in →'}
      </button>

      <p className="signin-card__alt">
        Forgot your password, or never set one?{' '}
        <button type="button" className="signin-card__link" onClick={emailLink} disabled={busy}>
          Email me a sign-in link
        </button>
      </p>

      <p className="signin-card__switch">
        New here?{' '}
        <Link to="/signup" className="signin-card__link" onClick={onLeave}>
          Create an account
        </Link>
      </p>
    </form>
  );
}
