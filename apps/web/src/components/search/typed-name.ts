/**
 * The name box (HeroSearch) searches a moment after the last letter. When a dropdown is picked before that, the bar
 * takes the letters from the box, so they are never lost, and tells the box they are on their way.
 */
export const NAME_TAKEN = 'search-name-taken';

export function takeTypedName(fallback: string): string {
  const box = document.querySelector<HTMLInputElement>('[data-testid="hero-search"] input[name="q"]');
  if (!box) return fallback;
  window.dispatchEvent(new Event(NAME_TAKEN));
  return box.value;
}
