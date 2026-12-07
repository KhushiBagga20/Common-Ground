/* Small display helpers shared across pages */

/** "just now", "5h ago", "3d ago", "2w ago" */
export function timeAgo(isoString) {
  if (!isoString) return '';
  const diff = Date.now() - new Date(isoString).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return `${Math.floor(d / 7)}w ago`;
}

/** First letter of a name, for avatar circles */
export function initial(name) {
  return (name || '?').trim().charAt(0).toUpperCase() || '?';
}

const AVATAR_COLORS = ['#FFD43B', '#FF8FAB', '#B8F0D0', '#D9BBFF', '#FFCCAA', '#A8D8FF'];

/** A stable pastel for a person, picked from their id or name */
export function avatarColor(seed = '') {
  let n = 0;
  for (const ch of String(seed)) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[n % AVATAR_COLORS.length];
}

/** "Good morning" / "Good afternoon" / "Good evening" for the local time */
export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

const NOTIFICATION_TEXT = {
  reply: 'replied to your post',
  like: 'liked your post',
  follow: 'started following you',
};

/** "replied to your post" etc. for a notification */
export function notificationText(n) {
  return NOTIFICATION_TEXT[n.type] ?? 'did something';
}
