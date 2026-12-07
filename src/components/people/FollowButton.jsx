import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocial } from '../../context/SocialContext';

/* Follow / Following toggle. Hidden on your own card. onChange(on) after a successful save. */
export default function FollowButton({ person, size = 'sm', onChange }) {
  const { user } = useAuth();
  const { isFollowing, toggleFollow } = useSocial();
  const [busy, setBusy] = useState(false);
  if (user?.id === person.id) return null;
  const on = isFollowing(person.id);

  const click = async (e) => {
    e.stopPropagation();
    setBusy(true);
    const result = await toggleFollow(person);
    setBusy(false);
    if (result !== null) onChange?.(result);
  };

  return (
    <motion.button
      type="button"
      className={`follow-btn follow-btn--${size} ${on ? 'follow-btn--on' : ''}`}
      onClick={click}
      disabled={busy}
      whileTap={{ scale: 0.92 }}
      aria-pressed={on}
      aria-label={on ? `Unfollow ${person.name}` : `Follow ${person.name}`}
    >
      {on ? <Check size={14} /> : <UserPlus size={14} />}
      <span>{on ? 'Following' : 'Follow'}</span>
    </motion.button>
  );
}
