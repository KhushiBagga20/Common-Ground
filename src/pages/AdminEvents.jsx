import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle, ArrowRight, Calendar, CheckCircle2, Clock, ExternalLink,
  Loader2, LogOut, MapPin, RefreshCw, RotateCcw, Search, ShieldAlert,
  ShieldCheck, Sparkles, Users, Wifi, XCircle,
} from 'lucide-react';
import PageCanvas from '../components/layout/PageCanvas';
import PageHeader from '../components/common/PageHeader';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import StickerStack from '../components/common/StickerStack';
import Button from '../components/common/Button';
import Smiley from '../components/common/Smiley';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { authMessage } from '../lib/authErrors';
import { celebrate } from '../lib/celebrate';
import { toast } from '../lib/toast';
import {
  approveEvent,
  checkIsAdmin,
  fetchAdminEvents,
  getApprovedEvents,
  getEventCounts,
  getPendingEvents,
  getRejectedEvents,
  rejectEvent,
} from '../services/eventService';
import { staggerContainer, staggerItem } from '../animations/variants';
import './AdminEvents.css';

function formatDateStamp(iso) {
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

export default function AdminEvents() {
  const navigate = useNavigate();
  const { configured, user, loading: authLoading, signOut } = useAuth();
  const previewRef = useRef(null);

  // Backend authorization state: 'checking' | 'authorized' | 'forbidden' | 'error'
  const [authState, setAuthState] = useState('checking');
  const [authError, setAuthError] = useState('');
  const [authAttempt, setAuthAttempt] = useState(0);

  // Events queue state
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [activeTab, setActiveTab] = useState('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  // Action states
  const [moderatingId, setModeratingId] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Rejection modal state
  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejectSubmitting, setRejectSubmitting] = useState(false);

  // Verify admin authorization against Supabase backend
  useEffect(() => {
    if (!configured) {
      setAuthState('error');
      setAuthError('Supabase is not configured. Admin moderation requires a live Supabase backend.');
      return;
    }
    if (authLoading) {
      setAuthState('checking');
      return;
    }
    if (!user) {
      navigate('/admin/login', {
        replace: true,
        state: { message: 'Sign in with an authorized admin account to open Event Review.' },
      });
      return;
    }

    let cancelled = false;
    setAuthState('checking');
    setAuthError('');

    checkIsAdmin()
      .then((ok) => {
        if (cancelled) return;
        setAuthState(ok ? 'authorized' : 'forbidden');
      })
      .catch((err) => {
        if (cancelled) return;
        setAuthState('error');
        setAuthError(err?.message || 'Could not verify admin privileges.');
      });

    return () => {
      cancelled = true;
    };
  }, [configured, authLoading, user, authAttempt, navigate]);

  const loadEvents = useCallback(async ({ silent = false } = {}) => {
    if (!configured || authState !== 'authorized') return;
    if (!silent) setEventsLoading(true);
    setEventsError('');
    try {
      const rows = await fetchAdminEvents();
      setEvents(rows);
    } catch (err) {
      setEventsError(err?.message || 'Failed to load events from Supabase.');
    } finally {
      if (!silent) setEventsLoading(false);
    }
  }, [configured, authState]);

  useEffect(() => {
    if (authState !== 'authorized') return;
    loadEvents();

    if (!supabase) return;
    const channel = supabase
      .channel('admin-events-queue')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
        loadEvents({ silent: true });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authState, loadEvents]);

  const counts = useMemo(() => getEventCounts(events), [events]);
  const pendingEvents = useMemo(() => getPendingEvents(events), [events]);
  const approvedEvents = useMemo(() => getApprovedEvents(events), [events]);
  const rejectedEvents = useMemo(() => getRejectedEvents(events), [events]);

  const tabEvents = useMemo(() => {
    const base =
      activeTab === 'pending'
        ? pendingEvents
        : activeTab === 'approved'
          ? approvedEvents
          : rejectedEvents;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (e) =>
        e.title?.toLowerCase().includes(q) ||
        e.category?.toLowerCase().includes(q) ||
        e.hostName?.toLowerCase().includes(q) ||
        e.location?.toLowerCase().includes(q) ||
        e.communityName?.toLowerCase().includes(q)
    );
  }, [activeTab, pendingEvents, approvedEvents, rejectedEvents, searchQuery]);

  useEffect(() => {
    if (tabEvents.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!tabEvents.some((e) => e.id === selectedId)) {
      setSelectedId(tabEvents[0].id);
    }
  }, [tabEvents, selectedId]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedId) ?? null,
    [events, selectedId]
  );

  const rejectTargetEvent = useMemo(
    () => events.find((e) => e.id === rejectTargetId) ?? null,
    [events, rejectTargetId]
  );

  const handleSelectEvent = (id) => {
    setSelectedId(id);
    if (window.innerWidth <= 920) {
      previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      toast({ title: 'Logged out of Admin Portal', tone: 'ink' });
      navigate('/admin/login', { replace: true });
    } catch (err) {
      toast({ title: "Couldn't log out", body: authMessage(err), tone: 'red' });
      setLoggingOut(false);
    }
  };

  const handleApprove = async (eventId, el) => {
    if (moderatingId) return;
    setModeratingId(eventId);
    try {
      const updated = await approveEvent(eventId, user?.id);
      if (updated) {
        setEvents((prev) => prev.map((evt) => (evt.id === eventId ? updated : evt)));
      }
      if (el) celebrate(el, { count: 16 });
      toast({
        title: 'Event approved & published 🎉',
        body: `"${updated?.title || 'Event'}" is now live on the public Events page.`,
        tone: 'green',
      });
    } catch (err) {
      toast({
        title: 'Approval failed',
        body: err?.message || 'Could not approve this event. Check admin permissions.',
        tone: 'red',
      });
    } finally {
      setModeratingId(null);
    }
  };

  const openRejectPrompt = (eventId) => {
    setRejectTargetId(eventId);
    setRejectionReason('');
    setRejectError('');
  };

  const closeRejectPrompt = () => {
    if (rejectSubmitting) return;
    setRejectTargetId(null);
    setRejectionReason('');
    setRejectError('');
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (rejectSubmitting) return;
    const reason = rejectionReason.trim();
    if (!reason) {
      setRejectError('A rejection reason is required so the host knows what to update.');
      return;
    }

    setRejectSubmitting(true);
    setRejectError('');
    try {
      const updated = await rejectEvent(rejectTargetId, reason, user?.id);
      if (updated) {
        setEvents((prev) => prev.map((evt) => (evt.id === rejectTargetId ? updated : evt)));
      }
      setRejectTargetId(null);
      setRejectionReason('');
      toast({
        title: 'Submission rejected',
        body: 'The rejection reason is now visible in the host’s My Hosted Events page.',
        tone: 'red',
      });
    } catch (err) {
      setRejectError(err?.message || 'Could not reject this event. Check admin permissions.');
    } finally {
      setRejectSubmitting(false);
    }
  };

  // Gate 1: Checking session / backend admin status
  if (authState === 'checking' || authLoading) {
    return (
      <PageCanvas maxWidth="1240px">
        <KineticCheckerboard tint="var(--purple)" />
        <div className="ae-gate" aria-live="polite">
          <Loader2 size={36} className="ae-spin" style={{ color: 'var(--blue)' }} />
          <span className="mono-label">Verifying Admin Access…</span>
          <p className="ae-gate__desc">
            Checking your Supabase session and backend authorization before loading the moderation queue.
          </p>
        </div>
      </PageCanvas>
    );
  }

  // Gate 2: Authenticated user is NOT an admin (enforced by backend)
  if (authState === 'forbidden') {
    return (
      <PageCanvas maxWidth="1240px">
        <KineticCheckerboard tint="var(--purple)" />
        <div className="ae-gate ae-gate--danger" role="alert">
          <Smiley size={48} mood="neutral" />
          <span className="ae-badge ae-badge--rejected">403 · Forbidden</span>
          <h1 className="ae-gate__title">Admin Access Required</h1>
          <p className="ae-gate__desc">
            Signed in as <strong>{user?.email}</strong>, which does not have backend admin permissions to moderate events.
          </p>
          <div className="ae-gate__actions">
            <Button
              variant="primary"
              icon={<LogOut size={15} />}
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? 'Signing out…' : 'Switch to Admin Account'}
            </Button>
            <Button variant="secondary" onClick={() => navigate('/events')}>
              Back to Public Events
            </Button>
          </div>
        </div>
      </PageCanvas>
    );
  }

  // Gate 3: Backend configuration / RPC error
  if (authState === 'error') {
    return (
      <PageCanvas maxWidth="1240px">
        <KineticCheckerboard tint="var(--purple)" />
        <div className="ae-gate ae-gate--danger" role="alert">
          <ShieldAlert size={40} style={{ color: 'var(--red)' }} />
          <span className="ae-badge ae-badge--rejected">Backend Check Failed</span>
          <h1 className="ae-gate__title">Unable to Verify Admin</h1>
          <p className="ae-gate__desc">{authError}</p>
          <div className="ae-gate__actions">
            <Button
              variant="primary"
              icon={<RotateCcw size={15} />}
              onClick={() => setAuthAttempt((n) => n + 1)}
            >
              Retry Check
            </Button>
            {user && (
              <Button
                variant="secondary"
                icon={<LogOut size={15} />}
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? 'Logging out…' : 'Log Out'}
              </Button>
            )}
          </div>
        </div>
      </PageCanvas>
    );
  }

  return (
    <PageCanvas maxWidth="1240px">
      <KineticCheckerboard tint="var(--purple)" />

      {/* ── Rejection Reason Modal ───────────────────────────── */}
      <AnimatePresence>
        {rejectTargetEvent && (
          <motion.div
            className="ae-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeRejectPrompt}
          >
            <motion.div
              className="ae-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ae-reject-title"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
            >
              <span className="mono-label" style={{ color: 'var(--red)' }}>Mandatory Feedback</span>
              <h2 id="ae-reject-title" className="ae-modal__title">
                Reject &ldquo;{rejectTargetEvent.title}&rdquo;?
              </h2>
              <p className="ae-modal__sub">
                Explain why this event cannot be published yet. The host will see this reason in My Hosted Events.
              </p>

              <form onSubmit={handleConfirmReject} noValidate>
                <label htmlFor="ae-reject-reason" className="ae-modal__label">
                  Rejection Reason <span style={{ color: 'var(--red)' }}>*</span>
                </label>
                <textarea
                  id="ae-reject-reason"
                  rows={4}
                  maxLength={1000}
                  className={`ae-modal__textarea ${rejectError ? 'ae-modal__textarea--error' : ''}`}
                  placeholder="e.g., Missing venue confirmation, invalid meeting link, or incomplete schedule details..."
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value);
                    if (rejectError) setRejectError('');
                  }}
                  disabled={rejectSubmitting}
                  autoFocus
                />
                {rejectError && <p className="ae-modal__error" role="alert">{rejectError}</p>}

                <div className="ae-modal__actions">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={closeRejectPrompt}
                    disabled={rejectSubmitting}
                  >
                    Cancel
                  </Button>
                  <button type="submit" className="ae-btn-reject" disabled={rejectSubmitting}>
                    {rejectSubmitting ? <Loader2 size={15} className="ae-spin" /> : <XCircle size={15} />}
                    {rejectSubmitting ? 'Rejecting…' : 'Confirm Rejection'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div variants={staggerContainer} initial="initial" animate="animate" className="ae-page">
        <PageHeader
          channel={4}
          name="Admin"
          title="Event"
          highlight="review."
          subtitle="Approve community event pitches to publish them publicly, or send a clear reason when an event needs changes."
          color="var(--blue)"
          highlightColor="var(--yellow)"
          pattern="grid"
          burst={`${counts.pending} pending`}
          burstColor="var(--pink)"
          art={<StickerStack items={['🛡️', '✅', '📋', '🎟️']} colors={['var(--paper)', 'var(--green)', 'var(--yellow)', 'var(--pink)']} />}
        >
          <button type="button" className="hero-btn hero-btn--light" onClick={() => navigate('/events')}>
            View Public Events <ArrowRight size={15} />
          </button>
          <button type="button" className="hero-btn" onClick={handleLogout} disabled={loggingOut}>
            <LogOut size={14} /> {loggingOut ? 'Logging out…' : 'Log Out'}
          </button>
        </PageHeader>

        {/* ── Stats Bar ──────────────────────────────────────── */}
        <motion.section className="ae-stats" variants={staggerItem} aria-label="Event submission counts">
          <div className="ae-stat-card ae-stat-card--blue">
            <span className="ae-stat-value display">{counts.total}</span>
            <span className="ae-stat-label mono-label">Total Events</span>
          </div>
          <div className="ae-stat-card ae-stat-card--yellow">
            <span className="ae-stat-value display">{counts.pending}</span>
            <span className="ae-stat-label mono-label">Pending Review</span>
          </div>
          <div className="ae-stat-card ae-stat-card--green">
            <span className="ae-stat-value display">{counts.approved}</span>
            <span className="ae-stat-label mono-label">Approved</span>
          </div>
          <div className="ae-stat-card ae-stat-card--pink">
            <span className="ae-stat-value display">{counts.rejected}</span>
            <span className="ae-stat-label mono-label">Rejected</span>
          </div>
        </motion.section>

        {/* ── Main Panel ─────────────────────────────────────── */}
        <motion.div className="ae-panel" variants={staggerItem}>
          <div className="ae-panel__top">
            <div className="ae-tabs" role="tablist" aria-label="Filter submissions by status">
              {[
                { id: 'pending', label: 'Pending', count: counts.pending, dot: 'var(--yellow)' },
                { id: 'approved', label: 'Approved', count: counts.approved, dot: 'var(--green)' },
                { id: 'rejected', label: 'Rejected', count: counts.rejected, dot: 'var(--pink)' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`ae-tab ${activeTab === tab.id ? 'ae-tab--active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <span className="ae-tab__dot" style={{ background: tab.dot }} aria-hidden="true" />
                  <span>{tab.label}</span>
                  <span className="ae-tab__count">{tab.count}</span>
                </button>
              ))}
            </div>

            <div className="ae-panel__controls">
              <div className="ae-reviewer-pill" title={user?.email}>
                <ShieldCheck size={14} style={{ color: 'var(--blue)' }} />
                <span>{user?.email || 'Admin'}</span>
              </div>
              <button
                type="button"
                className="ae-refresh-btn"
                onClick={() => loadEvents()}
                disabled={eventsLoading}
                aria-label="Refresh events"
              >
                <RefreshCw size={13} className={eventsLoading ? 'ae-spin' : ''} />
                {eventsLoading ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>
          </div>

          <div className="ae-search-row">
            <div className="ae-search-wrap">
              <span className="ae-search-icon" aria-hidden="true">
                <Search size={15} />
              </span>
              <input
                type="search"
                className="ae-search-input"
                placeholder={`Filter ${activeTab} events by title, host, category, or venue…`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Filter events"
              />
            </div>
            <span className="ae-result-count mono-label">
              Showing {tabEvents.length} {activeTab}
            </span>
          </div>

          {eventsError && (
            <div className="ae-error-banner" role="alert">
              <div className="ae-error-banner__msg">
                <AlertCircle size={16} />
                <span>{eventsError}</span>
              </div>
              <Button size="sm" variant="secondary" icon={<RotateCcw size={13} />} onClick={() => loadEvents()}>
                Retry
              </Button>
            </div>
          )}

          {eventsLoading && events.length === 0 ? (
            <div className="ae-loading" aria-live="polite">
              <Loader2 size={32} className="ae-spin" style={{ color: 'var(--blue)' }} />
              <span className="mono-label">Loading event submissions…</span>
            </div>
          ) : tabEvents.length === 0 ? (
            <div className="ae-empty">
              <Smiley size={48} mood="happy" />
              <h3>
                {searchQuery.trim()
                  ? `No ${activeTab} events match "${searchQuery.trim()}"`
                  : `No ${activeTab} submissions`}
              </h3>
              <p className="text-muted">
                {searchQuery.trim()
                  ? 'Try clearing your search filter to see all events in this tab.'
                  : activeTab === 'pending'
                    ? 'All caught up! New submissions from hosts will appear here for review.'
                    : `There are currently no ${activeTab} events.`}
              </p>
            </div>
          ) : (
            <div className="ae-workspace">
              {/* Left: Event List */}
              <div className="ae-list" role="list">
                {tabEvents.map((evt) => {
                  const isSelected = evt.id === selectedEvent?.id;
                  return (
                    <button
                      type="button"
                      key={evt.id}
                      role="listitem"
                      className={`ae-item sticker ${isSelected ? 'ae-item--selected' : ''}`}
                      onClick={() => handleSelectEvent(evt.id)}
                      aria-current={isSelected ? 'true' : undefined}
                    >
                      <img src={evt.image} alt={evt.title} className="ae-item__thumb" />
                      <div className="ae-item__body">
                        <div className="ae-item__top">
                          <span className="ae-item__cat mono-label">{evt.category}</span>
                          <span className={`ae-badge ae-badge--${evt.status}`}>{evt.status}</span>
                        </div>
                        <h3 className="ae-item__title">{evt.title}</h3>
                        <p className="ae-item__meta">
                          <span>{evt.date || 'Date TBD'}</span>
                          <span>·</span>
                          <span>{evt.hostName}</span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right: Event Details Preview */}
              {selectedEvent && (
                <aside ref={previewRef} className="ae-preview" aria-label="Event details preview">
                  <div className="ae-preview__img-wrap">
                    <img src={selectedEvent.image} alt={selectedEvent.title} className="ae-preview__img" />
                    <span className={`ae-badge ae-badge--lg ae-badge--${selectedEvent.status}`}>
                      {selectedEvent.status}
                    </span>
                  </div>

                  <div className="ae-preview__content">
                    <div className="ae-preview__kicker">
                      <span className="mono-label">{selectedEvent.category}</span>
                      <span className="ae-preview__submitted">
                        Submitted {formatDateStamp(selectedEvent.submittedAt)}
                      </span>
                    </div>

                    <h2 className="ae-preview__title">{selectedEvent.title}</h2>

                    <div className="ae-preview__meta">
                      <span><Calendar size={14} /> {selectedEvent.date || 'Date TBD'}</span>
                      <span><Clock size={14} /> {selectedEvent.time || 'Time TBD'}</span>
                      <span>
                        {selectedEvent.locationType === 'online' ? <Wifi size={14} /> : <MapPin size={14} />}
                        {selectedEvent.locationType === 'online' ? 'Online' : (selectedEvent.location || 'Venue TBD')}
                      </span>
                      {selectedEvent.maxParticipants && (
                        <span><Users size={14} /> Max {selectedEvent.maxParticipants}</span>
                      )}
                      <span><Sparkles size={14} /> {selectedEvent.communityName || 'General Event'}</span>
                    </div>

                    <div className="ae-preview__host">
                      <span className="mono-label text-muted">Host</span>
                      <strong>{selectedEvent.hostName}</strong>
                    </div>

                    <div className="ae-preview__desc-box">
                      <span className="mono-label text-muted">Event Details</span>
                      <p>{selectedEvent.fullDescription || selectedEvent.description}</p>
                    </div>

                    {(selectedEvent.meetingLink || selectedEvent.registrationLink) && (
                      <div className="ae-preview__links">
                        {selectedEvent.meetingLink && (
                          <a href={selectedEvent.meetingLink} target="_blank" rel="noopener noreferrer" className="ae-link-chip">
                            Meeting link <ExternalLink size={12} />
                          </a>
                        )}
                        {selectedEvent.registrationLink && (
                          <a href={selectedEvent.registrationLink} target="_blank" rel="noopener noreferrer" className="ae-link-chip">
                            Registration link <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    )}

                    {selectedEvent.status === 'rejected' && selectedEvent.rejectionReason && (
                      <div className="ae-rejection-box">
                        <div className="ae-rejection-box__head">
                          <AlertCircle size={15} />
                          <span>Rejection Reason</span>
                        </div>
                        <p>{selectedEvent.rejectionReason}</p>
                      </div>
                    )}

                    <div className="ae-preview__actions">
                      {selectedEvent.status !== 'approved' && (
                        <button
                          type="button"
                          className="ae-btn-approve"
                          disabled={moderatingId === selectedEvent.id}
                          onClick={(e) => handleApprove(selectedEvent.id, e.currentTarget)}
                        >
                          {moderatingId === selectedEvent.id ? (
                            <Loader2 size={16} className="ae-spin" />
                          ) : (
                            <CheckCircle2 size={16} />
                          )}
                          {moderatingId === selectedEvent.id ? 'Approving…' : 'Approve & Publish'}
                        </button>
                      )}
                      {selectedEvent.status !== 'rejected' && (
                        <button
                          type="button"
                          className="ae-btn-reject"
                          disabled={moderatingId === selectedEvent.id}
                          onClick={() => openRejectPrompt(selectedEvent.id)}
                        >
                          <XCircle size={16} />
                          Reject
                        </button>
                      )}
                      {selectedEvent.status === 'approved' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          iconRight={<ArrowRight size={14} />}
                          onClick={() => navigate(`/events?event=${selectedEvent.id}`)}
                        >
                          View on Events Page
                        </Button>
                      )}
                    </div>
                  </div>
                </aside>
              )}
            </div>
          )}
        </motion.div>
      </motion.div>
    </PageCanvas>
  );
}
