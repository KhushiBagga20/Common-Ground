import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/auth/AuthShell';
import LoginForm from '../components/auth/LoginForm';
import Smiley from '../components/common/Smiley';

/* /login — the same form as the log-in dialog, as a page you can link to */
export default function LogIn() {
  const { configured, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const back = location.state?.from ?? '/ground';

  // Logged in (here, or by opening an email link): carry on
  useEffect(() => {
    if (user) navigate(back, { replace: true });
  }, [user, back, navigate]);

  if (!configured) {
    return (
      <AuthShell>
        <Smiley size={52} mood="happy" />
        <h1 className="signin-card__title">Accounts are switched off here</h1>
        <p className="signin-card__text">
          This copy of CommonGround is running in demo mode, so everything is saved in this browser only.
        </p>
        <Link to="/ground" className="signin-card__submit su-link-button">Explore as a guest →</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      {loading || user ? <p className="signin-card__text">Loading…</p> : <LoginForm autoFocus asPage />}
    </AuthShell>
  );
}
