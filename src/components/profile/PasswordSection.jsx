import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authMessage } from '../../lib/authErrors';
import { MIN_PASSWORD } from '../../data/signup';
import Button from '../common/Button';
import '../auth/SignInDialog.css';
import '../auth/Form.css';

/* Settings → Password. Also how people who joined with an email link set one. */
export default function PasswordSection() {
  const { updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | saving | saved
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters.`);
      return;
    }
    setStatus('saving');
    setError('');
    try {
      await updatePassword(password);
      setPassword('');
      setStatus('saved');
    } catch (err) {
      setError(authMessage(err));
      setStatus('idle');
    }
  };

  return (
    <form className="password-section" onSubmit={handleSubmit} noValidate>
      <div className="su-field">
        <label className="su-field__label" htmlFor="new-password">New password</label>
        <div className="su-password">
          <input
            id="new-password"
            className="su-input"
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setStatus('idle'); setError(''); }}
            aria-invalid={error ? true : undefined}
            aria-describedby="new-password-msg"
          />
          <button type="button" className="signin-card__peek" onClick={() => setShow(v => !v)}
            aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {error ? <p className="su-field__error" id="new-password-msg" role="alert">{error}</p>
          : status === 'saved' ? <p className="su-field__hint password-section__saved" id="new-password-msg" role="status">Saved. Use it next time you log in.</p>
            : <p className="su-field__hint" id="new-password-msg">At least {MIN_PASSWORD} characters. Joined with an email link? Set one here.</p>}
      </div>
      <Button size="sm" type="submit" disabled={status === 'saving' || !password}>
        {status === 'saving' ? 'Saving…' : 'Save password'}
      </Button>
    </form>
  );
}
