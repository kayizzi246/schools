'use client';

import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AnimationItem } from 'lottie-web';

const SCENES = {
  school: () => import('@/assets/claim-school.json'),
  /** A page, a tap on "Claim", and it is yours. */
  page: () => import('@/assets/claim-page.json'),
};
/** The entrance is played once, then the rest goes round (see scripts/make-claim-lottie.mjs). */
const LOOP: [number, number] = [30, 149];

/**
 * The school that rises and gets its tick (owner, 2026-12-30). The player and the drawing are only fetched when the
 * card comes into view, it stands still while out of view, and it does not move for people who asked for less motion.
 */
export function ClaimAnimation({ scene = 'school' }: { scene?: keyof typeof SCENES }) {
  const box = useRef<HTMLDivElement>(null);
  const anim = useRef<AnimationItem | null>(null);
  const seen = useRef(false);
  const [paused, setPaused] = useState(false);
  const stop = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let gone = false;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = async () => {
      const [player, data] = await Promise.all([
        import('lottie-web/build/player/lottie_light'),
        SCENES[scene](),
      ]);
      if (gone || !box.current) return;
      const a = player.default.loadAnimation({
        container: box.current,
        renderer: 'svg',
        loop: false,
        autoplay: false,
        // The player writes in the data it is given.
        animationData: structuredClone(data.default),
        rendererSettings: { preserveAspectRatio: 'xMidYMax slice' },
      });
      anim.current = a;
      if (calm) return a.goToAndStop(LOOP[1], true);
      setReady(true);
      a.addEventListener('complete', () => {
        a.loop = true;
        a.playSegments(LOOP, true);
      });
      if (!stop.current) a.play();
    };
    const io = new IntersectionObserver(([e]) => {
      if (!e) return;
      if (e.isIntersecting && !seen.current) {
        seen.current = true;
        void start().catch(() => undefined); // offline: the card works without it
      } else if (!calm && !stop.current) anim.current?.[e.isIntersecting ? 'play' : 'pause']();
    });
    io.observe(box.current!);
    return () => {
      gone = true;
      seen.current = false;
      io.disconnect();
      anim.current?.destroy();
      anim.current = null;
    };
  }, [scene]);

  return (
    <div className="relative aspect-[16/9] max-h-[190px] w-full overflow-hidden bg-gradient-to-b from-[#d6ecfa] to-[#eef8f1]">
      <div ref={box} className="absolute inset-0" aria-hidden />
      {ready && (
        <button
          type="button"
          aria-label={paused ? 'Play the animation' : 'Pause the animation'}
          onClick={() => {
            stop.current = !paused;
            setPaused(!paused);
            anim.current?.[paused ? 'play' : 'pause']();
          }}
          className="absolute top-0 right-0 grid size-11 cursor-pointer place-items-center text-navy focus-visible:ring-2 focus-visible:ring-[#2a7a4f] focus-visible:outline-none"
        >
          <span className="grid size-7 place-items-center rounded-full bg-white/85">
            {paused ? (
              <Play className="size-3.5 fill-current" aria-hidden />
            ) : (
              <Pause className="size-3.5 fill-current" aria-hidden />
            )}
          </span>
        </button>
      )}
    </div>
  );
}
