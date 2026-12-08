import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useSocial } from '../../context/SocialContext';
import PersonRow from '../people/PersonRow';
import PeopleLikeYou from '../people/PeopleLikeYou';

const PREVIEW = 4;

/* The people you follow, with suggestions when you don't follow anyone yet */
export default function ConnectionsCard() {
  const { following, followerCount, fetchFollowing } = useSocial();
  const [people, setPeople] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const followingCount = following.size;

  // Reload whenever you follow or unfollow someone
  useEffect(() => {
    let cancelled = false;
    fetchFollowing().then(list => { if (!cancelled) setPeople(list); });
    return () => { cancelled = true; };
  }, [fetchFollowing, followingCount]);

  const shown = showAll ? people : people?.slice(0, PREVIEW);

  return (
    <div className="profile-card profile-card--sidebar profile-card--connections">
      <div className="profile-card__header">
        <h3 className="profile-card__title">Your people</h3>
        <span className="font-accent text-muted">{followerCount} follower{followerCount === 1 ? '' : 's'}</span>
      </div>

      <div className="profile-card__body">
        {people === null ? (
          <p className="text-muted">Loading…</p>
        ) : people.length === 0 ? (
          <>
            <p className="text-muted" style={{ marginBottom: 10 }}>
              You're not following anyone yet. Here are some people who share your hobbies:
            </p>
            <PeopleLikeYou limit={3} />
          </>
        ) : (
          <>
            <ul className="people-list">
              {shown.map(p => <PersonRow key={p.id} person={p} />)}
            </ul>
            {people.length > PREVIEW && (
              <button
                type="button"
                className="profile-card__view-all-btn text-muted"
                onClick={() => setShowAll(v => !v)}
                aria-expanded={showAll}
              >
                <span>{showAll ? 'Show fewer' : `View all ${people.length}`}</span>
                <ArrowRight size={14} style={{ transform: showAll ? 'rotate(-90deg)' : 'none' }} />
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
