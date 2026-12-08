import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useSocial } from '../../context/SocialContext';
import { notificationText, timeAgo } from '../../lib/format';
import { profilePath } from '../../lib/people';
import PersonAvatar from './PersonAvatar';
import './People.css';

/* Bell with an unread badge; opens your latest notifications. New ones arrive live. */
export default function NotificationBell({ className = '' }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { requireAccount } = useAppData();
  const { available, notifications, unreadCount, markAllRead } = useSocial();
  const [open, setOpen] = useState(false);
  // Which ones were new when you opened the panel, so they stay highlighted while it's open
  const [fresh, setFresh] = useState(() => new Set());
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!available) return null;

  const toggle = () => {
    if (!user) {
      requireAccount('Sign in to see your notifications.');
      return;
    }
    if (!open) {
      setFresh(new Set(notifications.filter(n => !n.read).map(n => n.id)));
      markAllRead();
    }
    setOpen(v => !v);
  };

  const go = (n) => {
    setOpen(false);
    if (n.type === 'follow' && n.actor) navigate(profilePath(n.actor.id, user?.id));
    else if (n.post?.communityId) navigate(`/community/${n.post.communityId}`);
  };

  const label = unreadCount ? `Notifications, ${unreadCount} new` : 'Notifications';

  return (
    <div className={`notif ${className}`} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="g-icon-btn notif__bell"
        onClick={toggle}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell size={18} />
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              key="badge"
              className="notif__badge"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              aria-hidden="true"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="notif__panel"
            role="dialog"
            aria-label="Notifications"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="notif__head">
              <h2 className="notif__title">Notifications</h2>
            </div>
            {notifications.length === 0 ? (
              <p className="notif__empty text-muted">
                Nothing yet. When someone replies to your posts, likes them or follows you, it shows up here.
              </p>
            ) : (
              <ul className="notif__list">
                {notifications.map(n => (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={`notif__item ${fresh.has(n.id) ? 'notif__item--new' : ''}`}
                      onClick={() => go(n)}
                    >
                      <PersonAvatar person={n.actor ?? { name: '?' }} size={34} />
                      <span className="notif__text">
                        <span>
                          <strong>{n.actor?.name ?? 'Someone'}</strong> {notificationText(n)}
                        </span>
                        {n.post?.title && <span className="notif__post text-muted">“{n.post.title}”</span>}
                        <span className="notif__time text-muted">{timeAgo(n.createdAt)}</span>
                      </span>
                      {fresh.has(n.id) && <span className="notif__dot" aria-label="new" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
