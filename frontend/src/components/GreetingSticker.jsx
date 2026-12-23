import React, { useEffect, useRef, useState } from 'react';

/* The light Lottie player (~50 KB gzip) and only the current greeting JSON are
   loaded on demand, after the dashboard paints, so the greeting never sits in
   the initial dashboard bundle. */
const ASSET_LOADERS = {
  morning: () => import('../assets/lottie/greeting-sunrise.json'),
  afternoon: () => import('../assets/lottie/greeting-sun.json'),
  evening: () => import('../assets/lottie/greeting-sunset.json'),
};

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => (
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  ));
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return undefined;
    const onChange = event => setReduced(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function StaticSticker({ emoji }) {
  return (
    <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center text-3xl sm:h-12 sm:w-12">
      {emoji}
    </span>
  );
}

export default function GreetingSticker({ period, emoji }) {
  const reduced = useReducedMotion();
  const containerRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (reduced || !containerRef.current) {
      setReady(false);
      return undefined;
    }
    let cancelled = false;
    let animation;
    setReady(false);
    const loadAsset = ASSET_LOADERS[period] || ASSET_LOADERS.morning;

    Promise.all([import('lottie-web/build/player/lottie_light'), loadAsset()])
      .then(([{ default: lottie }, asset]) => {
        if (cancelled || !containerRef.current) return;
        animation = lottie.loadAnimation({
          container: containerRef.current,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: asset.default,
        });
        setReady(true);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      animation?.destroy();
    };
  }, [period, reduced]);

  if (reduced) return <StaticSticker emoji={emoji} />;

  return (
    <span aria-hidden="true" className="relative grid h-11 w-11 shrink-0 place-items-center sm:h-12 sm:w-12">
      {!ready && <span className="text-3xl leading-none">{emoji}</span>}
      <span
        ref={containerRef}
        className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-200 ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
    </span>
  );
}
