import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import KineticCheckerboard from '../common/KineticCheckerboard';
import './SignInDialog.css';
import './AuthShell.css';

/* The page around the card, shared with /login */
export default function AuthShell({ children, wide = false }) {
  return (
    <motion.main
      className="auth-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <KineticCheckerboard tint="var(--pink)" />
      <header className="auth-page__top">
        <Link to="/" className="auth-page__brand font-rounded">CommonGround</Link>
        <Link to="/ground" className="auth-page__skip">Look around first →</Link>
      </header>
      <motion.div
        className={`signin-card auth-page__card ${wide ? 'auth-page__card--wide' : ''}`}
        initial={{ y: 24, rotate: -1.5, opacity: 0 }}
        animate={{ y: 0, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      >
        {children}
      </motion.div>
    </motion.main>
  );
}
