import { useSyncExternalStore } from 'react';

/* Which person's card is open — openPerson() from anywhere, <PersonDialog /> shows it */
const listeners = new Set();
let current = null;

function emit() {
  listeners.forEach(listener => listener());
}

/** Open someone's card. `person` needs an id; any other fields show while the rest loads. */
export function openPerson(person) {
  current = person?.id ? person : null;
  emit();
}

export function closePerson() {
  current = null;
  emit();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOpenPerson() {
  return useSyncExternalStore(subscribe, () => current);
}
