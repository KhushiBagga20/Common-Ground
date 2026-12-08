import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, RotateCcw } from 'lucide-react';

import PageCanvas from '../components/layout/PageCanvas';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import Button from '../components/common/Button';
import Smiley from '../components/common/Smiley';
import ProfileHeader from '../components/profile/ProfileHeader';
import ProfileStats from '../components/profile/ProfileStats';
import ProfileTabs from '../components/profile/ProfileTabs';
import HobbiesCard from '../components/profile/HobbiesCard';
import PostsCard from '../components/profile/PostsCard';
import CommunitiesCard from '../components/profile/CommunitiesCard';
import FollowButton from '../components/people/FollowButton';

import { useAppData } from '../context/AppDataContext';
import { useSocial } from '../context/SocialContext';
import { users } from '../data/users';
import { newProfile } from '../data/profileData';
import { staggerContainer, staggerItem } from '../animations/variants';
import { revealOnScroll } from '../lib/motion';

import './Profile.css';
import './Person.css';

const TABS = [
  { id: 'about', label: 'About' },
  { id: 'posts', label: 'Posts' },
  { id: 'communities', label: 'Communities' },
];
const STAT_KEYS = ['followers', 'following', 'communities', 'hobbies', 'posts'];

const firstName = (name) => name.trim().split(/\s+/)[0] || name;
const newestFirst = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

/* The names on the sample posts aren't accounts: build their profile from what they posted */
function sampleProfile(sample, theirPosts) {
  return {
    ...newProfile(sample.name),
    id: sample.id,
    role: 'Sample member',
    bio: `${firstName(sample.name)} is one of the sample members whose posts fill CommonGround until real people join in.`,
    joined: null,
    interests: [...new Set(theirPosts.flatMap(p => p.interests ?? []))],
    communityIds: [...new Set(theirPosts.map(p => p.communityId).filter(Boolean))],
    followers: 0,
    following: 0,
    sample: true,
  };
}

/* Back to wherever you came from, or Explore if you landed here from a link */
function BackButton() {
  const navigate = useNavigate();
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/explore'));
  return (
    <button type="button" className="person-back" onClick={goBack}>
      <ArrowLeft size={16} /> Back
    </button>
  );
}

/* Full-page message for loading, not found and errors */
function PersonMessage({ mood = 'happy', children }) {
  return (
    <PageCanvas maxWidth="1320px">
      <KineticCheckerboard tint="var(--green)" />
      <div className="profile-loading person-message">
        <Smiley size={44} mood={mood} />
        {children}
      </div>
    </PageCanvas>
  );
}

/* What you have in common: hobbies you're both into, communities you're both in */
function InCommonCard({ name, hobbies, communities }) {
  const nothing = hobbies.length === 0 && communities.length === 0;
  return (
    <div className="profile-card person-common">
      <div className="profile-card__header">
        <h3 className="profile-card__title">You &amp; {firstName(name)}</h3>
      </div>
      <div className="profile-card__body">
        {nothing ? (
          <p className="text-muted person-common__none">
            Nothing in common yet. Their hobbies might be your next one.
          </p>
        ) : (
          <>
            {hobbies.length > 0 && (
              <div className="person-common__group">
                <span className="mono-label text-muted person-common__label">Both into</span>
                <ul className="person-tags">
                  {hobbies.map(h => <li key={h.id} className="person-tag person-tag--shared">{h.emoji} {h.name}</li>)}
                </ul>
              </div>
            )}
            {communities.length > 0 && (
              <div className="person-common__group">
                <span className="mono-label text-muted person-common__label">Both in</span>
                <ul className="person-tags">
                  {communities.map(c => (
                    <li key={c.id}>
                      <Link to={`/community/${c.id}`} className="person-tag person-tag--link">{c.name}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PersonView({ id }) {
  const navigate = useNavigate();
  const { me, posts, interests, joinedCommunities, getHobby, getCommunity } = useAppData();
  const { fetchPerson } = useSocial();
  const [activeTab, setActiveTab] = useState('about');
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState({ status: 'loading', person: null });

  const sample = users.find(u => u.id === id);
  const theirPosts = useMemo(() => posts.filter(p => p.authorId === id).sort(newestFirst), [posts, id]);

  // Real people come from the database; sample authors are built from their posts
  useEffect(() => {
    if (sample) return undefined;
    let cancelled = false;
    fetchPerson(id).then(
      person => { if (!cancelled) setLoaded({ status: person ? 'ready' : 'missing', person }); },
      () => { if (!cancelled) setLoaded({ status: 'error', person: null }); },
    );
    return () => { cancelled = true; };
  }, [id, sample, fetchPerson, attempt]);

  const sampled = useMemo(() => (sample ? sampleProfile(sample, theirPosts) : null), [sample, theirPosts]);
  const person = sampled ?? loaded.person;

  const hobbies = useMemo(() => (person?.interests ?? []).map(getHobby).filter(Boolean), [person?.interests, getHobby]);
  const communities = useMemo(
    () => (person?.communityIds ?? []).map(getCommunity).filter(Boolean),
    [person?.communityIds, getCommunity],
  );

  if (!sample && loaded.status === 'loading') {
    return <PersonMessage><p className="text-muted">Loading their profile…</p></PersonMessage>;
  }
  if (!sample && loaded.status === 'error') {
    return (
      <PersonMessage mood="neutral">
        <p className="text-muted">Couldn't load this profile. Check your connection and try again.</p>
        <Button size="sm" icon={<RotateCcw size={14} />} onClick={() => { setLoaded({ status: 'loading', person: null }); setAttempt(a => a + 1); }}>
          Try again
        </Button>
      </PersonMessage>
    );
  }
  if (!person) {
    return (
      <PersonMessage mood="surprised">
        <h1 className="person-message__title">We couldn't find that person</h1>
        <p className="text-muted">The link may be wrong, or they may have deleted their account.</p>
        <Button size="sm" onClick={() => navigate('/explore')}>Find people on Explore</Button>
      </PersonMessage>
    );
  }

  const first = firstName(person.name);
  const sharedIds = new Set(hobbies.filter(h => interests.includes(h.id)).map(h => h.id));
  const sharedHobbies = hobbies.filter(h => sharedIds.has(h.id));
  const sharedCommunities = communities.filter(c => joinedCommunities.some(j => j.id === c.id));
  const stats = {
    followers: person.followers,
    following: person.following,
    communities: communities.length,
    hobbies: hobbies.length,
    posts: theirPosts.length,
  };

  const followChanged = (on) => setLoaded(l => ({
    ...l,
    person: { ...l.person, followers: Math.max(0, l.person.followers + (on ? 1 : -1)) },
  }));

  const noPosts = <p className="profile-empty text-muted">{first} hasn't posted yet.</p>;

  const renderTab = () => {
    switch (activeTab) {
      case 'posts':
        return (
          <motion.div key="posts-tab" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <PostsCard title="Posts" posts={theirPosts} empty={noPosts} />
          </motion.div>
        );
      case 'communities':
        return (
          <CommunitiesCard
            key="communities-tab"
            title={`${first}'s communities`}
            communities={communities}
            empty={<p className="profile-empty text-muted">{first} hasn't joined a community yet.</p>}
          />
        );
      default:
        return (
          <motion.div key="about-tab" variants={staggerContainer} initial="initial" animate="animate" exit="exit" className="profile-tab-pane">
            <motion.div variants={staggerItem} style={{ marginBottom: 'var(--space-lg)' }}>
              <HobbiesCard
                hobbies={hobbies}
                title={`${first}'s hobbies`}
                showFind={false}
                sharedIds={sharedIds}
                empty={`${first} hasn't picked any hobbies yet.`}
              />
            </motion.div>
            <motion.div {...revealOnScroll}>
              <PostsCard title="Recent posts" posts={theirPosts} limit={3} empty={noPosts} />
            </motion.div>
          </motion.div>
        );
    }
  };

  return (
    <PageCanvas maxWidth="1320px">
      <KineticCheckerboard tint="var(--green)" />

      <motion.div className="profile-container" variants={staggerContainer} initial="initial" animate="animate">
        <div className="profile-grid">
          <main className="profile-grid__main">
            <motion.div variants={staggerItem}>
              <BackButton />
            </motion.div>

            <motion.section variants={staggerItem}>
              <ProfileHeader
                data={person}
                readOnly
                actions={person.sample || person.id === me ? null : (
                  <FollowButton person={person} size="lg" onChange={followChanged} />
                )}
              />
            </motion.section>

            <motion.section variants={staggerItem}>
              <ProfileStats stats={stats} keys={STAT_KEYS} />
            </motion.section>

            <motion.section variants={staggerItem}>
              <ProfileTabs tabs={TABS} activeTab={activeTab} onTabChange={setActiveTab} />
            </motion.section>

            <div className="profile-tab-content">
              <AnimatePresence mode="wait">{renderTab()}</AnimatePresence>
            </div>
          </main>

          <aside className="profile-grid__right">
            <motion.div variants={staggerItem}>
              <InCommonCard name={person.name} hobbies={sharedHobbies} communities={sharedCommunities} />
            </motion.div>
          </aside>
        </div>
      </motion.div>
    </PageCanvas>
  );
}

/* Someone else's profile at /people/:id. Yours lives at /profile. */
export default function Person() {
  const { id } = useParams();
  const { me } = useAppData();
  if (me && id === me) return <Navigate to="/profile" replace />;
  // Keyed so going from one person to another starts fresh
  return <PersonView key={id} id={id} />;
}
