import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authMessage } from '../../lib/authErrors';
import { toast } from '../../lib/toast';
import Button from '../common/Button';
import '../auth/Form.css';

const CONFIRM_WORD = 'DELETE';

/* Settings → Delete account. Two steps, the second asks you to type DELETE. */
export default function DeleteAccount() {
  const navigate = useNavigate();
  const { user, deleteAccount } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = typed.trim().toUpperCase() === CONFIRM_WORD;

  const cancel = () => {
    setConfirming(false);
    setTyped('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteAccount();
      toast({ title: 'Your account is deleted', body: 'Your profile, posts and pictures are gone. Thanks for being part of CommonGround.' });
      navigate('/', { replace: true });
    } catch (err) {
      setError(authMessage(err));
      setBusy(false);
    }
  };

  if (!confirming) {
    return (
      <div className="delete-account">
        <p className="delete-account__text">
          Permanently deletes your account, profile, posts, replies, likes, follows and pictures. This can't be undone.
        </p>
        <Button size="sm" variant="secondary" className="delete-account__btn" icon={<Trash2 size={15} />} onClick={() => setConfirming(true)}>
          Delete account
        </Button>
      </div>
    );
  }

  return (
    <form className="delete-account" onSubmit={handleSubmit} noValidate>
      <div className="su-field delete-account__field">
        <label className="su-field__label" htmlFor="delete-confirm">
          Type {CONFIRM_WORD} to delete {user?.email ?? 'your account'} for good
        </label>
        <input
          id="delete-confirm"
          className="su-input"
          value={typed}
          onChange={(e) => { setTyped(e.target.value); setError(''); }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby="delete-confirm-msg"
        />
        {error
          ? <p className="su-field__error" id="delete-confirm-msg" role="alert">{error}</p>
          : <p className="su-field__hint" id="delete-confirm-msg">There's no way to get it back afterwards.</p>}
      </div>
      <div className="delete-account__actions">
        <Button size="sm" variant="secondary" onClick={cancel} disabled={busy}>Keep my account</Button>
        <Button size="sm" type="submit" className="delete-account__btn delete-account__btn--go" icon={<Trash2 size={15} />} disabled={!ready || busy}>
          {busy ? 'Deleting…' : 'Delete forever'}
        </Button>
      </div>
    </form>
  );
}
