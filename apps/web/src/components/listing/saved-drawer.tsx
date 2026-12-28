'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BookOpen, GraduationCap, Heart, Landmark, Scale, School, Trash2, X } from 'lucide-react';
import { useAuth } from '@/components/auth-provider';
import { Button, buttonVariants } from '@/components/ui/button';
import { ImageOrPlaceholder } from '@/components/ui/placeholder-image';
import { openCompare } from '@/lib/compare-store';
import { label, labels, ugx } from '@/lib/format';
import { OPEN_SAVED, SAVED_HASH, toggleSaved, useSavedCount, type SavedType } from '@/lib/saved-store';
import { useApi } from '@/lib/use-api';
import { CompareButton } from './compare-button';

interface Item {
  id: string;
  targetType: SavedType;
  targetId: string;
  school: {
    slug: string;
    name: string;
    minFeeUGX: number | null;
    levels: string[];
    boardingType: string;
    district: { name: string };
    imageUrl: string | null;
  } | null;
  institution: { slug: string; name: string; type: string; district: { name: string } } | null;
  programme: {
    slug: string;
    name: string;
    awardLevel: string;
    tuitionPerSemesterUGX: number;
    institution: { name: string };
  } | null;
  material: { slug: string; title: string; priceUGX: number; type: string } | null;
}

const GROUPS = [
  { type: 'SCHOOL', title: 'Schools', category: 'schools', Icon: School },
  { type: 'PROGRAMME', title: 'Programmes', category: 'programmes', Icon: GraduationCap },
  { type: 'INSTITUTION', title: 'Universities & colleges', category: 'institutions', Icon: Landmark },
  { type: 'MATERIAL', title: 'Materials', category: 'materials', Icon: BookOpen },
] as const;

/** What a row shows, whatever kind of item it is. */
function view(i: Item) {
  if (i.school)
    return {
      href: `/schools/${i.school.slug}`,
      name: i.school.name,
      details: [i.school.district.name, labels(i.school.levels), label(i.school.boardingType)]
        .filter(Boolean)
        .join(' · '),
      price: i.school.minFeeUGX ? `from ${ugx(i.school.minFeeUGX)} / term` : null,
      imageUrl: i.school.imageUrl,
    };
  if (i.programme)
    return {
      href: `/programmes/${i.programme.slug}`,
      name: i.programme.name,
      details: `${i.programme.institution.name} · ${label(i.programme.awardLevel)}`,
      price: i.programme.tuitionPerSemesterUGX
        ? `${ugx(i.programme.tuitionPerSemesterUGX)} / semester`
        : null,
    };
  if (i.institution)
    return {
      href: `/institutions/${i.institution.slug}`,
      name: i.institution.name,
      details: `${label(i.institution.type)} · ${i.institution.district.name}`,
      price: null,
    };
  if (i.material)
    return {
      href: `/materials/${i.material.slug}`,
      name: i.material.title,
      details: label(i.material.type),
      price: i.material.priceUGX ? ugx(i.material.priceUGX) : 'Free',
    };
  return null;
}

/**
 * Heart button in the header and the Saved panel it opens: slides in from the right, full width on small phones.
 * A native dialog, so the pass pop-up (from a Compare button) can open on top of it.
 */
export function SavedDrawer() {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const count = useSavedCount();
  // A new key each time it opens, so the list is fresh; the old list stays in place while the panel slides out.
  const [opens, setOpens] = useState(0);

  const show = () => {
    setOpens((n) => n + 1);
    setOpen(true);
  };
  const close = () => setOpen(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      title.current?.focus(); // not the close button, so it shows no focus ring on opening
    }
    if (!open && d.open) d.close();
    if (!open) return;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    const fromHash = () => {
      if (window.location.hash !== SAVED_HASH) return;
      history.replaceState(null, '', window.location.pathname + window.location.search);
      show();
    };
    fromHash();
    window.addEventListener(OPEN_SAVED, show);
    window.addEventListener('hashchange', fromHash);
    return () => {
      window.removeEventListener(OPEN_SAVED, show);
      window.removeEventListener('hashchange', fromHash);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label={count ? `Saved, ${count} ${count === 1 ? 'item' : 'items'}` : 'Saved'}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative hidden size-10 place-items-center rounded-[10px] text-navy ring-1 ring-[#d9e2dc] hover:bg-[#f1f7f3] sm:grid"
      >
        <Heart className="size-5" aria-hidden />
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-orange px-1 text-[12px] leading-none font-bold text-on-orange tabular-nums ring-2 ring-white"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      <dialog
        ref={ref}
        aria-labelledby="saved-drawer-title"
        onClose={close}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
        className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[420px] translate-x-full overflow-hidden bg-white p-0 text-ink transition-[translate,display,overlay] transition-discrete duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] backdrop:bg-[#0a0a0a]/45 backdrop:backdrop-blur-[3px] open:translate-x-0 motion-reduce:transition-none starting:open:translate-x-full"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-4 sm:px-4">
            <Heart className="size-5 shrink-0 text-navy" aria-hidden />
            <h2
              id="saved-drawer-title"
              ref={title}
              tabIndex={-1}
              className="min-w-0 flex-1 text-[19px] font-[800] outline-none"
            >
              Saved
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Close saved"
              className="grid size-11 place-items-center rounded-full text-muted hover:bg-page hover:text-ink"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {opens > 0 && <SavedContent key={opens} onClose={close} />}
        </div>
      </dialog>
    </>
  );
}

const message =
  'flex flex-1 flex-col items-center justify-center gap-3 px-5 text-center text-[16px] text-muted';

function SavedContent({ onClose }: { onClose: () => void }) {
  const { user, loading: authLoading } = useAuth();
  const { data, error, reload, setData } = useApi<Item[]>(user ? '/shortlist' : null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  if (!authLoading && !user) {
    const back = window.location.pathname + window.location.search + SAVED_HASH;
    return (
      <div className={message}>
        <p>Log in to see the schools, courses and materials you saved.</p>
        <Link
          href={`/login?next=${encodeURIComponent(back)}`}
          onClick={onClose}
          className={buttonVariants({ variant: 'navy' })}
        >
          Log in
        </Link>
      </div>
    );
  }
  if (error && !data)
    return (
      <div className={message} role="alert">
        <p>We could not load your saved items.</p>
        <Button variant="outline" onClick={() => void reload()}>
          Try again
        </Button>
      </div>
    );
  if (!data)
    return (
      <div className={message} role="status">
        Loading…
      </div>
    );
  if (!data.length)
    return (
      <div className={message}>
        <p>Nothing saved yet. Press ♡ Save on any school, course or material.</p>
        <Link href="/schools" onClick={onClose} className={buttonVariants({ variant: 'navy' })}>
          Find schools
        </Link>
      </div>
    );

  const remove = async (i: Item) => {
    setBusy(i.id);
    setFailed(false);
    try {
      await toggleSaved(i.targetType, i.targetId);
      setData((d) => d?.filter((x) => x.id !== i.id));
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3 sm:px-4">
        {failed && (
          <p role="alert" className="rounded-[9px] bg-bad-bg px-3 py-2 text-sm text-bad">
            Could not remove it. Please try again.
          </p>
        )}
        {GROUPS.map(({ type, title, category, Icon }) => {
          const rows = data.filter((d) => d.targetType === type);
          if (!rows.length) return null;
          return (
            <section key={type}>
              <h3 className="mb-2 text-[15px] font-bold text-muted">
                {title} ({rows.length})
              </h3>
              <ul className="space-y-2.5">
                {rows.map((i) => {
                  const v = view(i);
                  if (!v) return null;
                  return (
                    <li key={i.id} className="rounded-[14px] border border-line p-3">
                      <div className="flex gap-3">
                        <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-[#e6f4e9] text-navy">
                          {v.imageUrl ? (
                            <ImageOrPlaceholder src={v.imageUrl} alt="" />
                          ) : (
                            <Icon className="size-6" aria-hidden />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={v.href}
                            onClick={onClose}
                            className="block text-[16px] leading-snug font-[600] break-words text-navy hover:underline"
                          >
                            {v.name}
                          </Link>
                          <p className="mt-0.5 text-[14px] leading-snug text-muted">{v.details}</p>
                          {v.price && <p className="mt-1 text-[14px] font-semibold">{v.price}</p>}
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <CompareButton id={i.targetId} name={v.name} category={category} />
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy === i.id}
                          onClick={() => void remove(i)}
                          aria-label={`Remove ${v.name}`}
                        >
                          <Trash2 className="size-4" aria-hidden /> Remove
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <div className="shrink-0 border-t border-line p-3 sm:px-4">
        <Button
          variant="navy"
          className="w-full"
          onClick={() => {
            onClose();
            openCompare();
          }}
        >
          <Scale className="size-4" aria-hidden /> Open compare
        </Button>
      </div>
    </>
  );
}
