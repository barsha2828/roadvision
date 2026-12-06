import { CircleAlert, CircleCheck, Info, RotateCw, TriangleAlert } from 'lucide-react';
import RoadObject from '../road/RoadObject';
import Button from './Button';

const ICONS = { info: Info, warn: TriangleAlert, bad: CircleAlert, ok: CircleCheck };

export function Alert({ tone = 'info', title, children, actions, announce = true }) {
  const Icon = ICONS[tone];
  return (
    <div className={`alert tone-${tone}`} role={announce ? (tone === 'bad' ? 'alert' : 'status') : undefined}>
      <Icon size={22} aria-hidden="true" />
      <div className="alert-body">
        {title && <p className="alert-title">{title}</p>}
        {children && <div className="break">{children}</div>}
        {actions && <div className="alert-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="state">
      {Icon && <Icon size={32} aria-hidden="true" className="state-icon" />}
      <h2 className="state-title">{title}</h2>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title, message, onRetry }) {
  return (
    <div className="state" role="alert">
      <RoadObject name="cone-tipped" size="lg" />
      <h2 className="state-title">{title}</h2>
      <p className="muted break">{message}</p>
      {onRetry && (
        <Button icon={RotateCw} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Placeholder rows with the same footprint as report rows, so nothing jumps when data arrives. */
export function SkeletonRows({ rows = 4, label = 'Loading reports' }) {
  return (
    <div className="skeleton-list" role="status">
      <span className="sr-only">{label}…</span>
      <span className="slalom" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} style={{ animationDelay: `${i * 160}ms` }}>
            <RoadObject name="cone" size="sm" />
          </span>
        ))}
      </span>
      {Array.from({ length: rows }, (_, index) => (
        <div className="skeleton-row" key={index} aria-hidden="true">
          <span className="skeleton skeleton-thumb" />
          <span className="skeleton-lines">
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line is-short" />
          </span>
        </div>
      ))}
    </div>
  );
}
