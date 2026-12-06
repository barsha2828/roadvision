import { useEffect, useRef, useState } from 'react';
import RoadObject from './RoadObject';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A road that follows the reader down the page: its centre line scrolls with the page, and a cone shows how far through
 * the page you are. Delineators and km plates mark the sections (elements with data-road-mark), lighting up as they pass.
 * Decorative: hidden from assistive technology, and static under reduced motion. Updates use transform only.
 */
export default function RoadStrip() {
  const rootRef = useRef(null);
  const lineRef = useRef(null);
  const coneRef = useRef(null);
  const [marks, setMarks] = useState([]);
  const [progress, setProgress] = useState(0);
  const [horizontal, setHorizontal] = useState(false);

  useEffect(() => {
    const measure = () => {
      const total = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const found = [...document.querySelectorAll('[data-road-mark]')].map((el, i) => ({
        key: el.dataset.roadMark,
        at: Math.min(1, Math.max(0, (el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.4) / total)),
        km: i + 1,
      }));
      setMarks(found);
      setHorizontal(window.matchMedia('(max-width: 899.98px)').matches);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (reduced()) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const total = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / total));
      const box = rootRef.current?.getBoundingClientRect();
      if (!box) return;
      const span = (horizontal ? box.width : box.height) - 40;
      if (coneRef.current) coneRef.current.style.transform = horizontal ? `translateX(${p * span}px)` : `translateY(${p * span}px)`;
      if (lineRef.current) lineRef.current.style.transform = horizontal ? `translateX(${-(window.scrollY % 48)}px)` : `translateY(${-(window.scrollY % 48)}px)`;
      setProgress((old) => (Math.abs(old - p) > 0.01 ? p : old));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [horizontal]);

  return (
    <div className={`roadstrip ${horizontal ? 'is-horizontal' : ''}`} ref={rootRef} aria-hidden="true">
      <span className="roadstrip-lane">
        <span className="roadstrip-line" ref={lineRef} />
      </span>
      {marks.map((m, i) => (
        <span key={m.key} className={`roadstrip-mark ${progress >= m.at ? 'is-passed' : ''}`} style={{ [horizontal ? 'left' : 'top']: `${m.at * 100}%` }}>
          {i % 2 === 0 ? <RoadObject name="delineator" size="sm" /> : <RoadObject name="km-plate" size="sm" text={String(m.km)} />}
        </span>
      ))}
      <span className="roadstrip-cone" ref={coneRef}>
        <RoadObject name="cone" size="sm" />
      </span>
    </div>
  );
}
