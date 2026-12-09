import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Calendar, Clock, MapPin, Wifi, Users, Plus, Loader2, LogIn, RefreshCw, RotateCcw,
  CheckCircle2, XCircle, Hourglass, ExternalLink, Sparkles, AlertCircle, ArrowRight,
} from 'lucide-react';
import PageCanvas from '../components/layout/PageCanvas';
import PageHeader from '../components/common/PageHeader';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import StickerStack from '../components/common/StickerStack';
import Button from '../components/common/Button';
import Smiley from '../components/common/Smiley';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useMyHostedEvents } from '../services/eventService';
import { staggerContainer, staggerItem } from '../animations/variants';
import './MyHostedEvents.css';

const STATUS_META = {
  pending: {
    label: 'Pending Review',
    icon: Hourglass,
    className: 'mhe-status--pending',
  },
  approved: {
    label: 'Approved · Published',
    icon: CheckCircle2,
    className: 'mhe-status--approved',
  },
  rejected: {
    label: 'Rejected',
    icon: XCircle,
    className: 'mhe-status--rejected',
  },
};

function formatSubmissionDate(iso) {
  if (!iso) return 'Recently';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

export default function MyHostedEvents() {
  const navigate = useNavigate();
  const { me } = useAppData();
  const { configured, user, loading: authLoading, openSignIn } = useAuth();
  const { events: myEvents, loading, error, refresh } = useMyHostedEvents(me, { strict: true });
  const [filter, setFilter] = useState('all');

  const counts = useMemo(() => ({
    all: myEvents.length,
    pending: myEvents.filter((e) => e.status === 'pending').length,
    approved: myEvents.filter((e) => e.status === 'approved').length,
    rejected: myEvents.filter((e) => e.status === 'rejected').length,
  }), [myEvents]);

  const filteredEvents = useMemo(() => {
    if (filter === 'all') return myEvents;
    return myEvents.filter((e) => e.status === filter);
  }, [myEvents, filter]);

  return (
    <PageCanvas maxWidth="1120px">
      <KineticCheckerboard tint="var(--purple)" />

      <motion.div className="mhe-page" variants={staggerContainer} initial="initial" animate="animate">
        <PageHeader
          channel={4}
          name="My Events"
          title="Hosted"
          highlight="events."
          subtitle="Track every event you've pitched—see what's waiting for review, read admin feedback, or jump straight to published listings."
          color="var(--blue)"
          highlightColor="var(--yellow)"
          pattern="dots"
          burst={`${counts.all} total`}
          burstColor="var(--pink)"
          art={<StickerStack items={['🗓️', '📣', '✅', '✨']} colors={['var(--paper)', 'var(--yellow)', 'var(--green)', 'var(--pink)']} />}
        >
          <button type="button" className="hero-btn" onClick={() => navigate('/events/create')}>
            <Plus size={15} /> Host New Event
          </button>
          <button type="button" className="hero-btn hero-btn--light" onClick={() => navigate('/profile')}>
            <ArrowLeft size={15} /> Back to Profile
          </button>
        </PageHeader>

        <motion.div className="mhe-panel" variants={staggerItem}>
          <div className="mhe-toolbar">
            <div className="mhe-filters" role="tablist" aria-label="Filter your hosted events">
              {[
                { id: 'all', label: 'All', count: counts.all },
                { id: 'pending', label: 'Pending', count: counts.pending },
                { id: 'approved', label: 'Approved', count: counts.approved },
                { id: 'rejected', label: 'Rejected', count: counts.rejected },
              ].map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={filter === tab.id}
                  className={`mhe-filter-pill ${filter === tab.id ? 'mhe-filter-pill--active' : ''}`}
                  onClick={() => setFilter(tab.id)}
                >
                  <span>{tab.label}</span>
                  <span className="mhe-filter-pill__count">{tab.count}</span>
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
              {configured && user && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<RefreshCw size={13} className={loading ? 'mhe-spin' : ''} />}
                  onClick={refresh}
                  disabled={loading}
                >
                  {loading ? 'Refreshing…' : 'Refresh'}
                </Button>
              )}
              <Button
                size="sm"
                variant="secondary"
                iconRight={<ArrowRight size={14} />}
                onClick={() => navigate('/events')}
              >
                Browse Public Events
              </Button>
            </div>
          </div>

          {configured && (authLoading || loading) && myEvents.length === 0 ? (
            <div className="mhe-empty" aria-live="polite">
              <Loader2 size={32} className="mhe-spin" style={{ color: 'var(--blue)' }} />
              <h3>Loading your hosted events…</h3>
              <p className="text-muted">Checking your submissions and admin approval status.</p>
            </div>
          ) : configured && !user ? (
            <div className="mhe-empty">
              <Smiley size={48} mood="happy" />
              <h3>Sign in to view your hosted events</h3>
              <p className="text-muted">
                Log in with your CommonGround account to track pending approvals and admin feedback.
              </p>
              <Button icon={<LogIn size={15} />} onClick={() => openSignIn('Log in to see your hosted events.')}>
                Log In
              </Button>
            </div>
          ) : error ? (
            <div className="mhe-empty" role="alert">
              <AlertCircle size={36} style={{ color: 'var(--red)' }} />
              <h3>Couldn&apos;t load your hosted events</h3>
              <p className="text-muted">{error.message}</p>
              <Button size="sm" icon={<RotateCcw size={14} />} onClick={refresh}>
                Try Again
              </Button>
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="mhe-empty">
              <Smiley size={48} mood="happy" />
              <h3>{filter === 'all' ? 'No hosted events yet' : `No ${filter} events`}</h3>
              <p className="text-muted">
                {filter === 'all'
                  ? 'Have a workshop, walk, or hangout idea? Submit your first event for approval.'
                  : `You don't have any events marked as ${filter} right now.`}
              </p>
              <Button icon={<Plus size={15} />} onClick={() => navigate('/events/create')}>
                Host an Event
              </Button>
            </div>
          ) : (
            <div className="mhe-list">
              {filteredEvents.map((evt) => {
                const statusInfo = STATUS_META[evt.status] ?? STATUS_META.pending;
                const StatusIcon = statusInfo.icon;

                return (
                  <article key={evt.id} className="mhe-card sticker">
                    <div className="mhe-card__poster-wrap">
                      <img src={evt.image} alt={evt.title} className="mhe-card__poster" />
                      <span className={`mhe-status ${statusInfo.className}`}>
                        <StatusIcon size={12} />
                        {statusInfo.label}
                      </span>
                    </div>

                    <div className="mhe-card__body">
                      <div className="mhe-card__top">
                        <span className="mono-label mhe-card__cat">{evt.category}</span>
                        <span className="mhe-card__submitted">
                          Submitted {formatSubmissionDate(evt.submittedAt)}
                        </span>
                      </div>

                      <h2 className="mhe-card__title">{evt.title}</h2>
                      <p className="mhe-card__desc">{evt.fullDescription ?? evt.description}</p>

                      <div className="mhe-card__meta">
                        <span><Calendar size={13} /> {evt.date}</span>
                        <span><Clock size={13} /> {evt.time}</span>
                        <span>
                          {evt.locationType === 'online' ? <Wifi size={13} /> : <MapPin size={13} />}
                          {evt.locationType === 'online' ? 'Online' : evt.location}
                        </span>
                        {evt.maxParticipants && (
                          <span><Users size={13} /> Max {evt.maxParticipants} spots</span>
                        )}
                        <span><Sparkles size={13} /> {evt.communityName || 'General Event'}</span>
                      </div>

                      {evt.status === 'rejected' && evt.rejectionReason && (
                        <div className="mhe-rejection" role="note">
                          <div className="mhe-rejection__head">
                            <AlertCircle size={15} />
                            <span>Admin Feedback · Rejection Reason</span>
                          </div>
                          <p>{evt.rejectionReason}</p>
                        </div>
                      )}

                      <div className="mhe-card__footer">
                        {evt.status === 'approved' && (
                          <button
                            type="button"
                            className="mhe-view-btn"
                            onClick={() => navigate(`/events?event=${evt.id}`)}
                          >
                            View Published Event <ExternalLink size={14} />
                          </button>
                        )}
                        {evt.status === 'pending' && (
                          <span className="mhe-pending-hint">
                            Waiting for admin review before appearing on the public Events page.
                          </span>
                        )}
                        {evt.status === 'rejected' && (
                          <Button
                            size="sm"
                            variant="accent"
                            accent="var(--yellow)"
                            icon={<Plus size={14} />}
                            onClick={() => navigate('/events/create')}
                          >
                            Submit Revised Event
                          </Button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </motion.div>
      </motion.div>
    </PageCanvas>
  );
}
