import { Link } from 'react-router-dom';
import { useAppData } from '../../context/AppDataContext';
import { profilePath } from '../../lib/people';
import PersonAvatar from './PersonAvatar';
import FollowButton from './FollowButton';
import './People.css';

/* One person in a list: picture, name, what you have in common, Follow. Opens their profile. */
export default function PersonRow({ person, showFollow = true }) {
  const { me, interests, getHobby } = useAppData();
  const isMe = Boolean(me) && me === person.id;
  const shared = person.interests.filter(id => interests.includes(id)).map(getHobby).filter(Boolean);

  let detail = person.role || person.bio;
  if (shared.length) detail = `Also into ${shared.slice(0, 2).map(h => h.name.toLowerCase()).join(' & ')}`;

  return (
    <li className="person-row">
      <Link to={profilePath(person.id, me)} className="person-row__open">
        <PersonAvatar person={person} size={38} />
        <span className="person-row__text">
          <span className="person-row__name">{isMe ? 'You' : person.name}</span>
          {detail && <span className="person-row__detail text-muted">{detail}</span>}
        </span>
      </Link>
      {showFollow && !isMe && <FollowButton person={person} />}
    </li>
  );
}
