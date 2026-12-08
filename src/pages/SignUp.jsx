import { useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import { hobbies } from '../data/hobbies';
import {
  AVAILABILITY_OPTIONS, EXPERIENCE_OPTIONS, FORMAT_OPTIONS, LOOKING_FOR_OPTIONS, WORKSHOP_OPTIONS,
  MAX_AGE, MIN_AGE, MIN_PASSWORD,
} from '../data/signup';
import { authMessage } from '../lib/authErrors';
import { celebrate } from '../lib/celebrate';
import { toast } from '../lib/toast';
import Smiley from '../components/common/Smiley';
import AuthShell from '../components/auth/AuthShell';
import Choices from '../components/auth/Choices';
import './SignUp.css';

const STEPS = [
  { id: 'you', label: 'You', title: 'First, the basics', blurb: 'This is how people will find and recognise you.' },
  { id: 'hobbies', label: 'Hobbies', title: 'What are you into?', blurb: 'Pick as many as you like. We use these to find your people.' },
  { id: 'events', label: 'Events', title: 'Workshops & meetups', blurb: 'So we can show you the right things, at the right times.' },
  { id: 'about', label: 'About', title: 'A little more about you', blurb: 'All optional. You can change any of it later.' },
];

// Steps slide in from the side you're heading towards
const slide = {
  enter: (dir) => ({ opacity: 0, x: dir * 28 }),
  center: { opacity: 1, x: 0 },
  exit: (dir) => ({ opacity: 0, x: dir * -28 }),
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(step, form) {
  const errors = {};
  if (step === 0) {
    if (!form.name.trim()) errors.name = 'What should we call you?';
    if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Enter an email address like you@example.com.';
    if (form.password.length < MIN_PASSWORD) errors.password = `Use at least ${MIN_PASSWORD} characters.`;
    const age = Number(form.age);
    if (!form.age || !Number.isInteger(age)) errors.age = 'Enter your age in years.';
    else if (age < MIN_AGE) errors.age = `CommonGround is for people aged ${MIN_AGE} and up.`;
    else if (age > MAX_AGE) errors.age = 'Double-check that number.';
  }
  if (step === 1 && form.interests.length === 0) errors.interests = 'Pick at least one hobby. You can change these any time.';
  if (step === 2 && !form.wantsWorkshops) errors.wantsWorkshops = 'Let us know either way.';
  return errors;
}

/* ── Small form pieces ───────────────────────────────── */

function Field({ label, hint, error, children, id }) {
  return (
    <div className={`su-field ${error ? 'su-field--error' : ''}`}>
      <label className="su-field__label" htmlFor={id}>{label}</label>
      {children}
      {error ? <p className="su-field__error" id={`${id}-msg`} role="alert">{error}</p>
        : hint && <p className="su-field__hint" id={`${id}-msg`}>{hint}</p>}
    </div>
  );
}

/* ── Page ─────────────────────────────────────────────── */

export default function SignUp() {
  const navigate = useNavigate();
  const { configured, user, loading, signUp, resendConfirmation } = useAuth();
  const { interests: pickedOnDiscover } = useAppData();
  const uid = useId();
  const headingRef = useRef(null);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('editing'); // editing | submitting | confirm-email | resent
  const [submitError, setSubmitError] = useState('');
  const [form, setForm] = useState(() => ({
    name: '', email: '', password: '', age: '',
    interests: pickedOnDiscover.filter(id => hobbies.some(h => h.id === id)),
    wantsWorkshops: '', eventFormats: [], availability: [], experience: '',
    lookingFor: [], location: '', role: '', bio: '', emailUpdates: false,
  }));

  const set = (key) => (value) => {
    setForm(f => ({ ...f, [key]: value }));
    setErrors(e => (e[key] ? { ...e, [key]: undefined } : e));
  };
  const setText = (key) => (e) => set(key)(e.target.value);

  const go = (next) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    setSubmitError('');
  };

  const submit = async () => {
    setStatus('submitting');
    setSubmitError('');
    try {
      const result = await signUp({
        email: form.email.trim(),
        password: form.password,
        details: {
          name: form.name.trim(),
          age: Number(form.age),
          interests: form.interests,
          wants_workshops: form.wantsWorkshops,
          event_formats: form.eventFormats,
          availability: form.availability,
          experience: form.experience || null,
          looking_for: form.lookingFor,
          location: form.location.trim(),
          role: form.role.trim(),
          bio: form.bio.trim(),
          email_updates: form.emailUpdates,
        },
      });
      if (result === 'confirm-email') {
        setStatus('confirm-email');
        return;
      }
      celebrate({ x: window.innerWidth / 2, y: window.innerHeight / 3 }, { count: 28 });
      toast({ title: `Welcome to CommonGround, ${form.name.trim().split(/\s+/)[0]} 🌻`, body: 'Your account is ready.', tone: 'green' });
      navigate('/ground', { replace: true });
    } catch (err) {
      setStatus('editing');
      const message = authMessage(err);
      // Problems with the account details belong on the first step
      if (['user_already_exists', 'email_exists', 'email_address_invalid'].includes(err.code) || /already registered/i.test(err.message)) {
        setErrors({ email: message });
        go(0);
      } else if (err.code === 'weak_password' || /password/i.test(err.message)) {
        setErrors({ password: message });
        go(0);
      } else {
        setSubmitError(message);
      }
    }
  };

  const handleNext = (e) => {
    e.preventDefault();
    const found = validate(step, form);
    setErrors(found);
    if (Object.keys(found).length) {
      // Focus the first field with a problem
      requestAnimationFrame(() => document.querySelector('.su-step [aria-invalid="true"], .su-choices--error input')?.focus());
      return;
    }
    if (step < STEPS.length - 1) go(step + 1);
    else submit();
  };

  /* ── States that aren't the form ── */
  if (!configured) {
    return (
      <AuthShell>
        <Smiley size={52} mood="happy" />
        <h1 className="signin-card__title">Accounts are switched off here</h1>
        <p className="signin-card__text">
          This copy of CommonGround is running in demo mode, so everything you do is saved in this browser only.
          Accounts work once the site is connected to Supabase.
        </p>
        <Link to="/ground" className="signin-card__submit su-link-button">Explore as a guest →</Link>
      </AuthShell>
    );
  }

  if (loading) return <AuthShell><p className="signin-card__text">Loading…</p></AuthShell>;

  if (status === 'confirm-email' || status === 'resent') {
    return (
      <AuthShell>
        <div className="signin-card__sent">
          <Smiley size={56} mood="happy" />
          <h1 className="signin-card__title">One last step ✉️</h1>
          <p className="signin-card__text">
            We sent a link to <strong>{form.email.trim()}</strong>. Open it on any device to confirm your email,
            and you’ll land straight in your Ground. Everything you told us is already saved.
          </p>
          {status === 'resent' ? (
            <p className="signin-card__alt">Sent again. Check your spam folder too.</p>
          ) : (
            <p className="signin-card__alt">
              Nothing yet?{' '}
              <button
                type="button"
                className="signin-card__link"
                onClick={() => resendConfirmation(form.email.trim())
                  .then(() => setStatus('resent'))
                  .catch(err => toast({ title: 'Couldn’t resend', body: authMessage(err), tone: 'red' }))}
              >
                Send it again
              </button>
            </p>
          )}
          <p className="signin-card__switch">Already confirmed? <Link to="/login" className="signin-card__link">Log in</Link></p>
        </div>
      </AuthShell>
    );
  }

  if (user && status === 'editing') {
    return (
      <AuthShell>
        <Smiley size={52} mood="happy" />
        <h1 className="signin-card__title">You’re already in</h1>
        <p className="signin-card__text">You’re signed in as <strong>{user.email}</strong>.</p>
        <Link to="/ground" className="signin-card__submit su-link-button">Go to your Ground →</Link>
        <p className="signin-card__switch"><Link to="/profile" className="signin-card__link">See your profile</Link></p>
      </AuthShell>
    );
  }

  const current = STEPS[step];
  const busy = status === 'submitting';
  const ids = (name) => ({ id: `${uid}-${name}`, 'aria-invalid': errors[name] ? true : undefined, 'aria-describedby': `${uid}-${name}-msg` });

  return (
    <AuthShell wide>
      <ol className="su-progress" aria-label="Sign-up steps">
        {STEPS.map((s, i) => (
          <li
            key={s.id}
            className={`su-progress__step ${i < step ? 'is-done' : ''} ${i === step ? 'is-current' : ''}`}
            aria-current={i === step ? 'step' : undefined}
          >
            <span className="su-progress__dot">{i < step ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
            <span className="su-progress__label">{s.label}</span>
          </li>
        ))}
      </ol>

      <form onSubmit={handleNext} noValidate>
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={current.id}
            className="su-step"
            custom={direction}
            variants={slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            // Once a new step is in place, move focus to its heading so screen readers follow along
            onAnimationComplete={(name) => { if (name === 'center') headingRef.current?.focus(); }}
          >
            <span className="signin-card__eyebrow mono-label">
              <span className="signin-card__led" aria-hidden="true" />
              Step {step + 1} of {STEPS.length}
            </span>
            <h1 className="signin-card__title su-step__title" tabIndex={-1} ref={headingRef}>{current.title}</h1>
            <p className="signin-card__text">{current.blurb}</p>

            {current.id === 'you' && (
              <div className="su-grid">
                <Field label="Your name" error={errors.name} id={`${uid}-name`}>
                  <input className="su-input" {...ids('name')} type="text" autoComplete="name" maxLength={80}
                    value={form.name} onChange={setText('name')} placeholder="Maya Rao" autoFocus />
                </Field>
                <Field label="Age" error={errors.age} hint="Only you can see this." id={`${uid}-age`}>
                  <input className="su-input" {...ids('age')} type="number" inputMode="numeric" min={MIN_AGE} max={MAX_AGE}
                    value={form.age} onChange={setText('age')} placeholder="21" />
                </Field>
                <Field label="Email" error={errors.email} id={`${uid}-email`}
                  hint={errors.email ? null : 'For logging in. Never shown to anyone.'}>
                  <input className="su-input" {...ids('email')} type="email" autoComplete="email"
                    value={form.email} onChange={setText('email')} placeholder="you@college.edu" />
                </Field>
                <Field label="Password" error={errors.password} hint={`At least ${MIN_PASSWORD} characters.`} id={`${uid}-password`}>
                  <div className="su-password">
                    <input className="su-input" {...ids('password')} type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password" value={form.password} onChange={setText('password')} />
                    <button type="button" className="signin-card__peek" onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </Field>
                {errors.email && /already/i.test(errors.email) && (
                  <p className="su-inline-note">Is it you? <Link to="/login" className="signin-card__link">Log in instead</Link></p>
                )}
              </div>
            )}

            {current.id === 'hobbies' && (
              <>
                <Choices
                  legend={`Hobbies${form.interests.length ? ` · ${form.interests.length} picked` : ''}`}
                  options={hobbies.map(h => ({ id: h.id, emoji: h.emoji, label: h.name }))}
                  value={form.interests}
                  onChange={set('interests')}
                  multiple
                  error={errors.interests}
                />
                <Choices
                  legend="How experienced are you with them?"
                  options={EXPERIENCE_OPTIONS}
                  value={form.experience}
                  onChange={set('experience')}
                  name={`${uid}-experience`}
                />
              </>
            )}

            {current.id === 'events' && (
              <>
                <Choices
                  legend="Are you interested in workshops?"
                  hint="Hands-on sessions run by people in the community."
                  options={WORKSHOP_OPTIONS}
                  value={form.wantsWorkshops}
                  onChange={set('wantsWorkshops')}
                  variant="card"
                  name={`${uid}-workshops`}
                  error={errors.wantsWorkshops}
                />
                <Choices legend="How do you like to meet?" options={FORMAT_OPTIONS}
                  value={form.eventFormats} onChange={set('eventFormats')} multiple />
                <Choices legend="When are you usually free?" options={AVAILABILITY_OPTIONS}
                  value={form.availability} onChange={set('availability')} multiple />
              </>
            )}

            {current.id === 'about' && (
              <>
                <Choices legend="What are you hoping to find here?" options={LOOKING_FOR_OPTIONS}
                  value={form.lookingFor} onChange={set('lookingFor')} multiple />
                <div className="su-grid">
                  <Field label="City" hint="Shown on your profile, so people nearby can find you." id={`${uid}-location`}>
                    <input className="su-input" {...ids('location')} type="text" autoComplete="address-level2" maxLength={120}
                      value={form.location} onChange={setText('location')} placeholder="Sydney" />
                  </Field>
                  <Field label="What do you do?" hint="Shown on your profile." id={`${uid}-role`}>
                    <input className="su-input" {...ids('role')} type="text" maxLength={120}
                      value={form.role} onChange={setText('role')} placeholder="Design student, barista, retired teacher…" />
                  </Field>
                </div>
                <Field label="Say hi" hint={`${280 - form.bio.length} characters left · shown on your profile`} id={`${uid}-bio`}>
                  <textarea className="su-input su-input--area" {...ids('bio')} rows={3} maxLength={280}
                    value={form.bio} onChange={setText('bio')} placeholder="A line or two about you and what you’d love to try." />
                </Field>
                <label className="su-check">
                  <input type="checkbox" checked={form.emailUpdates} onChange={(e) => set('emailUpdates')(e.target.checked)} />
                  <span>Email me about new workshops and events for my hobbies</span>
                </label>
                {submitError && <p className="signin-card__error" role="alert">{submitError}</p>}
              </>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="su-actions">
          {step > 0 ? (
            <button type="button" className="su-back" onClick={() => go(step - 1)} disabled={busy}>
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <span className="su-actions__login">
              Have an account? <Link to="/login" className="signin-card__link">Log in</Link>
            </span>
          )}
          <button type="submit" className="signin-card__submit su-next" disabled={busy}>
            {busy ? 'Creating your account…' : step === STEPS.length - 1 ? 'Create my account' : 'Continue'}
            {!busy && <ArrowRight size={16} />}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}
