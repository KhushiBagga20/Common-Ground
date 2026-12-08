import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar, Clock, MapPin, Wifi, Users, CheckCircle2, XCircle,
  ExternalLink, Sparkles, ArrowRight, ShieldCheck, AlertCircle, LogOut,
} from 'lucide-react';
import PageCanvas from '../components/layout/PageCanvas';
import PageHeader from '../components/common/PageHeader';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import StickerStack from '../components/common/StickerStack';
import Button from '../components/common/Button';
import Smiley from '../components/common/Smiley';
import {
  useAllEvents,
  getPendingEvents,
  getEvents as getApprovedEvents,
  getRejectedEvents,
  getEventCounts,
  approveEvent,
  rejectEvent,
} from '../services/eventService';
import { celebrate } from '../lib/celebrate';
import { toast } from '../lib/toast';
import { staggerContainer, staggerItem } from '../animations/variants';
import './AdminEvents.css';

const ADMIN_REVIEWER_KEY = 'cg-admin-reviewer-email';

function formatSubmittedAt(iso) {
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
  const allEvents = useAllEvents();
  const [activeTab, setActiveTab] = useState('pending');
  const [selectedId, setSelectedId] = useState(null);

  // Rejection dialog / inline prompt state
  const [rejectTargetId, setRejectTargetId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  const reviewerEmail = useMemo(() => {
    try {
      return sessionStorage.getItem(ADMIN_REVIEWER_KEY) || 'Admin Reviewer';
    } catch {
      return 'Admin Reviewer';
    }
  }, []);

  const counts = useMemo(() => getEventCounts(allEvents), [allEvents]);
  const pendingEvents = useMemo(() => getPendingEvents(allEvents), [allEvents]);
  const approvedEvents = useMemo(() => getApprovedEvents(allEvents), [allEvents]);
  const rejectedEvents = useMemo(() => getRejectedEvents(allEvents), [allEvents]);

  const tabEvents = useMemo(() => {
    if (activeTab === 'pending') return pendingEvents;
    if (activeTab === 'approved') return approvedEvents;
    return rejectedEvents;
  }, [activeTab, pendingEvents, approvedEvents, rejectedEvents]);

  // Keep a valid event selected for preview whenever tab or events change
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
    () => allEvents.find((e) => e.id === selectedId) ?? null,
    [allEvents, selectedId]
  );

  const rejectTargetEvent = useMemo(
    () => allEvents.find((e) => e.id === rejectTargetId) ?? null,
    [allEvents, rejectTargetId]
  );

  const handleApprove = (eventId, el) => {
    const updated = approveEvent(eventId);
    if (!updated) return;
    if (el) celebrate(el, { count: 16 });
    toast({
      title: 'Event approved & published 🎉',
      body: `"${updated.title}" is now live on the Events page.`,
      tone: 'green',
    });
  };

  const openRejectPrompt = (eventId) => {
    setRejectTargetId(eventId);
    setRejectionReason('');
    setRejectError('');
  };

  const closeRejectPrompt = () => {
    setRejectTargetId(null);
    setRejectionReason('');
    setRejectError('');
  };

  const handleConfirmReject = (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      setRejectError('Please provide a clear rejection reason for the event host.');
      return;
    }
    const updated = rejectEvent(rejectTargetId, rejectionReason);
    closeRejectPrompt();
    if (updated) {
      toast({
        title: 'Submission rejected',
        body: 'The rejection reason is now visible to the host.',
        tone: 'red',
      });
    }
  };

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
                Tell the host why this submission could not be approved so they can fix it and resubmit.
              </p>

              <form onSubmit={handleConfirmReject}>
                <label htmlFor="ae-reject-reason" className="ae-modal__label">
                  Rejection Reason <span style={{ color: 'var(--red)' }}>*</span>
                </label>
                <textarea
                  id="ae-reject-reason"
                  rows={4}
                  className={`ae-modal__textarea ${rejectError ? 'ae-modal__textarea--error' : ''}`}
                  placeholder="e.g., Missing venue confirmation, unclear meeting link, or outside campus guidelines..."
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value);
                    if (rejectError) setRejectError('');
                  }}
                  autoFocus
                />
                {rejectError && <p className="ae-modal__error" role="alert">{rejectError}</p>}

                <div className="ae-modal__actions">
                  <Button variant="secondary" size="sm" onClick={closeRejectPrompt}>
                    Cancel
                  </Button>
                  <button type="submit" className="ae-btn-reject">
                    <XCircle size={15} />
                    Confirm Rejection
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
          subtitle="Approve community events to publish them publicly, or send clear feedback when an event needs changes."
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
          <button type="button" className="hero-btn" onClick={() => navigate('/admin/login')}>
            <LogOut size={14} /> Switch Reviewer ({reviewerEmail})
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
                { id: 'rejected', label: 'Rejected', count: counts.rejected, dot: 'var(--red)' },
              ].map((tab) => (
                <button
                  key={tab.id}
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

            <div className="ae-reviewer-pill">
              <ShieldCheck size={14} />
              <span>{reviewerEmail}</span>
            </div>
          </div>

          {tabEvents.length === 0 ? (
            <div className="ae-empty">
              <Smiley size={48} mood="happy" />
              <h3>No {activeTab} submissions</h3>
              <p className="text-muted">
                {activeTab === 'pending'
                  ? 'All caught up! New submissions from hosts will show up here for approval.'
                  : `There are currently no ${activeTab} events in the queue.`}
              </p>
            </div>
          ) : (
            <div className="ae-workspace">
              {/* Left: Event List */}
              <div className="ae-list" role="list">
                {tabEvents.map((evt) => {
                  const isSelected = evt.id === selectedEvent?.id;
                  return (
                    <article
                      key={evt.id}
                      role="listitem"
                      className={`ae-item sticker ${isSelected ? 'ae-item--selected' : ''}`}
                      onClick={() => setSelectedId(evt.id)}
                    >
                      <img src={evt.image} alt={evt.title} className="ae-item__thumb" />
                      <div className="ae-item__body">
                        <div className="ae-item__top">
                          <span className="ae-item__cat mono-label">{evt.category}</span>
                          <span className={`ae-badge ae-badge--${evt.status}`}>{evt.status}</span>
                        </div>
                        <h3 className="ae-item__title">{evt.title}</h3>
                        <p className="ae-item__meta">
                          <span>{evt.date}</span>
                          <span>·</span>
                          <span>{evt.hostName}</span>
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Right: Event Details Preview */}
              {selectedEvent && (
                <aside className="ae-preview" aria-label="Event details preview">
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
                        Submitted {formatSubmittedAt(selectedEvent.submittedAt)}
                      </span>
                    </div>

                    <h2 className="ae-preview__title">{selectedEvent.title}</h2>

                    <div className="ae-preview__meta">
                      <span><Calendar size={14} /> {selectedEvent.date}</span>
                      <span><Clock size={14} /> {selectedEvent.time}</span>
                      <span>
                        {selectedEvent.locationType === 'online' ? <Wifi size={14} /> : <MapPin size={14} />}
                        {selectedEvent.locationType === 'online' ? 'Online' : selectedEvent.location}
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
                      <p>{selectedEvent.fullDescription ?? selectedEvent.description}</p>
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
                          onClick={(e) => handleApprove(selectedEvent.id, e.currentTarget)}
                        >
                          <CheckCircle2 size={16} />
                          Approve &amp; Publish
                        </button>
                      )}
                      {selectedEvent.status !== 'rejected' && (
                        <button
                          type="button"
                          className="ae-btn-reject"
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
