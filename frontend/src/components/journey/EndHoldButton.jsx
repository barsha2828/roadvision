import { useEffect, useRef, useState } from 'react';
import { RECORDING } from '../../journey/config.js';

/**
 * Ending a journey needs a deliberate press-and-hold, so a stray tap or a bump can't end it. Works with touch, mouse
 * and the keyboard (hold Space or Enter). Releasing early cancels.
 */
export default function EndHoldButton({ onEnd, disabled, holdMs = RECORDING.endHoldMs }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(null);
  const done = useRef(false);

  function begin() {
    if (disabled || timer.current) return;
    done.current = false;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      done.current = true;
      setHolding(false);
      onEnd();
    }, holdMs);
  }
  function cancel() {
    clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="end-wrap">
      <button
        type="button"
        className={`end-btn ${holding ? 'is-holding' : ''}`}
        disabled={disabled}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          begin();
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            begin();
          }
        }}
        onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && cancel()}
        onBlur={cancel}
      >
        <span className="end-fill" style={{ transitionDuration: holding ? `${holdMs}ms` : '120ms' }} aria-hidden="true" />
        <span className="end-label">End journey</span>
        <span className="end-hint">Press and hold</span>
      </button>
      <p className="sr-only" role="status" aria-live="polite">
        {holding ? 'Keep holding to end the journey' : ''}
      </p>
    </div>
  );
}
