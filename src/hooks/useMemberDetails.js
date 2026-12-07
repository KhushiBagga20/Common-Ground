import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from '../lib/toast';
import { useAuth } from '../context/AuthContext';

const COLUMNS = 'age, wants_workshops, event_formats, availability, looking_for, experience, email_updates';

const fromRow = (row = {}) => ({
  age: row.age ?? null,
  wantsWorkshops: row.wants_workshops ?? '',
  eventFormats: row.event_formats ?? [],
  availability: row.availability ?? [],
  lookingFor: row.looking_for ?? [],
  experience: row.experience ?? '',
  emailUpdates: Boolean(row.email_updates),
});

const toRow = (d) => ({
  age: d.age ?? null,
  wants_workshops: d.wantsWorkshops || null,
  event_formats: d.eventFormats,
  availability: d.availability,
  looking_for: d.lookingFor,
  experience: d.experience || null,
  email_updates: d.emailUpdates,
});

/**
 * Your private sign-up details (age, workshop and event preferences).
 * Only you can read or change them. details is null while loading or when signed out.
 */
export function useMemberDetails() {
  const { configured, user } = useAuth();
  const userId = configured ? user?.id ?? null : null;
  const [details, setDetails] = useState(null);

  useEffect(() => {
    setDetails(null);
    if (!userId) return;
    let cancelled = false;
    supabase.from('member_details').select(COLUMNS).eq('user_id', userId).maybeSingle().then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        toast({ title: "Couldn't load your details", body: error.message, tone: 'red' });
        return;
      }
      setDetails(fromRow(data ?? {}));
    });
    return () => { cancelled = true; };
  }, [userId]);

  const save = useCallback(async (next) => {
    const { error } = await supabase.from('member_details').update(toRow(next)).eq('user_id', userId);
    if (error) throw error;
    setDetails(next);
  }, [userId]);

  return { details, save };
}
