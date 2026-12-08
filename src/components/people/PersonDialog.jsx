import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { MapPin, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useSocial } from '../../context/SocialContext';
import { closePerson, useOpenPerson } from '../../lib/people';
import { avatarColor } from '../../lib/format';
import PersonAvatar from './PersonAvatar';
import FollowButton from './FollowButton';
import './People.css';

function Card({ person: initialPerson }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { interests, getHobby } = useAppData();
  const { fetchPerson } = useSocial();
  const [person, setPerson] = useState(initialPerson);
  const closeRef = useRef(null);
  const isMe = user?.id === person.id;

  // Fill in the rest (bio, counts) from the database
  useEffect(() => {
    let cancelled = false;
    fetchPerson(initialPerson.id).then(full => { if (!cancelled && full) setPerson(full); });
    return () => { cancelled = true; };
  }, [initialPerson.id, fetchPerson]);

  // Focus the close button on open, put focus back where it was on close, Esc closes
  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') closePerson(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, []);

  const hobbies = (person.interests ?? []).map(getHobby).filter(Boolean);
  const sharedCount = hobbies.filter(h => interests.includes(h.id)).length;
  const onFollowChange = (on) => setPerson(p => (p.followers == null ? p : { ...p, followers: p.followers + (on ? 1 : -1) }));

  return (
    <motion.div
      className="person-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="person-dialog-name"
      initial={{ opacity: 0, y: 28, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      onClick={e => e.stopPropagation()}
    >
      <div className="person-dialog__band" style={{ background: avatarColor(person.id) }} />
      <button ref={closeRef} type="button" className="person-dialog__close" onClick={closePerson} aria-label="Close">
        <X size={16} />
      </button>

      <div className="person-dialog__top">
        <PersonAvatar person={person} size={76} className="person-dialog__avatar" />
        <div className="person-dialog__who">
          <h2 id="person-dialog-name" className="person-dialog__name">{person.name}{isMe && ' (you)'}</h2>
          {person.role && <p className="person-dialog__role">{person.role}</p>}
          {person.location && (
            <p className="person-dialog__loc text-muted"><MapPin size={12} /> {person.location}</p>
          )}
        </div>
      </div>

      {person.bio && <p className="person-dialog__bio">{person.bio}</p>}

      <dl className="person-dialog__stats">
        <div><dt>Followers</dt><dd>{person.followers ?? '–'}</dd></div>
        <div><dt>Following</dt><dd>{person.following ?? '–'}</dd></div>
        {!isMe && <div><dt>Hobbies in common</dt><dd>{sharedCount}</dd></div>}
      </dl>

      {hobbies.length > 0 && (
        <section className="person-dialog__section">
          <h3 className="person-dialog__section-title">Into</h3>
          <ul className="person-dialog__tags">
            {hobbies.map(h => (
              <li key={h.id} className={`person-dialog__tag ${interests.includes(h.id) ? 'person-dialog__tag--shared' : ''}`}>
                {h.emoji} {h.name}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="person-dialog__actions">
        {isMe ? (
          <button type="button" className="follow-btn follow-btn--lg" onClick={() => { closePerson(); navigate('/profile'); }}>
            Edit your profile
          </button>
        ) : (
          <FollowButton person={person} size="lg" onChange={onFollowChange} />
        )}
      </div>
    </motion.div>
  );
}

/* Someone's card, opened with openPerson() from any list of people */
export default function PersonDialog() {
  const person = useOpenPerson();
  return (
    <AnimatePresence>
      {person && (
        <motion.div
          key="person-overlay"
          className="person-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closePerson}
        >
          <Card key={person.id} person={person} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
