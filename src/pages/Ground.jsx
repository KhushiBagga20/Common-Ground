import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import {
  Search, Heart, MessageCircle,
  ArrowRight, Music, Camera, Sparkles, Plus, Calendar,
} from 'lucide-react';
import PageCanvas from '../components/layout/PageCanvas';
import Button from '../components/common/Button';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import AccordionGallery from '../components/common/AccordionGallery/AccordionGallery';
import { useAppData } from '../context/AppDataContext';
import Ticker from '../components/common/Ticker';
import LiveTicker from '../components/common/LiveTicker';
import PostCard from '../components/feed/PostCard';
import { useProfile } from '../hooks/useProfile';
import { useSocial } from '../context/SocialContext';
import PeopleLikeYou from '../components/people/PeopleLikeYou';
import NotificationBell from '../components/people/NotificationBell';
import AuthButtons from '../components/auth/AuthButtons';
import { useAuth } from '../context/AuthContext';
import { greeting, initial, avatarColor, timeAgo } from '../lib/format';
import { celebrate } from '../lib/celebrate';
import { revealAt } from '../lib/motion';
import './Ground.css';

// ─────────────────────────────────────────────────────
// HELPER SVG COMPONENTS FOR DECORATIVE DOODLES & ICONS
// ─────────────────────────────────────────────────────
const DPlane = ({ size = 18, color = "currentColor", className = "" }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 2L11 13" />
    <path d="M22 2L15 22L11 13L2 9L22 2Z" />
  </svg>
);
function CuteStickyNote({ title, text, variant = 'yellow', rotate = '-2deg', style }) {
  return (
    <div className={`g-cute-note g-cute-note--${variant}`} style={{ transform: `rotate(${rotate})`, ...style }}>
      <div className="g-cute-note__pin">📌</div>
      <p className="g-cute-note__title font-rounded">{title}</p>
      <p className="g-cute-note__text">{text}</p>
    </div>
  );
}

function GroundSunflower({ showStem = true, size = 180, className = '' }) {
  const svgRef = useRef(null);
  const [blink, setBlink] = useState(false);

  const rawPupilX = useMotionValue(0);
  const rawPupilY = useMotionValue(0);
  const pupilX = useSpring(rawPupilX, { stiffness: 150, damping: 20 });
  const pupilY = useSpring(rawPupilY, { stiffness: 150, damping: 20 });

  const handleMouseMove = useCallback((e) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const faceCX = rect.left + rect.width * 0.5;
    const faceCY = rect.top + rect.height * 0.45;

    const dx = e.clientX - faceCX;
    const dy = e.clientY - faceCY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const maxDist = 500;
    const EYE_RANGE = 7;

    if (dist > 0) {
      const t = Math.min(dist / maxDist, 1);
      rawPupilX.set((dx / dist) * t * EYE_RANGE);
      rawPupilY.set((dy / dist) * t * EYE_RANGE);
    }
  }, [rawPupilX, rawPupilY]);

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [handleMouseMove]);

  useEffect(() => {
    const blinkLoop = () => {
      setBlink(true);
      setTimeout(() => setBlink(false), 180);
      const next = 3000 + Math.random() * 3000;
      return setTimeout(blinkLoop, next);
    };
    const id = setTimeout(blinkLoop, 2000);
    return () => clearTimeout(id);
  }, []);

  const VCX = 160, VCY = 150;

  return (
    <div
      className={`g-sf-wrap ${className}`}
      style={{ width: size, height: showStem ? Math.round(size * 1.5) : size, flexShrink: 0 }}
    >
      <motion.svg
        ref={svgRef}
        viewBox={showStem ? '20 10 280 370' : '20 10 280 280'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="g-sf-svg"
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', repeatType: 'mirror' }}
        aria-label="CommonGround sunflower mascot"
        role="img"
      >
        {showStem && (
          <>
            <path d="M160 345 Q148 300 158 220" stroke="#3D7C45" strokeWidth="11" strokeLinecap="round" />
            <path d="M158 300 Q94 278 108 248 Q146 264 158 300" fill="#5BCB77" stroke="#2D6035" strokeWidth="4.5" strokeLinejoin="round" />
            <path d="M159 268 Q224 248 213 218 Q175 234 159 268" fill="#5BCB77" stroke="#2D6035" strokeWidth="4.5" strokeLinejoin="round" />
          </>
        )}

        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, i) => {
          const rad = (deg * Math.PI) / 180;
          const d = i % 2 === 0 ? 84 : 72;
          const px = VCX + d * Math.sin(rad);
          const py = VCY - d * Math.cos(rad);
          return (
            <ellipse key={deg} cx={px} cy={py}
              rx={i % 2 === 0 ? 27 : 21}
              ry={i % 2 === 0 ? 43 : 34}
              fill="#F9F5ED" stroke="#1A1A1A" strokeWidth="3.5"
              transform={`rotate(${deg}, ${px}, ${py})`}
            />
          );
        })}

        <circle cx={VCX} cy={VCY} r="60" fill="#F5C842" stroke="#1A1A1A" strokeWidth="4" />
        <circle cx={VCX} cy={VCY} r="48" fill="#E8B200" opacity="0.22" />

        <ellipse cx="142" cy="140" rx="12" ry="14" fill="white" stroke="#1A1A1A" strokeWidth="2" />
        <ellipse cx="178" cy="140" rx="12" ry="14" fill="white" stroke="#1A1A1A" strokeWidth="2" />

        <motion.ellipse cx="142" cy="140"
          rx={blink ? 9 : 7} ry={blink ? 2 : 9}
          fill="#1A1A1A" style={{ x: pupilX, y: pupilY }} />
        <motion.ellipse cx="178" cy="140"
          rx={blink ? 9 : 7} ry={blink ? 2 : 9}
          fill="#1A1A1A" style={{ x: pupilX, y: pupilY }} />

        {!blink && (
          <>
            <motion.circle cx="146" cy="135" r="3" fill="white" style={{ x: pupilX, y: pupilY }} />
            <motion.circle cx="182" cy="135" r="3" fill="white" style={{ x: pupilX, y: pupilY }} />
          </>
        )}

        <path d="M 140 165 Q 160 186 180 165" stroke="#1A1A1A" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        <ellipse cx="128" cy="164" rx="11" ry="7" fill="#F47B7B" opacity="0.38" />
        <ellipse cx="192" cy="164" rx="11" ry="7" fill="#F47B7B" opacity="0.38" />
      </motion.svg>
    </div>
  );
}

function PottedPlant({ className, style }) {
  return (
    <svg viewBox="0 0 80 100" className={className} style={style} fill="none" aria-hidden="true">
      <path d="M28 68 L52 68 L47 92 L33 92 Z" fill="#FF914D" stroke="#111" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M22 60 L58 60 L58 68 L22 68 Z" fill="#FFD43B" stroke="#111" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M40 60 Q38 38 30 24" stroke="#111" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M40 60 Q42 42 54 30" stroke="#111" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M30 24 Q14 18 19 6 Q32 12 30 24" fill="#5BCB77" stroke="#111" strokeWidth="2" />
      <path d="M54 30 Q70 24 66 12 Q52 19 54 30" fill="#5BCB77" stroke="#111" strokeWidth="2" />
      <path d="M40 16 Q36 8 40 4 Q44 8 40 16" fill="#FF72B6" stroke="#111" strokeWidth="1.5" />
      <ellipse cx="18" cy="50" rx="4" ry="2.5" fill="#FF72B6" opacity="0.55" />
      <ellipse cx="62" cy="46" rx="4" ry="2.5" fill="#FF72B6" opacity="0.55" />
    </svg>
  );
}

// Map hobby images for AccordionGallery — real photographic images of people engaged in each hobby
const HOBBY_IMAGES = {
  photography: 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=800&q=80',
  guitar: 'https://tse1.mm.bing.net/th/id/OIP.Er4GdXe4rKz6eOZ9_jwqqAHaE8?r=0&rs=1&pid=ImgDetMain&o=7&rm=3',
  pottery: 'https://th.bing.com/th/id/OIP.m0hkLeKnpTZbdDyTZRCXtQHaE7?w=277&h=185&c=7&r=0&o=7&dpr=1.3&pid=1.7&rm=3',
  running: 'https://th.bing.com/th/id/OIP.0OMUeUBy8T23DYb2obsoTAHaEK?w=239&h=180&c=7&r=0&o=7&dpr=1.3&pid=1.7&rm=3',
  film: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=800&q=80',
  'ai-ml': 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
  drawing: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=80',
  cooking: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80',
  writing: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=800&q=80',
  bouldering: 'https://images.unsplash.com/photo-1564769662533-4f00a87b4056?auto=format&fit=crop&w=800&q=80',
  dance: 'https://th.bing.com/th/id/OIP.p04t-NRA0PJ4SBXUG1Dd9wHaEJ?w=303&h=180&c=7&r=0&o=7&dpr=1.3&pid=1.7&rm=3',
  chess: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=800&q=80',
  gardening: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=800&q=80',
  gaming: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=800&q=80',
  fashion: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=800&q=80',
  woodworking: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
  cycling: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=800&q=80',
  astronomy: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=800&q=80',
  calligraphy: 'https://images.unsplash.com/photo-1583321500900-82807e458f3c?auto=format&fit=crop&w=800&q=80',
  skateboarding: 'https://images.unsplash.com/photo-1520045892732-304bc3ac5d8e?auto=format&fit=crop&w=800&q=80',
};

const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=800&q=80',
];

export default function Ground() {
  const navigate = useNavigate();
  const location = useLocation();

  const [showAllFeed, setShowAllFeed]                 = useState(false);

  const {
    hobbies, communities, posts: defaultPosts, interests, getHobby: getHobbyById, postsForInterest: getPostsByInterest,
    isLiked: isPostLiked, toggleLike: togglePostLike, me, joinedCommunities, goingEvents, interestedEvents,
  } = useAppData();
  const { profile } = useProfile();
  const { available: socialOn } = useSocial();
  const { configured, user } = useAuth();
  // Signed out (with accounts switched on): offer Log in / Join instead of the bell and avatar
  const guest = configured && !user;
  const firstName = (profile?.name || 'Explorer').split(' ')[0];

  // Your feed: posts from communities you've joined, plus your own, newest first
  const feedPosts = useMemo(() => {
    const joinedIds = new Set(joinedCommunities.map(c => c.id));
    return defaultPosts
      .filter(p => joinedIds.has(p.communityId) || (me && p.authorId === me))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [defaultPosts, joinedCommunities, me]);
  const visibleFeed = showAllFeed ? feedPosts : feedPosts.slice(0, 4);

  // Your week: events you're going to first, then ones you saved
  const upcomingEvents = useMemo(() => {
    const goingIds = new Set(goingEvents.map(e => e.id));
    return [...goingEvents, ...interestedEvents.filter(e => !goingIds.has(e.id))].slice(0, 3);
  }, [goingEvents, interestedEvents]);

  // Hobbies picked on Discover, with a curated fallback
  const userInterests = useMemo(() => {
    const mapped = interests.map(id => getHobbyById(id)).filter(Boolean);
    if (mapped.length > 0) return mapped;
    const defaultIds = ['photography', 'guitar', 'drawing', 'cooking', 'astronomy', 'bouldering'];
    return defaultIds.map(id => getHobbyById(id)).filter(Boolean);
  }, [interests, getHobbyById]);

  const hasInterests = userInterests.length > 0;

  // Compute dynamic personalized discussions matching selected interests
  const personalizedDiscussions = useMemo(() => {
    const list = [];
    userInterests.forEach(hobby => {
      list.push(...getPostsByInterest(hobby.id));
    });
    const pool = list.length > 0 ? list : defaultPosts;
    const unique = [];
    const seen = new Set(feedPosts.map(p => p.id));
    for (const p of pool) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        unique.push(p);
      }
    }
    if (unique.length < 4) {
      for (const p of defaultPosts) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          unique.push(p);
        }
      }
    }
    return unique.slice(0, 6);
  }, [userInterests, defaultPosts, getPostsByInterest, feedPosts]);

  // Display items for interest shelf: selected hobbies + recommended to always fill grid gracefully
  const displayShelfItems = useMemo(() => {
    const selectedIds = new Set(userInterests.map(h => h.id));
    const items = userInterests.map(h => ({ ...h, isUserSelected: true }));
    if (items.length < 5) {
      const needed = 5 - items.length;
      const recs = hobbies.filter(h => !selectedIds.has(h.id)).slice(0, needed);
      recs.forEach(h => {
        items.push({ ...h, isUserSelected: false });
      });
    }
    return items;
  }, [userInterests, hobbies]);

  const accordionItems = useMemo(() => {
    return displayShelfItems.slice(0, 6).map((hobby, i) => ({
      image: HOBBY_IMAGES[hobby.id] || FALLBACK_IMAGES[i % FALLBACK_IMAGES.length],
      label: `${hobby.emoji} ${hobby.name}`,
      alt: hobby.name,
    }));
  }, [displayShelfItems]);

  // Old links to Ground's Discover tab now open Explore
  useEffect(() => {
    if (location.search.includes('tab=discover')) navigate('/explore', { replace: true });
  }, [location.search, navigate]);



  return (
    <PageCanvas>
      <KineticCheckerboard tint="var(--yellow)" />
      <div className="g-checker-bg" aria-hidden="true" />

      <div className="ground">
        {/* ══ HEADER ══════════════════════════════════ */}
        <header className="g-header">
          <div className="g-header__brand">
            <span className="g-header__logo font-rounded">CommonGround</span>
            <Heart size={14} fill="#FF72B6" style={{ animation: 'g-pulse 2s ease-in-out infinite' }} />
          </div>

          <div className="g-header__center">
            <div className="g-toggle-pill">
              <button className="g-toggle-btn g-toggle-btn--on" aria-current="page">Your Ground</button>
              <button className="g-toggle-btn" onClick={() => navigate('/explore')}>Discover</button>
            </div>
          </div>

          <div className="g-header__actions">
            <button
              className="g-icon-btn"
              aria-label="Search"
              onClick={() => navigate('/explore?focus=search')}
            >
              <Search size={18} />
            </button>
            {guest ? (
              <AuthButtons className="g-header__auth" />
            ) : (
              <>
                <NotificationBell />
                <button
                  type="button"
                  className="g-header__avatar g-header__avatar--initial"
                  style={{ background: avatarColor(me ?? firstName) }}
                  onClick={() => navigate('/profile')}
                  aria-label="My profile"
                >
                  {profile?.avatarUrl
                    ? <img src={profile.avatarUrl} alt="" className="g-header__avatar-img" />
                    : initial(firstName)}
                </button>
              </>
            )}
          </div>
        </header>

        {/* ══ LIVE STRIP ══════════════════════════════ */}
        <div className="g-live">
          <LiveTicker />
        </div>

        {/* ══ YOUR GROUND ═════════════════════════════ */}
            <motion.div
              className="g-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              {/* Floating ambient doodles */}
              <Sparkles size={16} style={{ position:'absolute', top: 120, left:'-0.6%', color:'#FFD43B', opacity:0.6, animation:'g-float 5.5s ease-in-out infinite', pointerEvents:'none' }} />
              <Camera   size={16} style={{ position:'absolute', top: 320, right:'-0.6%', color:'#4D7CFE', opacity:0.4, animation:'g-float 7s ease-in-out infinite 1.4s', pointerEvents:'none' }} />
              <Music    size={16} style={{ position:'absolute', bottom:'50%', left:'-0.4%', color:'#FF72B6', opacity:0.38, animation:'g-float 6s ease-in-out infinite 0.7s', pointerEvents:'none' }} />

              {/* HERO ROW */}
              <div className="g-hero">
                <div className="g-greeting">
                  <svg className="g-greeting__trail" viewBox="0 0 120 60" fill="none" aria-hidden="true">
                    <path d="M10 50 Q 50 -10 110 30" stroke="#FFD43B" strokeWidth="2.5" strokeDasharray="5 5" strokeLinecap="round" />
                  </svg>

                  <div className="g-greeting__text">
                    <span className="g-greeting__kicker mono-label">
                      <span className="g-greeting__led" aria-hidden="true" />
                      Channel 01 · Your Ground
                    </span>
                    <h1 className="g-greeting__title display">
                      {greeting()},{' '}
                      <span className="outline-word">{firstName}!</span>
                    </h1>
                    <p className="g-greeting__sub">
                      {hasInterests
                        ? `${userInterests.length} interest${userInterests.length !== 1 ? 's' : ''} · Let's make today meaningful.`
                        : "Discover hobbies and build your personalized space."
                      }
                    </p>
                  </div>

                  <GroundSunflower showStem size={120} className="g-greeting__sf" />
                </div>

                <div className="g-inspiration">
                  <div className="g-inspiration__body">
                    <p className="g-inspiration__quote font-rounded">"Small conversations can lead to big connections."</p>
                  </div>
                  <div className="g-inspiration__plant">
                    <PottedPlant className="g-plant-svg" />
                  </div>
                </div>
              </div>

              {/* ══ USER SELECTED INTERESTS HUB ══════════════════ */}
              <section className="g-interests-hub-section">
                <div className="g-sec-hdr" style={{ marginBottom: 14 }}>
                  <div>
                    <h2 className="g-sec-title font-rounded">
                      Your selected interests <span className="g-title-spark">🌟</span>
                    </h2>
                    <p className="g-sec-subtitle text-muted">
                      Your personalized ground is tailored around these passions
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <button
                      className="g-edit-interests-btn font-rounded"
                      onClick={() => navigate('/discover')}
                      title="Discover more hobbies"
                    >
                      <Plus size={14} />
                      <span>Discover More</span>
                    </button>
                  </div>
                </div>

                <AccordionGallery
                  items={accordionItems}
                  defaultIndex={1}
                  expandRatio={0.48}
                  trigger="hover"
                  height={380}
                  gap={8}
                  radius={20}
                  accentColor="#FFD43B"
                  overlayColor="#111111"
                  textColor="#ffffff"
                  grayscale={true}
                  showLabels={true}
                  duration={0.5}
                  tilt={6}
                  parallax={0.4}
                />
              </section>

              {/* CUTE STICKY NOTE DOODLES */}
              <div className="g-notes-row">
                <CuteStickyNote title="Weekly Goal 🎯" text="Try 1 new hobby walk or meetup this weekend!" variant="yellow" rotate="-1.5deg" />
                <CuteStickyNote title="Quote of the day 🌿" text="Creation is a muscle. Practice daily." variant="pink" rotate="1.5deg" />
              </div>

              {/* 2-COLUMN MAIN */}
              <div className="g-cols">
                <div className="g-feed-col">
                  <div className="g-sec-hdr">
                    <h2 className="g-sec-title font-rounded">Your feed ✨</h2>
                    {feedPosts.length > 4 && (
                      <button className="g-see-all" onClick={() => setShowAllFeed(p => !p)}>
                        {showAllFeed ? 'Show less ↑' : `See all ${feedPosts.length} →`}
                      </button>
                    )}
                  </div>

                  {feedPosts.length > 0 ? (
                    <div className="g-posts-list">
                      {visibleFeed.map((post, i) => <PostCard key={post.id} post={post} showCommunity index={i} />)}
                    </div>
                  ) : (
                    <div className="g-empty sticker">
                      <p className="g-empty__title">Your feed is empty for now</p>
                      <p className="text-muted">Join a few communities and their posts will show up here.</p>
                      <Button variant="primary" onClick={() => navigate('/explore#communities')}>Find communities →</Button>
                    </div>
                  )}
                </div>

                <div className="g-side-col">
                  <h2 className="g-sec-title font-rounded" style={{ marginBottom: 14 }}>
                    Your week 🗓️
                  </h2>
                  <div className="g-happenings">
                    {upcomingEvents.length > 0 ? upcomingEvents.map(event => {
                      const going = goingEvents.some(e => e.id === event.id);
                      return (
                        <motion.div
                          key={event.id}
                          className={`g-hap ${going ? 'g-hap--green' : 'g-hap--purple'} sticker sticker--hover`}
                          onClick={() => navigate('/events')}
                        >
                          <div className="g-hap__inner">
                            <div className="g-hap__icon"><Calendar size={18} /></div>
                            <div>
                              <p className="g-hap__title font-rounded">{event.title}</p>
                              <p className="g-hap__sub">{going ? 'Going' : 'Interested'} · {event.date}</p>
                            </div>
                          </div>
                          <ArrowRight size={14} className="g-hap__arrow" />
                        </motion.div>
                      );
                    }) : (
                      <motion.div className="g-hap g-hap--yellow sticker sticker--hover" onClick={() => navigate('/events')}>
                        <div className="g-hap__inner">
                          <div className="g-hap__icon"><Calendar size={18} /></div>
                          <div>
                            <p className="g-hap__title font-rounded">No plans yet</p>
                            <p className="g-hap__sub">Mark events Interested or Going to see them here.</p>
                          </div>
                        </div>
                        <ArrowRight size={14} className="g-hap__arrow" />
                      </motion.div>
                    )}
                  </div>

                  <h3 className="g-side-sub">Your communities</h3>
                  {joinedCommunities.length > 0 ? (
                    <div className="g-mycomms">
                      {joinedCommunities.map(c => (
                        <button
                          key={c.id}
                          type="button"
                          className="g-mycomm"
                          style={{ '--comm-color': c.color }}
                          onClick={() => navigate(`/community/${c.id}`)}
                        >
                          <span className="g-mycomm__dot" aria-hidden="true" />
                          {c.name}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="g-side-empty text-muted">
                      You haven't joined any yet. <button type="button" onClick={() => navigate('/explore#communities')}>Browse communities →</button>
                    </p>
                  )}

                  {socialOn && (
                    <>
                      <h3 className="g-side-sub">People like you</h3>
                      <PeopleLikeYou limit={5} />
                    </>
                  )}

                  <div style={{ marginTop: 20 }}>
                    <CuteStickyNote title="Did you know? 💡" text="Most friendships start by sharing a simple interest." variant="green" rotate="-1.5deg" />
                  </div>
                </div>
              </div>

              {/* ══ 3D DISCUSSIONS AROUND YOUR INTERESTS ══════════ */}
              {personalizedDiscussions.length > 0 && (
                <section className="g-discussions-section">
                  <div className="g-sec-hdr" style={{ marginBottom: 16 }}>
                    <div>
                      <h2 className="g-sec-title font-rounded">
                        Discussions around your interests <span className="g-title-spark">💬</span>
                      </h2>
                      <p className="g-sec-subtitle text-muted">
                        Real questions, project updates, and sparks from campus peers
                      </p>
                    </div>
                    <button
                      className="g-start-disc-btn font-rounded"
                      onClick={() => navigate('/create')}
                    >
                      <Plus size={14} />
                      <span>Start discussion</span>
                    </button>
                  </div>

                  <div className="g-disc-3d-grid">
                    {personalizedDiscussions.map((post, i) => {
                      const author = { name: post.authorName || 'Explorer' };
                      const hobbyId = post.interests?.[0];
                      const hobbyObj = getHobbyById(hobbyId) || { name: 'Interest', emoji: '✨', color: '#FF72B6' };
                      const isLiked = isPostLiked(post.id);
                      const likeCount = post.likeCount ?? 0;

                      return (
                        <motion.article
                          key={post.id}
                          className="g-disc-3d-card"
                          style={{
                            '--card-accent': hobbyObj.color || '#FF72B6',
                          }}
                          {...revealAt(i, 2)}
                          onClick={() => {
                            const targetComm = communities.find(c => c.id === post.communityId || c.hobbyId === hobbyId);
                            if (targetComm) navigate(`/community/${targetComm.id}`);
                          }}
                        >
                          <div className="g-disc-card__top">
                            <div className="g-disc-author">
                              <div
                                className="g-disc-author__avatar font-rounded"
                                style={{
                                  backgroundColor: hobbyObj.color ? `${hobbyObj.color}22` : 'rgba(255,114,182,0.15)',
                                  borderColor: hobbyObj.color || 'var(--border-light)'
                                }}
                              >
                                {hobbyObj.emoji || '🌱'}
                              </div>
                              <div>
                                <span className="g-disc-author__name font-rounded">{author.name}</span>
                                <span className="g-disc-author__time">{timeAgo(post.createdAt)}</span>
                              </div>
                            </div>

                            <span className="g-disc-type-pill font-rounded">
                              {post.type === 'question' ? '💡 Question' : post.type === 'project' ? '🎨 Project' : '💬 Discussion'}
                            </span>
                          </div>

                          <h3 className="g-disc-card__title font-rounded">{post.title}</h3>
                          {post.body && (
                            <p className="g-disc-card__snippet">{post.body}</p>
                          )}

                          <div className="g-disc-card__tags">
                            <span className="g-disc-hobby-pill font-rounded">
                              {hobbyObj.emoji} {hobbyObj.name}
                            </span>
                            {post.tags?.slice(0, 2).map(tag => (
                              <span key={tag} className="g-disc-subtag font-rounded">#{tag}</span>
                            ))}
                          </div>

                          <div className="g-disc-card__footer" onClick={e => e.stopPropagation()}>
                            <div className="g-disc-card__actions">
                              <button
                                className={`g-disc-action-btn ${isLiked ? 'g-disc-action-btn--liked' : ''}`}
                                onClick={async (e) => {
                                  const el = e.currentTarget;
                                  if (await togglePostLike(post.id)) celebrate(el, { count: 8, shapes: ['heart'] });
                                }}
                                aria-label={isLiked ? 'Remove upvote' : 'Upvote discussion'}
                                aria-pressed={isLiked}
                              >
                                <span key={String(isLiked)} className={isLiked ? 'pop' : ''} style={{ display: 'inline-flex' }}>
                                  <Heart size={14} fill={isLiked ? 'var(--red)' : 'none'} />
                                </span>
                                <Ticker value={likeCount} />
                              </button>

                              <div className="g-disc-replies font-rounded">
                                <MessageCircle size={14} />
                                <span>{post.replyCount || 0} replies</span>
                              </div>
                            </div>

                            <button
                              className="g-disc-join-btn font-rounded"
                              onClick={() => {
                                const targetComm = communities.find(c => c.id === post.communityId || c.hobbyId === hobbyId);
                                if (targetComm) navigate(`/community/${targetComm.id}`);
                              }}
                            >
                              <span>Join in</span>
                              <ArrowRight size={13} />
                            </button>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* FINAL CTA */}
              <section className="g-cta">
                <div className="g-cta__plane" aria-hidden="true">
                  <DPlane size={48} color="var(--purple)" className="g-cta-plane-anim" />
                </div>
                <div className="g-cta__content">
                  <h2 className="g-cta__title font-rounded">Start something new today!</h2>
                  <p className="g-cta__sub">
                    Explore communities, join conversations, and make connections that matter.
                  </p>
                  <Button variant="primary" onClick={() => navigate('/explore#communities')}>
                    Explore Communities →
                  </Button>
                </div>
                <div className="g-cta__sf" aria-hidden="true">
                  <GroundSunflower showStem size={95} />
                </div>
              </section>
            </motion.div>
      </div>

    </PageCanvas>
  );
}