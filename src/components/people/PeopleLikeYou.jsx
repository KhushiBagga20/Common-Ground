import { useEffect, useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { useSocial } from '../../context/SocialContext';
import PersonRow from './PersonRow';

/* People who share your hobbies (then the newest members), with Follow buttons */
export default function PeopleLikeYou({ limit = 5, emptyText = 'No one else here yet. Invite a friend!' }) {
  const { interests } = useAppData();
  const { available, fetchPeople } = useSocial();
  const [people, setPeople] = useState(null);
  const interestKey = interests.join(',');

  useEffect(() => {
    if (!available) return;
    let cancelled = false;
    fetchPeople(interestKey ? interestKey.split(',') : [], limit).then(list => { if (!cancelled) setPeople(list); });
    return () => { cancelled = true; };
  }, [available, fetchPeople, interestKey, limit]);

  if (!available) return null;
  if (people === null) return <p className="text-muted" style={{ fontSize: 'var(--text-sm)' }}>Finding your people…</p>;
  if (people.length === 0) return <p className="text-muted" style={{ fontSize: 'var(--text-sm)' }}>{emptyText}</p>;
  return (
    <ul className="people-list">
      {people.map(p => <PersonRow key={p.id} person={p} />)}
    </ul>
  );
}
