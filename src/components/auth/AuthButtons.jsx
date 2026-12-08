import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './SignInDialog.css';

/* "Log in" and "Join" for people who aren't signed in. Renders nothing otherwise. */
export default function AuthButtons({ className = '' }) {
  const { configured, user, loading } = useAuth();
  if (!configured || loading || user) return null;
  return (
    <div className={`auth-buttons ${className}`}>
      <Link to="/login" className="auth-buttons__login">Log in</Link>
      <Link to="/signup" className="auth-buttons__join">Join free</Link>
    </div>
  );
}
