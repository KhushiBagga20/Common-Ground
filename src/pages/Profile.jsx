import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bookmark, Calendar, Lock, LogIn, LogOut, PenLine, Plus, UserPlus } from 'lucide-react';
import Lenis from 'lenis';

// Layout & Common Components
import PageCanvas from '../components/layout/PageCanvas';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import Button from '../components/common/Button';
import Smiley from '../components/common/Smiley';
import PostCard from '../components/feed/PostCard';

// Profile Sub-components
import ProfileHeader from '../components/profile/ProfileHeader';
import ProfileStats from '../components/profile/ProfileStats';
import ProfileTabs from '../components/profile/ProfileTabs';
import HobbiesCard from '../components/profile/HobbiesCard';
import ShareVibeCard from '../components/profile/ShareVibeCard';
import ConnectionsCard from '../components/profile/ConnectionsCard';
import { useSocial } from '../context/SocialContext';
import ProfileCompletionCard from '../components/profile/ProfileCompletionCard';
import MemberDetails from '../components/profile/MemberDetails';
import PasswordSection from '../components/profile/PasswordSection';

// Data
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../hooks/useProfile';
import { getMyEvents, useAllEvents } from '../services/eventService';

// Animation Variants
import { staggerContainer, staggerItem } from '../animations/variants';
import { revealOnScroll } from '../lib/motion';

// Stylesheet
import './Profile.css';

/* A list of posts, newest first, or what to show when there are none */
function PostsCard({ title, posts, limit, empty }) {
  const shown = limit ? posts.slice(0, limit) : posts;
  return (
    <div className="profile-card">
      <div className="profile-card__header">
        <h3 className="profile-card__title">{title}</h3>
        {posts.length > 0 && <span className="font-accent text-muted">{posts.length} post{posts.length === 1 ? '' : 's'}</span>}
      </div>
      <div className="profile-card__body">
        {posts.length === 0 ? (
          empty
        ) : (
          <div className="profile-posts">
            {shown.map((post, i) => <PostCard key={post.id} post={post} showCommunity index={i} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Profile() {
  const navigate = useNavigate();
  const { profile, updateProfile, uploadImage, loading } = useProfile();
  const { interests, getHobby, joinedCommunities, goingEvents, interestedEvents, myPosts, savedPosts, me } = useAppData();
  const { configured, user, openSignIn, signOut } = useAuth();
  const { available: socialOn, following } = useSocial();
  const allStoreEvents = useAllEvents();
  const myHostedEvents = useMemo(() => getMyEvents(me, allStoreEvents), [allStoreEvents, me]);
  const [activeTab, setActiveTab] = useState('about');

  // Smooth scroll activation on desktop views
  useEffect(() => {
    let lenis;
    let frameId;
    if (window.innerWidth > 768) {
      lenis = new Lenis({
        duration: 1.1,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        gestureOrientation: 'vertical',
        smoothWheel: true,
      });

      const raf = (time) => {
        lenis.raf(time);
        frameId = requestAnimationFrame(raf);
      };

      frameId = requestAnimationFrame(raf);
    }

    return () => {
      cancelAnimationFrame(frameId);
      if (lenis) {
        lenis.destroy();
      }
    };
  }, []);

  // Everything below is worked out from what you've actually done
  const hobbies = useMemo(() => interests.map(id => getHobby(id)).filter(Boolean), [interests, getHobby]);
  const posts = useMemo(
    () => [...myPosts].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [myPosts],
  );

  const stats = {
    communities: joinedCommunities.length,
    hobbies: hobbies.length,
    following: following.size,
    events: goingEvents.length,
    posts: posts.length,
  };

  const completionItems = profile ? [
    { id: 'avatar', task: 'Add a profile picture', completed: Boolean(profile.avatarUrl) },
    { id: 'bio', task: 'Add a bio', completed: Boolean(profile.bio?.trim()) },
    { id: 'hobbies', task: 'Pick your hobbies', completed: hobbies.length > 0 },
    { id: 'community', task: 'Join a community', completed: joinedCommunities.length > 0 },
    { id: 'event', task: 'Save or RSVP to an event', completed: goingEvents.length + interestedEvents.length > 0 },
    { id: 'post', task: 'Write your first post', completed: posts.length > 0 },
    // Following needs accounts, so it only counts when they're on
    ...(socialOn ? [{ id: 'follow', task: 'Follow someone', completed: following.size > 0 }] : []),
  ] : [];

  const noPosts = (
    <div className="profile-empty">
      <p className="text-muted">You haven't posted yet. Start a discussion in one of your communities.</p>
      <Button size="sm" icon={<PenLine size={14} />} onClick={() => navigate('/create')}>Write a post</Button>
    </div>
  );

  // Tab switcher content
  const renderTabContent = () => {
    switch (activeTab) {
      case 'about':
        return (
          <motion.div
            key="about-tab"
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            exit="exit"
            className="profile-tab-pane"
          >
            <motion.div variants={staggerItem} style={{ marginBottom: 'var(--space-lg)' }}>
              <HobbiesCard hobbies={hobbies} />
            </motion.div>

            <motion.div {...revealOnScroll}>
              <PostsCard title="Recent Activity" posts={posts} limit={3} empty={noPosts} />
            </motion.div>
          </motion.div>
        );

      case 'communities':
        return (
          <motion.div
            key="communities-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="profile-card"
          >
            <div className="profile-card__header">
              <h3 className="profile-card__title">My Communities</h3>
              <span className="font-accent text-muted">{joinedCommunities.length} joined</span>
            </div>
            <div className="profile-card__body">
              {joinedCommunities.length === 0 ? (
                <div className="profile-empty">
                  <p className="text-muted">You haven't joined a community yet.</p>
                  <Button size="sm" onClick={() => navigate('/explore#communities')}>Browse communities</Button>
                </div>
              ) : (
                <div className="profile-communities-grid-wrapper">
                  {joinedCommunities.map((community) => (
                    <motion.div
                      key={community.id}
                      className="profile-community sticker sticker--hover"
                      style={{ '--card-accent': community.color }}
                      onClick={() => navigate(`/community/${community.id}`)}
                    >
                      <span className="profile-community__bar" style={{ backgroundColor: community.color }} />
                      <h4 className="profile-community__name">{community.name}</h4>
                      <p className="profile-community__desc text-muted">{community.description}</p>
                      <span className="profile-community__meta text-muted">
                        {community.memberCount} members · {community.postCount} posts
                      </span>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        );

      case 'hobbies':
        return (
          <motion.div
            key="hobbies-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <HobbiesCard hobbies={hobbies} />
          </motion.div>
        );

      case 'activity':
        return (
          <motion.div
            key="activity-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <PostsCard title="My Posts" posts={posts} empty={noPosts} />
          </motion.div>
        );

      case 'saved':
        return (
          <motion.div
            key="saved-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <PostsCard
              title="Saved"
              posts={savedPosts}
              empty={
                <div className="profile-empty profile-empty--center">
                  <Bookmark size={32} style={{ color: 'var(--blue)' }} />
                  <p className="text-muted">Tap the bookmark on any post to keep it here for later.</p>
                  <Button size="sm" variant="secondary" onClick={() => navigate('/ground')}>Browse your feed</Button>
                </div>
              }
            />
          </motion.div>
        );

      case 'settings':
        return (
          <motion.div
            key="settings-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="profile-card"
          >
            <div className="profile-card__header">
              <h3 className="profile-card__title">Account Settings</h3>
            </div>
            <div className="profile-card__body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
              <div className="profile-account">
                <span className="mono-label text-muted">Account</span>
                {!configured && (
                  <p className="profile-account__text">
                    Demo mode — your profile and activity are saved in this browser only.
                  </p>
                )}
                {configured && !user && (
                  <>
                    <p className="profile-account__text">You're browsing as a guest.</p>
                    <div className="profile-account__buttons">
                      <Button size="sm" icon={<UserPlus size={15} />} onClick={() => navigate('/signup')}>Create an account</Button>
                      <Button size="sm" variant="secondary" icon={<LogIn size={15} />} onClick={() => openSignIn()}>Log in</Button>
                    </div>
                  </>
                )}
                {configured && user && (
                  <>
                    <p className="profile-account__text">Signed in as <strong>{user.email}</strong></p>
                    <Button size="sm" variant="secondary" icon={<LogOut size={15} />} onClick={signOut}>Log out</Button>
                  </>
                )}
              </div>
              {configured && user && (
                <>
                  <section className="profile-settings__section" aria-labelledby="your-details-title">
                    <div className="profile-settings__head">
                      <h4 id="your-details-title" className="mono-label text-muted">Your details</h4>
                      <span className="profile-settings__private"><Lock size={12} aria-hidden="true" /> Only you can see these</span>
                    </div>
                    <MemberDetails />
                  </section>
                  <section className="profile-settings__section" aria-labelledby="password-title">
                    <h4 id="password-title" className="mono-label text-muted">Password</h4>
                    <PasswordSection />
                  </section>
                </>
              )}
              <div style={{ borderTop: '1.5px solid var(--border-light)', paddingTop: 'var(--space-md)' }}>
                <label className="text-muted" style={{ fontSize: 'var(--text-xs)', fontWeight: 700, textTransform: 'uppercase' }}>Theme preference</label>
                <p className="text-secondary" style={{ fontSize: 'var(--text-sm)', marginTop: '2px' }}>
                  You can change the global theme from the floating bottom navigation.
                </p>
              </div>
            </div>
          </motion.div>
        );

      default:
        return null;
    }
  };

  if (loading || !profile) {
    return (
      <PageCanvas maxWidth="1320px">
        <KineticCheckerboard tint="var(--green)" />
        <div className="profile-loading">
          <Smiley size={44} mood="happy" />
          <p className="text-muted">Loading your profile…</p>
        </div>
      </PageCanvas>
    );
  }

  return (
    <PageCanvas maxWidth="1320px">
      {/* Background Checkerboard Texture */}
      <KineticCheckerboard tint="var(--green)" />

      <motion.div
        className="profile-container"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        <div className="profile-grid">
          {/* Main Column */}
          <main className="profile-grid__main">
            {/* Guests' profiles live in this browser until they sign in */}
            {configured && !user && (
              <motion.button
                type="button"
                className="profile-guest-banner"
                variants={staggerItem}
                onClick={() => navigate('/signup')}
              >
                <span className="mono-label">Guest</span>
                <span>Your profile is only saved in this browser. <strong>Create your free account →</strong></span>
              </motion.button>
            )}

            {/* Header section — keyed so its edit form picks up a freshly loaded profile */}
            <motion.section variants={staggerItem}>
              <ProfileHeader
                key={profile.id ?? 'local'}
                data={profile}
                onUpdate={updateProfile}
                onUpload={uploadImage}
                onOpenSettings={() => {
                  setActiveTab('settings');
                  document.getElementById('profile-tabs-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              />
            </motion.section>

            {/* Stats section */}
            <motion.section variants={staggerItem}>
              <ProfileStats stats={stats} />
            </motion.section>

            {/* Navigation Tabs */}
            <motion.section id="profile-tabs-anchor" variants={staggerItem}>
              <ProfileTabs activeTab={activeTab} onTabChange={setActiveTab} />
            </motion.section>

            {/* Content pane */}
            <div className="profile-tab-content">
              <AnimatePresence mode="wait">
                {renderTabContent()}
              </AnimatePresence>
            </div>
          </main>

          {/* Right Sidebar Column */}
          <aside className="profile-grid__right">
            <motion.div variants={staggerItem}>
              <div className="profile-card" style={{ padding: 'var(--space-lg)' }}>
                <div className="profile-card__header" style={{ marginBottom: 'var(--space-md)', paddingBottom: 'var(--space-sm)' }}>
                  <h3 className="profile-card__title" style={{ fontSize: '1.35rem' }}>Hosted Events</h3>
                  <span className="font-accent text-muted">{myHostedEvents.length} total</span>
                </div>
                <p className="text-muted" style={{ fontSize: 'var(--text-sm)', marginBottom: 'var(--space-md)' }}>
                  Track approval status, rejection feedback, or submit a new community event.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
                  <Button size="sm" icon={<Calendar size={14} />} onClick={() => navigate('/profile/my-events')}>
                    My Hosted Events
                  </Button>
                  <Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => navigate('/events/create')}>
                    Host Event
                  </Button>
                </div>
              </div>
            </motion.div>

            <motion.div variants={staggerItem}>
              <ShareVibeCard hobbies={hobbies} />
            </motion.div>

            <motion.div variants={staggerItem}>
              <ProfileCompletionCard items={completionItems} />
            </motion.div>

            {socialOn && user && (
              <motion.div variants={staggerItem}>
                <ConnectionsCard />
              </motion.div>
            )}
          </aside>
        </div>
      </motion.div>
    </PageCanvas>
  );
}
