import { useState } from 'react';
import { PenLine } from 'lucide-react';
import { useMemberDetails } from '../../hooks/useMemberDetails';
import {
  AVAILABILITY_OPTIONS, EXPERIENCE_OPTIONS, FORMAT_OPTIONS, LOOKING_FOR_OPTIONS, WORKSHOP_OPTIONS,
  MAX_AGE, MIN_AGE, optionLabel,
} from '../../data/signup';
import Button from '../common/Button';
import Choices from '../auth/Choices';

const list = (options, ids) => (ids.length ? ids.map(id => optionLabel(options, id)).join(', ') : null);

/* Settings → Your details: what you told us at sign-up. Private to you. */
export default function MemberDetails() {
  const { details, save } = useMemberDetails();
  const [draft, setDraft] = useState(null); // set while editing
  const [ageText, setAgeText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!details) return <p className="text-muted profile-settings__note">Loading your details…</p>;

  const startEditing = () => {
    setDraft(details);
    setAgeText(details.age == null ? '' : String(details.age));
    setError('');
  };

  const set = (key) => (value) => setDraft(d => ({ ...d, [key]: value }));

  const handleSave = async (e) => {
    e.preventDefault();
    const age = ageText.trim() === '' ? null : Number(ageText);
    if (age !== null && (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE)) {
      setError(`Age should be a whole number from ${MIN_AGE} to ${MAX_AGE}.`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await save({ ...draft, age });
      setDraft(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!draft) {
    const rows = [
      ['Age', details.age],
      ['Workshops', details.wantsWorkshops && optionLabel(WORKSHOP_OPTIONS, details.wantsWorkshops)],
      ['Meets', list(FORMAT_OPTIONS, details.eventFormats)],
      ['Free on', list(AVAILABILITY_OPTIONS, details.availability)],
      ['Experience', details.experience && optionLabel(EXPERIENCE_OPTIONS, details.experience)],
      ['Here to', list(LOOKING_FOR_OPTIONS, details.lookingFor)],
      ['Event emails', details.emailUpdates ? 'Yes please' : 'No thanks'],
    ];
    return (
      <>
        <dl className="member-details">
          {rows.map(([label, value]) => (
            <div key={label} className="member-details__row">
              <dt>{label}</dt>
              <dd className={value == null || value === '' ? 'text-muted' : ''}>{value ?? 'Not set'}</dd>
            </div>
          ))}
        </dl>
        <Button size="sm" variant="secondary" icon={<PenLine size={15} />} onClick={startEditing}>Edit details</Button>
      </>
    );
  }

  return (
    <form className="member-details__form" onSubmit={handleSave} noValidate>
      <div className="su-field member-details__age">
        <label className="su-field__label" htmlFor="member-age">Age</label>
        <input id="member-age" className="su-input" type="number" inputMode="numeric" min={MIN_AGE} max={MAX_AGE}
          value={ageText} onChange={(e) => setAgeText(e.target.value)} />
      </div>
      <Choices legend="Interested in workshops?" options={WORKSHOP_OPTIONS} value={draft.wantsWorkshops}
        onChange={set('wantsWorkshops')} name="member-workshops" />
      <Choices legend="How do you like to meet?" options={FORMAT_OPTIONS} value={draft.eventFormats}
        onChange={set('eventFormats')} multiple />
      <Choices legend="When are you usually free?" options={AVAILABILITY_OPTIONS} value={draft.availability}
        onChange={set('availability')} multiple />
      <Choices legend="Experience" options={EXPERIENCE_OPTIONS} value={draft.experience}
        onChange={set('experience')} name="member-experience" />
      <Choices legend="What are you hoping to find here?" options={LOOKING_FOR_OPTIONS} value={draft.lookingFor}
        onChange={set('lookingFor')} multiple />
      <label className="su-check">
        <input type="checkbox" checked={draft.emailUpdates} onChange={(e) => set('emailUpdates')(e.target.checked)} />
        <span>Email me about new workshops and events for my hobbies</span>
      </label>
      {error && <p className="su-field__error" role="alert">{error}</p>}
      <div className="member-details__actions">
        <Button size="sm" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save details'}</Button>
        <Button size="sm" variant="secondary" onClick={() => setDraft(null)} disabled={saving}>Cancel</Button>
      </div>
    </form>
  );
}
