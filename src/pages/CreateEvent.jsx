import { useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Calendar, Clock, MapPin, Wifi, Users, ImagePlus,
  X, Send, Link2, Sparkles, CheckCircle2, ArrowRight,
} from 'lucide-react';
import PageCanvas from '../components/layout/PageCanvas';
import PageHeader from '../components/common/PageHeader';
import KineticCheckerboard from '../components/common/KineticCheckerboard';
import StickerStack from '../components/common/StickerStack';
import Stamp from '../components/common/Stamp';
import Smiley from '../components/common/Smiley';
import Button from '../components/common/Button';
import { categories, eventImages } from '../data/events';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../hooks/useProfile';
import { shrinkImage, blobToDataUrl } from '../lib/images';
import { celebrate } from '../lib/celebrate';
import { toast } from '../lib/toast';
import {
  createEvent,
  formatEventDateLabel,
  formatTimeRange,
} from '../services/eventService';
import { staggerContainer, staggerItem } from '../animations/variants';
import './CreateEvent.css';

const CATEGORY_OPTIONS = categories.filter((c) => c.value !== 'all');

const CATEGORY_COLORS = {
  Workshop: 'var(--yellow)',
  Meetup: 'var(--green)',
  Online: 'var(--blue)',
  Local: 'var(--pink)',
  Music: 'var(--purple)',
  Art: 'var(--orange)',
  Dance: 'var(--red)',
  Craft: 'var(--green)',
};

const CATEGORY_FALLBACK_ART = {
  Workshop: eventImages.pottery,
  Meetup: eventImages.photography,
  Online: eventImages.aiml,
  Local: eventImages.film,
  Music: eventImages.guitar,
  Art: eventImages.drawing,
  Dance: eventImages.running,
  Craft: eventImages.pottery,
};

function isValidUrl(value) {
  if (!value?.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function CreateEvent() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const { communities, me } = useAppData();
  const { configured, user, openSignIn } = useAuth();
  const { profile } = useProfile();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Workshop');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [locationType, setLocationType] = useState('in-person'); // 'in-person' | 'online'
  const [location, setLocation] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [maxParticipants, setMaxParticipants] = useState('25');
  const [posterPreview, setPosterPreview] = useState(null); // { dataUrl, name }
  const [registrationLink, setRegistrationLink] = useState('');
  const [communityId, setCommunityId] = useState('');

  const [errors, setErrors] = useState({});
  const [processingImage, setProcessingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedEvent, setSubmittedEvent] = useState(null);

  const selectedCommunity = useMemo(
    () => communities.find((c) => c.id === communityId) ?? null,
    [communities, communityId]
  );

  const clearError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handlePosterSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({ ...prev, poster: 'Please choose an image file (JPG, PNG, WebP, or GIF).' }));
      return;
    }
    setProcessingImage(true);
    clearError('poster');
    try {
      const shrunk = await shrinkImage(file, 960, 0.82);
      const dataUrl = await blobToDataUrl(shrunk);
      setPosterPreview({ dataUrl, name: file.name });
    } catch (err) {
      setErrors((prev) => ({ ...prev, poster: err.message || 'Could not process poster image.' }));
    } finally {
      setProcessingImage(false);
    }
  };

  const validate = () => {
    const next = {};

    if (!title.trim() || title.trim().length < 3) {
      next.title = 'Enter an event title (at least 3 characters).';
    }
    if (!description.trim() || description.trim().length < 10) {
      next.description = 'Add a short description (at least 10 characters) so people know what to expect.';
    }
    if (!category) {
      next.category = 'Pick a category for your event.';
    }
    if (!date) {
      next.date = 'Choose an event date.';
    }
    if (!startTime) {
      next.startTime = 'Choose a start time.';
    }
    if (startTime && endTime && endTime <= startTime) {
      next.endTime = 'End time must be after the start time.';
    }
    if (locationType === 'in-person' && !location.trim()) {
      next.location = 'Enter a venue or neighborhood for in-person events.';
    }
    if (locationType === 'online') {
      if (!meetingLink.trim()) {
        next.meetingLink = 'Provide a meeting link for online events.';
      } else if (!isValidUrl(meetingLink)) {
        next.meetingLink = 'Enter a valid URL starting with https:// or http://.';
      }
    }
    const maxNum = Number(maxParticipants);
    if (!maxParticipants || Number.isNaN(maxNum) || !Number.isInteger(maxNum) || maxNum < 1 || maxNum > 5000) {
      next.maxParticipants = 'Enter a whole number between 1 and 5000.';
    }
    if (registrationLink.trim() && !isValidUrl(registrationLink)) {
      next.registrationLink = 'Enter a valid URL starting with https:// or http://.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || processingImage) return;
    if (configured && !user) {
      openSignIn('Sign in to submit an event for admin approval.');
      return;
    }
    if (!validate()) {
      toast({ title: 'Check the highlighted fields', body: 'Please fix the form errors before submitting.', tone: 'red' });
      return;
    }

    const triggerEl = e.currentTarget;
    setSubmitting(true);
    try {
      const created = await createEvent({
        title,
        description,
        category,
        date,
        startTime,
        endTime,
        locationType,
        location,
        meetingLink,
        maxParticipants: Number(maxParticipants),
        posterDataUrl: posterPreview?.dataUrl ?? null,
        registrationLink: registrationLink.trim() || null,
        communityId: selectedCommunity?.id ?? null,
        communityName: selectedCommunity?.name ?? 'General Event',
        hostId: me ?? 'me',
        hostName: profile?.name ? `${profile.name} · CommonGround Member` : 'You · CommonGround Member',
      });

      setSubmittedEvent(created);
      celebrate(triggerEl, { count: 24 });
      toast({
        title: 'Event submitted for approval ✨',
        body: 'An admin will review it before it appears on Events.',
        tone: 'yellow',
      });
    } catch (err) {
      toast({
        title: 'Could not submit event',
        body: err?.message || 'Please check your details and try again.',
        tone: 'red',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setTitle('');
    setDescription('');
    setCategory('Workshop');
    setDate('');
    setStartTime('');
    setEndTime('');
    setLocationType('in-person');
    setLocation('');
    setMeetingLink('');
    setMaxParticipants('25');
    setPosterPreview(null);
    setRegistrationLink('');
    setCommunityId('');
    setErrors({});
    setSubmittedEvent(null);
  };

  /* ── Preview values ── */
  const previewDate = date ? formatEventDateLabel(date) : 'Sat, 21 Jun 2025';
  const previewTime = startTime ? formatTimeRange(startTime, endTime) : '4:00 PM – 6:00 PM';
  const previewImage = posterPreview?.dataUrl || CATEGORY_FALLBACK_ART[category] || eventImages.pottery;
  const previewAccent = CATEGORY_COLORS[category] || 'var(--yellow)';

  if (submittedEvent) {
    return (
      <PageCanvas maxWidth="960px">
        <KineticCheckerboard tint="var(--purple)" />
        <motion.div
          className="ce-success sticker"
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <motion.div
            initial={{ scale: 1.7, rotate: -24, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 480, damping: 20, delay: 0.1 }}
          >
            <Stamp text="Submitted · Pending Review" center="WAIT" color="var(--blue)" size={128} />
          </motion.div>

          <Smiley size={48} mood="happy" />

          <span className="ce-status-pill ce-status-pill--pending">
            <Clock size={13} />
            Awaiting Admin Approval
          </span>

          <h1 className="display ce-success__title">
            Event <span className="outline-word" style={{ '--outline-fill': 'var(--yellow)' }}>submitted!</span>
          </h1>

          <p className="ce-success__desc">
            <strong>{submittedEvent.title}</strong> has been saved with status <strong>Pending</strong>. Once an admin
            reviews and approves it, it will be published on the public Events page automatically.
          </p>

          <div className="ce-success__summary">
            <span><Calendar size={14} /> {submittedEvent.date}</span>
            <span><Clock size={14} /> {submittedEvent.time}</span>
            <span>
              {submittedEvent.locationType === 'online' ? <Wifi size={14} /> : <MapPin size={14} />}
              {submittedEvent.locationType === 'online' ? 'Online Event' : submittedEvent.location}
            </span>
            <span><Sparkles size={14} /> {submittedEvent.communityName}</span>
          </div>

          <div className="ce-success__actions">
            <Button
              variant="primary"
              icon={<CheckCircle2 size={16} />}
              onClick={() => navigate('/profile/my-events')}
            >
              View My Hosted Events
            </Button>
            <Button
              variant="accent"
              accent="var(--yellow)"
              onClick={handleResetForm}
            >
              Submit Another Event
            </Button>
            <Button
              variant="secondary"
              iconRight={<ArrowRight size={15} />}
              onClick={() => navigate('/events')}
            >
              Back to Events
            </Button>
          </div>
        </motion.div>
      </PageCanvas>
    );
  }

  return (
    <PageCanvas maxWidth="1200px">
      <KineticCheckerboard tint="var(--purple)" />

      <motion.div variants={staggerContainer} initial="initial" animate="animate">
        <PageHeader
          channel={2}
          name="Host Event"
          title="Host"
          highlight="an event."
          subtitle="Pitch a workshop, meetup, or online hangout for your community. Submissions go to an admin for quick approval before going live."
          color="var(--blue)"
          highlightColor="var(--yellow)"
          pattern="rings"
          burst="Pending"
          burstColor="var(--pink)"
          art={<StickerStack items={['🎟️', '✨', '🗓️', '🎉']} colors={['var(--paper)', 'var(--yellow)', 'var(--pink)', 'var(--green)']} />}
        />

        <div className="ce-two-col">
          {/* ── LEFT: Submission Form ─────────────────────────── */}
          <motion.form className="ce-form-card" variants={staggerItem} onSubmit={handleSubmit} noValidate>
            <div className="ce-form-accent" aria-hidden="true" />

            <div className="ce-form-top">
              <button type="button" className="ce-back-btn" onClick={() => navigate('/events')}>
                <ArrowLeft size={16} />
                <span>Back to Events</span>
              </button>
              <button type="button" className="ce-my-events-link" onClick={() => navigate('/profile/my-events')}>
                My Hosted Events →
              </button>
            </div>

            {configured && !user && (
              <div
                role="status"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '10px 14px',
                  marginBottom: 'var(--space-md)',
                  borderRadius: 'var(--radius-md)',
                  border: '2px solid var(--border)',
                  background: 'color-mix(in srgb, var(--yellow) 26%, var(--surface))',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 700,
                }}
              >
                <span>Sign in with your CommonGround account to submit an event for admin approval.</span>
                <Button size="sm" variant="primary" onClick={() => openSignIn('Sign in to submit an event.')}>
                  Log in
                </Button>
              </div>
            )}

            {/* Event Title */}
            <div className="ce-field">
              <label htmlFor="ce-title" className="ce-label">
                Event Title <span className="ce-req">*</span>
              </label>
              <input
                id="ce-title"
                type="text"
                className={`ce-input ${errors.title ? 'ce-input--error' : ''}`}
                placeholder="e.g., Sunset Sketching Walk at Sukhna Lake 🎨"
                maxLength={120}
                value={title}
                onChange={(e) => { setTitle(e.target.value); clearError('title'); }}
                aria-invalid={Boolean(errors.title)}
              />
              {errors.title && <p className="ce-error" role="alert">{errors.title}</p>}
            </div>

            {/* Event Description */}
            <div className="ce-field">
              <label htmlFor="ce-desc" className="ce-label">
                Description <span className="ce-req">*</span>
              </label>
              <textarea
                id="ce-desc"
                rows={4}
                className={`ce-textarea ${errors.description ? 'ce-input--error' : ''}`}
                placeholder="What will people do? Mention skill level, what to bring, and the vibe."
                maxLength={800}
                value={description}
                onChange={(e) => { setDescription(e.target.value); clearError('description'); }}
                aria-invalid={Boolean(errors.description)}
              />
              <div className="ce-field-foot">
                {errors.description ? <p className="ce-error" role="alert">{errors.description}</p> : <span />}
                <span className="ce-count">{description.length} / 800</span>
              </div>
            </div>

            {/* Category */}
            <div className="ce-field">
              <span className="ce-label">
                Category <span className="ce-req">*</span>
              </span>
              <div className="ce-category-grid" role="radiogroup" aria-label="Event category">
                {CATEGORY_OPTIONS.map((cat) => {
                  const active = category === cat.value;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`ce-cat-pill ${active ? 'ce-cat-pill--active' : ''}`}
                      style={{ '--cat-accent': CATEGORY_COLORS[cat.value] ?? 'var(--yellow)' }}
                      onClick={() => { setCategory(cat.value); clearError('category'); }}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
              {errors.category && <p className="ce-error" role="alert">{errors.category}</p>}
            </div>

            {/* Date & Time */}
            <div className="ce-row-3">
              <div className="ce-field">
                <label htmlFor="ce-date" className="ce-label">
                  Date <span className="ce-req">*</span>
                </label>
                <input
                  id="ce-date"
                  type="date"
                  className={`ce-input ${errors.date ? 'ce-input--error' : ''}`}
                  value={date}
                  onChange={(e) => { setDate(e.target.value); clearError('date'); }}
                  aria-invalid={Boolean(errors.date)}
                />
                {errors.date && <p className="ce-error" role="alert">{errors.date}</p>}
              </div>

              <div className="ce-field">
                <label htmlFor="ce-start-time" className="ce-label">
                  Start Time <span className="ce-req">*</span>
                </label>
                <input
                  id="ce-start-time"
                  type="time"
                  className={`ce-input ${errors.startTime ? 'ce-input--error' : ''}`}
                  value={startTime}
                  onChange={(e) => { setStartTime(e.target.value); clearError('startTime'); }}
                  aria-invalid={Boolean(errors.startTime)}
                />
                {errors.startTime && <p className="ce-error" role="alert">{errors.startTime}</p>}
              </div>

              <div className="ce-field">
                <label htmlFor="ce-end-time" className="ce-label">
                  End Time <span className="ce-opt">(optional)</span>
                </label>
                <input
                  id="ce-end-time"
                  type="time"
                  className={`ce-input ${errors.endTime ? 'ce-input--error' : ''}`}
                  value={endTime}
                  onChange={(e) => { setEndTime(e.target.value); clearError('endTime'); }}
                  aria-invalid={Boolean(errors.endTime)}
                />
                {errors.endTime && <p className="ce-error" role="alert">{errors.endTime}</p>}
              </div>
            </div>

            {/* Online / Offline Event Type */}
            <div className="ce-field">
              <span className="ce-label">
                Event Format <span className="ce-req">*</span>
              </span>
              <div className="ce-format-toggle" role="radiogroup" aria-label="Event format">
                <button
                  type="button"
                  role="radio"
                  aria-checked={locationType === 'in-person'}
                  className={`ce-format-btn ${locationType === 'in-person' ? 'ce-format-btn--active' : ''}`}
                  onClick={() => {
                    setLocationType('in-person');
                    clearError('meetingLink');
                  }}
                >
                  <MapPin size={16} />
                  <span>Offline / In-person</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={locationType === 'online'}
                  className={`ce-format-btn ${locationType === 'online' ? 'ce-format-btn--active' : ''}`}
                  onClick={() => {
                    setLocationType('online');
                    clearError('location');
                  }}
                >
                  <Wifi size={16} />
                  <span>Online Session</span>
                </button>
              </div>
            </div>

            {/* Location OR Meeting Link */}
            <div className="ce-row-2">
              {locationType === 'in-person' ? (
                <div className="ce-field">
                  <label htmlFor="ce-location" className="ce-label">
                    Venue / Location <span className="ce-req">*</span>
                  </label>
                  <input
                    id="ce-location"
                    type="text"
                    className={`ce-input ${errors.location ? 'ce-input--error' : ''}`}
                    placeholder="e.g., Sector 17 Plaza, Chandigarh"
                    value={location}
                    onChange={(e) => { setLocation(e.target.value); clearError('location'); }}
                    aria-invalid={Boolean(errors.location)}
                  />
                  {errors.location && <p className="ce-error" role="alert">{errors.location}</p>}
                </div>
              ) : (
                <div className="ce-field">
                  <label htmlFor="ce-meeting-link" className="ce-label">
                    Meeting Link <span className="ce-req">*</span>
                  </label>
                  <input
                    id="ce-meeting-link"
                    type="url"
                    className={`ce-input ${errors.meetingLink ? 'ce-input--error' : ''}`}
                    placeholder="https://meet.google.com/abc-defg-hij"
                    value={meetingLink}
                    onChange={(e) => { setMeetingLink(e.target.value); clearError('meetingLink'); }}
                    aria-invalid={Boolean(errors.meetingLink)}
                  />
                  {errors.meetingLink && <p className="ce-error" role="alert">{errors.meetingLink}</p>}
                </div>
              )}

              {/* Max Participants */}
              <div className="ce-field">
                <label htmlFor="ce-max" className="ce-label">
                  Maximum Participants <span className="ce-req">*</span>
                </label>
                <div className="ce-input-icon-wrap">
                  <Users size={15} className="ce-input-icon" aria-hidden="true" />
                  <input
                    id="ce-max"
                    type="number"
                    min="1"
                    max="5000"
                    className={`ce-input ce-input--with-icon ${errors.maxParticipants ? 'ce-input--error' : ''}`}
                    placeholder="25"
                    value={maxParticipants}
                    onChange={(e) => { setMaxParticipants(e.target.value); clearError('maxParticipants'); }}
                    aria-invalid={Boolean(errors.maxParticipants)}
                  />
                </div>
                {errors.maxParticipants && <p className="ce-error" role="alert">{errors.maxParticipants}</p>}
              </div>
            </div>

            {/* Community Association + Optional Registration Link */}
            <div className="ce-row-2">
              <div className="ce-field">
                <label htmlFor="ce-community" className="ce-label">
                  Community Association <span className="ce-opt">(optional)</span>
                </label>
                <select
                  id="ce-community"
                  className="ce-select"
                  value={communityId}
                  onChange={(e) => setCommunityId(e.target.value)}
                >
                  <option value="">General Event (Open to everyone)</option>
                  {communities.map((comm) => (
                    <option key={comm.id} value={comm.id}>
                      {comm.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ce-field">
                <label htmlFor="ce-reg-link" className="ce-label">
                  Registration Link <span className="ce-opt">(optional)</span>
                </label>
                <div className="ce-input-icon-wrap">
                  <Link2 size={15} className="ce-input-icon" aria-hidden="true" />
                  <input
                    id="ce-reg-link"
                    type="url"
                    className={`ce-input ce-input--with-icon ${errors.registrationLink ? 'ce-input--error' : ''}`}
                    placeholder="https://lu.ma/your-event"
                    value={registrationLink}
                    onChange={(e) => { setRegistrationLink(e.target.value); clearError('registrationLink'); }}
                    aria-invalid={Boolean(errors.registrationLink)}
                  />
                </div>
                {errors.registrationLink && <p className="ce-error" role="alert">{errors.registrationLink}</p>}
              </div>
            </div>

            {/* Event Poster Upload with Preview */}
            <div className="ce-field">
              <span className="ce-label">
                Event Poster <span className="ce-opt">(optional · defaults to category artwork)</span>
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={handlePosterSelect}
                aria-label="Upload event poster"
              />

              {posterPreview ? (
                <div className="ce-poster-preview">
                  <img src={posterPreview.dataUrl} alt="Event poster preview" className="ce-poster-preview__img" />
                  <div className="ce-poster-preview__bar">
                    <span className="ce-poster-preview__name">{posterPreview.name}</span>
                    <div className="ce-poster-preview__btns">
                      <button
                        type="button"
                        className="ce-poster-btn"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        className="ce-poster-btn ce-poster-btn--remove"
                        onClick={() => setPosterPreview(null)}
                      >
                        <X size={13} /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="ce-upload-zone"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processingImage}
                >
                  <ImagePlus size={22} />
                  <span className="ce-upload-zone__title">
                    {processingImage ? 'Preparing poster preview…' : 'Upload an event poster'}
                  </span>
                  <span className="ce-upload-zone__sub">
                    JPG, PNG, or WebP · Live preview appears immediately
                  </span>
                </button>
              )}
              {errors.poster && <p className="ce-error" role="alert">{errors.poster}</p>}
            </div>

            {/* Submit Bar */}
            <div className="ce-submit-row">
              <p className="ce-submit-note mono-label">
                Status on submit: <span>Pending Admin Review</span>
              </p>
              <motion.button
                type="submit"
                className="ce-submit-btn"
                disabled={submitting || processingImage}
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              >
                <Send size={16} />
                {submitting ? 'Submitting…' : 'Submit for Approval'}
              </motion.button>
            </div>
          </motion.form>

          {/* ── RIGHT: Live Event Card Preview ────────────────── */}
          <motion.aside className="ce-preview-card" variants={staggerItem}>
            <span className="mono-label text-muted">Live Card Preview</span>
            <h2 className="ce-preview-heading">How it will look ✨</h2>

            <div className="ce-preview-ticket sticker" style={{ '--card-accent': previewAccent }}>
              <div className="ce-preview-ticket__img-wrap">
                <img src={previewImage} alt="Preview poster" className="ce-preview-ticket__img" />
                <span className="ce-preview-ticket__badge">Pending</span>
              </div>

              <div className="ce-preview-ticket__body">
                <span className="ce-preview-ticket__cat" style={{ color: previewAccent }}>
                  {category}
                </span>
                <h3 className="ce-preview-ticket__title">
                  {title.trim() || 'Your Event Title Here'}
                </h3>

                <div className="ce-preview-ticket__meta">
                  <span><Calendar size={12} /> {previewDate}</span>
                  <span><Clock size={12} /> {previewTime}</span>
                  {locationType === 'online' ? (
                    <span className="ce-preview-online"><Wifi size={10} /> Online</span>
                  ) : (
                    <span><MapPin size={12} /> {location.trim() || 'Venue TBD'}</span>
                  )}
                </div>

                <p className="ce-preview-ticket__desc">
                  {description.trim() || 'Your event description will appear here so community members know what to expect.'}
                </p>

                <div className="ce-preview-ticket__tags">
                  <span className="ce-preview-tag">
                    <Sparkles size={11} />
                    {selectedCommunity ? selectedCommunity.name : 'General Event'}
                  </span>
                  <span className="ce-preview-tag">
                    <Users size={11} />
                    Max {maxParticipants || '—'} spots
                  </span>
                </div>
              </div>
            </div>

            <div className="ce-workflow-box">
              <span className="mono-label">Approval Flow</span>
              <ol className="ce-workflow-steps">
                <li><strong>1. Submit:</strong> Saved immediately with <code>pending</code> status.</li>
                <li><strong>2. Review:</strong> Admins inspect details in the Admin Dashboard.</li>
                <li><strong>3. Publish:</strong> Approved events go live on Events right away.</li>
              </ol>
            </div>
          </motion.aside>
        </div>
      </motion.div>
    </PageCanvas>
  );
}
