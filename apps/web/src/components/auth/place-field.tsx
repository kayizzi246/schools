'use client';

import { MapPin } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { DISTRICTS } from '@edu/shared';
import { FieldBox } from '@/components/auth/field-box';
import type { PlaceRow } from '@/components/search/panel-select';
import { Dropdown } from '@/components/dashboard/dropdown';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

/** What the Location box gives back. `districtSlug` is '' until a district is known. */
export interface PickedPlace {
  address: string;
  districtSlug: string;
  lat: number | null;
  lng: number | null;
}

const newSession = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * The district a place lies in, read from its name and area ("Nansana · Wakiso" → wakiso). Google writes the area
 * from small to large, so the district named last wins. Null when no district name is in the text.
 */
export function districtOf(text: string): string | null {
  const t = ` ${text.toLowerCase().replace(/[^a-z]+/g, ' ')} `;
  let best: { slug: string; at: number } | null = null;
  for (const d of DISTRICTS) {
    const at = t.lastIndexOf(` ${d.name.toLowerCase().replace(/[^a-z]+/g, ' ')} `);
    if (at >= 0 && (!best || at > best.at)) best = { slug: d.slug, at };
  }
  return best?.slug ?? null;
}

type Row = { key: string; label: string; area: string; district?: string; place?: PlaceRow };

/**
 * Sign-up's Location box (owner, 2026-12-26: "Location", not "District", searching every place on Google Maps).
 * The districts are built in, so the box always works, even when the API or the map search is down; places on the
 * map (Google when the API has a key, else OpenStreetMap) are added from 3 letters. When the district of a picked
 * place cannot be read from its name, a district list asks for it.
 */
export function PlaceField({
  id,
  value,
  onChange,
  invalid,
}: {
  id: string;
  value: PickedPlace;
  onChange: (v: PickedPlace) => void;
  invalid?: boolean;
}) {
  const list = useId();
  const [text, setText] = useState(value.address);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [found, setFound] = useState<PlaceRow[]>([]);
  const [looking, setLooking] = useState(false);
  const [askDistrict, setAskDistrict] = useState(Boolean(value.address && !value.districtSlug));
  const session = useRef('');

  useEffect(() => {
    const q = text.trim();
    if (!open || q.length < 3) {
      setFound([]);
      setLooking(false);
      return;
    }
    if (!session.current) session.current = newSession();
    let stale = false;
    setLooking(true);
    const t = window.setTimeout(() => {
      api<PlaceRow[]>(`/search/places?q=${encodeURIComponent(q)}&session=${session.current}`)
        .catch(() => [] as PlaceRow[]) // map search down: the built-in districts still work
        .then((r) => {
          if (stale) return;
          setFound(r);
          setLooking(false);
        });
    }, 300);
    return () => {
      stale = true;
      window.clearTimeout(t);
    };
  }, [text, open]);

  const rows = useMemo<Row[]>(() => {
    const q = text.trim().toLowerCase();
    // The box is an address search (owner, 2026-12-26): show the places from the map, not the district names.
    const places: Row[] = found
      .slice(0, 8)
      .map((p, i) => ({ key: `p:${i}:${p.name}`, label: p.name, area: p.area, place: p }));
    if (places.length) return places;
    // Only as a safety net — when the map is down or finds nothing, and we are not still searching — offer
    // matching districts so the box always works. (The district of a picked place is read from its name.)
    // The districts show at once, also while the map is still searching.
    if (q.length < 3) return [];
    return DISTRICTS.filter((d) => d.name.toLowerCase().includes(q))
      .slice(0, 6)
      .map((d) => ({ key: `d:${d.slug}`, label: d.name, area: 'District', district: d.slug }));
  }, [text, found]);

  async function pick(r: Row) {
    setOpen(false);
    const token = session.current;
    session.current = ''; // the next search is a new Google session
    if (r.district) {
      setText(r.label);
      setAskDistrict(false);
      return onChange({ address: r.label, districtSlug: r.district, lat: null, lng: null });
    }
    const p = r.place!;
    const address = p.area ? `${p.name}, ${p.area}` : p.name;
    setText(address);
    const slug = districtOf(`${p.name} ${p.area}`);
    setAskDistrict(!slug);
    let lat = p.lat ?? null;
    let lng = p.lng ?? null;
    onChange({ address, districtSlug: slug ?? '', lat, lng });
    if (p.id && lat === null) {
      const at = await api<Partial<PlaceRow> | null>(
        `/search/places/point?id=${encodeURIComponent(p.id)}&session=${token}`,
      ).catch(() => null);
      lat = at?.lat ?? null;
      lng = at?.lng ?? null;
      if (lat !== null) onChange({ address, districtSlug: slug ?? '', lat, lng });
    }
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, rows.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && open && rows[active]) {
      e.preventDefault();
      void pick(rows[active]);
    } else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="relative">
      <FieldBox icon={MapPin} ok={Boolean(value.districtSlug)}>
        <Input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={list}
          aria-autocomplete="list"
          aria-activedescendant={open && rows[active] ? `${list}-${active}` : undefined}
          aria-invalid={invalid}
          autoComplete="off"
          maxLength={120}
          placeholder="Town, village or area, e.g. Ntinda"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActive(0);
            // Also with an error on screen: it goes away now, not when Continue is pressed (the button would jump).
            if (value.address || value.districtSlug || invalid)
              onChange({ address: '', districtSlug: '', lat: null, lng: null });
            setAskDistrict(false);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setOpen(false), 250);
            // Typed but nothing picked: keep the words, and ask only for the district if it is not in them.
            const typed = text.trim();
            if (value.districtSlug || typed.length < 3) return;
            const slug = districtOf(typed);
            setAskDistrict(!slug);
            onChange({ address: typed, districtSlug: slug ?? '', lat: null, lng: null });
          }}
          onKeyDown={onKey}
        />
      </FieldBox>
      {open && (rows.length > 0 || looking) && (
        <ul
          id={list}
          role="listbox"
          // In the flow, not floating: it must never cover the Continue button under it.
          className="mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-line bg-white p-1.5"
        >
          {rows.map((r, i) => (
            <li
              key={r.key}
              id={`${list}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void pick(r)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                'flex min-h-11 cursor-pointer items-center gap-3 rounded-btn px-3 py-2',
                i === active && 'bg-page',
              )}
            >
              <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate text-[16px] text-ink">{r.label}</span>
                {r.area && <span className="block truncate text-[13.5px] text-muted">{r.area}</span>}
              </span>
            </li>
          ))}
          {looking && (
            <li aria-live="polite" className="space-y-1 py-1">
              <span className="sr-only">Searching the map…</span>
              {[68, 52, 60].map((w) => (
                <span key={w} aria-hidden className="flex min-h-11 items-center gap-3 px-3 py-2">
                  <span className="shimmer size-4 shrink-0 rounded-full" />
                  <span className="flex-1 space-y-1.5">
                    <span className="shimmer block h-3.5 rounded-full" style={{ width: `${w}%` }} />
                    <span className="shimmer block h-3 rounded-full" style={{ width: `${w - 22}%` }} />
                  </span>
                </span>
              ))}
            </li>
          )}
        </ul>
      )}
      {askDistrict && (
        <div className="mt-3">
          <label htmlFor={`${id}-district`} className="mb-1.5 block text-[15px] text-ink">
            Which district is that in?
          </label>
          <Dropdown
            id={`${id}-district`}
            icon={MapPin}
            value={value.districtSlug}
            onChange={(v) => onChange({ ...value, districtSlug: v })}
            placeholder="Pick the district"
            options={DISTRICTS.map((d) => ({ value: d.slug, label: d.name }))}
            invalid={invalid && !value.districtSlug}
          />
        </div>
      )}
    </div>
  );
}
