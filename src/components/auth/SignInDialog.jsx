import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import LoginForm from './LoginForm';
import './SignInDialog.css';

/* Log-in dialog: opens when something needs an account (liking, joining, posting…) */
export default function SignInDialog() {
  const { signInPrompt, closeSignIn } = useAuth();

  useEffect(() => {
    if (!signInPrompt.open) return;
    const onKeyDown = (e) => { if (e.key === 'Escape') closeSignIn(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [signInPrompt.open, closeSignIn]);

  return (
    <AnimatePresence>
      {signInPrompt.open && (
        <motion.div
          className="signin-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) closeSignIn(); }}
        >
          <motion.div
            className="signin-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="signin-title"
            initial={{ y: 30, rotate: -2, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
            exit={{ y: 20, opacity: 0, transition: { duration: 0.15 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          >
            <button type="button" className="signin-card__close" onClick={closeSignIn} aria-label="Close">
              <X size={16} strokeWidth={2.5} />
            </button>
            <LoginForm reason={signInPrompt.reason} onLeave={closeSignIn} autoFocus titleId="signin-title" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
