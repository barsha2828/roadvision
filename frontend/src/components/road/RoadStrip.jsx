import { useEffect, useRef } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const CAR_H = 40;

/**
 * A plain road down the right edge of Home with a small car that drives down it as the page scrolls. Only transforms are
 * written (in a requestAnimationFrame), so scrolling never re-renders React. Decorative: aria-hidden, no pointer events,
 * hidden below 900px. Under reduced motion the car is parked and nothing listens to scroll.
 */
export default function RoadStrip() {
  const rootRef = useRef(null);
  const lineRef = useRef(null);
  const carRef = useRef(null);

  useEffect(() => {
    document.body.classList.add('has-road');
    return () => document.body.classList.remove('has-road');
  }, []);

  useEffect(() => {
    if (reduced()) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const root = rootRef.current;
      if (!root) return;
      const total = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / total));
      const span = Math.max(0, root.clientHeight - CAR_H);
      if (carRef.current) carRef.current.style.transform = `translateY(${p * span}px)`;
      if (lineRef.current) lineRef.current.style.transform = `translateY(${-(window.scrollY % 48)}px)`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="roadstrip" ref={rootRef} aria-hidden="true">
      <span className="roadstrip-lane">
        <span className="roadstrip-line" ref={lineRef} />
      </span>
      <svg className={`roadstrip-car ${reduced() ? 'is-parked' : ''}`} ref={carRef} viewBox="0 0 22 40" focusable="false">
        <rect x="0.5" y="7" width="3" height="8" rx="1" fill="#111" />
        <rect x="18.5" y="7" width="3" height="8" rx="1" fill="#111" />
        <rect x="0.5" y="26" width="3" height="8" rx="1" fill="#111" />
        <rect x="18.5" y="26" width="3" height="8" rx="1" fill="#111" />
        <rect x="2.5" y="1" width="17" height="38" rx="7" fill="#f2a20c" stroke="#7a4d00" strokeWidth="1" />
        <path d="M5.5 27 L16.5 27 L15.5 33 L6.5 33 Z" fill="#1b1d21" opacity="0.85" />
        <path d="M5.5 22 L5.5 13 Q11 9 16.5 13 L16.5 22 Z" fill="#9fd3ee" stroke="#1b1d21" strokeWidth="0.8" />
        <rect x="4.5" y="2" width="3" height="2" rx="1" fill="#fff6c9" />
        <rect x="14.5" y="2" width="3" height="2" rx="1" fill="#fff6c9" />
      </svg>
    </div>
  );
}
