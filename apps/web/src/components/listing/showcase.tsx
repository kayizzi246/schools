'use client';

import { useState } from 'react';
import { Images, Map as MapIcon } from 'lucide-react';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { initials } from '@/lib/format';
import { cn } from '@/lib/utils';
import { LocationMap } from './location-map';

type Photo = { url: string; thumb: string; caption: string | null };

/**
 * Profile "preview" card: name + address bar on top, a Photos / Map switch, and a large framed view below.
 * Photos: big picture with clickable thumbnails. Map: the location map (only when the listing has coordinates).
 */
export function Showcase({
  id,
  name,
  subtitle,
  photos,
  lat,
  lng,
  kind,
}: {
  id: string;
  name: string;
  subtitle: string;
  photos: Photo[];
  lat: number | null;
  lng: number | null;
  kind: 'school' | 'institution';
}) {
  const hasMap = lat !== null && lng !== null;
  const [view, setView] = useState<'photos' | 'map'>('photos');
  const [active, setActive] = useState(0);
  const photo = photos[active];

  return (
    <section
      aria-label={`${name}: photos and map`}
      className="overflow-hidden rounded-[20px] border border-line bg-white shadow-[0_1px_2px_rgba(16,24,40,.04)]"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 md:px-5">
        <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-cream font-display text-xs font-extrabold text-navy">
          {photos[0] ? (
            // eslint-disable-next-line @next/next/no-img-element -- storage thumbnail, already sized
            <img src={photos[0].thumb} alt="" className="h-full w-full object-cover" />
          ) : (
            initials(name)
          )}
        </span>
        <p className="hidden min-w-0 flex-1 flex-wrap items-baseline gap-x-2 sm:flex">
          <span className="font-display font-bold text-ink">{name}</span>
          <span className="truncate font-mono text-xs text-muted">{subtitle}</span>
        </p>
        {hasMap && (
          <div role="group" aria-label="Show" className="ml-auto flex rounded-[12px] bg-page p-1">
            {(
              [
                ['photos', 'Photos', Images],
                ['map', 'Map', MapIcon],
              ] as const
            ).map(([key, text, Icon]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => setView(key)}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 rounded-[9px] px-3 text-sm font-semibold',
                  view === key ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink',
                )}
              >
                <Icon className="size-4" aria-hidden />
                {text}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="bg-page p-3 md:p-6">
        {view === 'map' && hasMap ? (
          <div className="overflow-hidden rounded-[14px] shadow-sm">
            <LocationMap id={id} name={name} lat={lat} lng={lng} kind={kind} />
          </div>
        ) : (
          <>
            <figure className="relative aspect-[16/9] overflow-hidden rounded-[14px] bg-white shadow-[0_18px_40px_-28px_rgba(9,30,108,.6)]">
              <ImageOrPlaceholder
                src={photo?.url}
                alt={photo?.caption ?? (photos.length ? `${name} photo ${active + 1}` : name)}
                className="text-5xl"
              />
              {photo?.caption && (
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-4 pt-8 pb-3 text-sm text-white">
                  {photo.caption}
                </figcaption>
              )}
            </figure>
            {photos.length > 1 && (
              <ul className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="More photos">
                {photos.map((p, i) => (
                  <li key={p.url} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setActive(i)}
                      aria-pressed={i === active}
                      aria-label={`Show photo ${i + 1}${p.caption ? `: ${p.caption}` : ''}`}
                      className={cn(
                        'block h-16 w-24 overflow-hidden rounded-[10px] ring-2 transition md:h-20 md:w-28',
                        i === active ? 'ring-orange' : 'ring-transparent opacity-80 hover:opacity-100',
                      )}
                    >
                      <ImageOrPlaceholder src={p.thumb} alt="" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
