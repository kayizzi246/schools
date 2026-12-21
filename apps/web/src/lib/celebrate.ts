const EVENT = 'edu-celebrate';

/** "Congratulations!" with confetti over the whole screen, also while the next page opens (celebration.tsx). */
export function celebrate(text: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: text }));
}

export function onCelebrate(show: (text: string) => void) {
  const listen = (e: Event) => show((e as CustomEvent<string>).detail);
  window.addEventListener(EVENT, listen);
  return () => window.removeEventListener(EVENT, listen);
}
