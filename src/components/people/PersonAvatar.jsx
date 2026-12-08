import { avatarColor, initial } from '../../lib/format';

/* Someone's picture, or their initial on a colour picked from their id */
export default function PersonAvatar({ person, size = 36, className = '' }) {
  return (
    <span
      className={`person-avatar ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4), background: avatarColor(person.id ?? person.name) }}
      aria-hidden="true"
    >
      {person.avatarUrl ? <img src={person.avatarUrl} alt="" loading="lazy" /> : initial(person.name)}
    </span>
  );
}
