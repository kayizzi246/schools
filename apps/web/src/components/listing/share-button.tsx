'use client';

import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Share a listing with family: the phone's own share list (WhatsApp, SMS...), and where the browser has none, a
 * WhatsApp message ready to send.
 */
export function ShareButton({
  title,
  path,
  label = 'Share',
  className,
}: {
  title: string;
  /** Without it: the page as it stands, with its filters. */
  path?: string;
  label?: string;
  className?: string;
}) {
  async function share() {
    const url = new URL(path ?? window.location.pathname + window.location.search, window.location.origin)
      .href;
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, text: title, url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return; // closed the list
      }
    }
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`,
      '_blank',
      'noopener,noreferrer',
    );
  }
  return (
    <Button variant="outline" size="md" onClick={() => void share()} className={className}>
      <Share2 className="size-4" aria-hidden /> {label}
    </Button>
  );
}
