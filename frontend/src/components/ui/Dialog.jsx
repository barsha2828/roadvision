import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import Button from './Button';

/**
 * Modal built on the native <dialog>: the browser traps focus, makes the page inert and handles
 * Escape. On phones every variant is presented as a bottom sheet.
 */
export default function Dialog({ title, subtitle, onClose, variant = 'center', locked = false, footer, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog dialog-${variant}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (!ref.current || ref.current.open) return;
        // Browsers force a dialog shut on a second Escape; a locked one comes straight back.
        if (locked) ref.current.showModal();
        else onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="dialog-frame">
        <header className="dialog-head">
          <div className="dialog-titles">
            <h2 id={titleId} className="break">
              {title}
            </h2>
            {subtitle && <div className="dialog-subtitle">{subtitle}</div>}
          </div>
          <Button variant="quiet" icon={X} onClick={onClose} aria-label="Close" autoFocus />
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

export function ConfirmDialog({ title, children, confirmLabel, cancelLabel = 'Cancel', onConfirm, onCancel, tone = 'primary', busy = false, confirmFirst = true }) {
  const cancel = (
    <Button variant={confirmFirst ? 'secondary' : 'primary'} onClick={onCancel} disabled={busy}>
      {cancelLabel}
    </Button>
  );
  const confirm = (
    <Button variant={confirmFirst ? tone : 'secondary'} onClick={onConfirm} loading={busy}>
      {confirmLabel}
    </Button>
  );
  return (
    <Dialog title={title} locked={busy} onClose={busy ? () => {} : onCancel} footer={<div className="dialog-actions">{confirmFirst ? <>{cancel}{confirm}</> : <>{confirm}{cancel}</>}</div>}>
      {children}
    </Dialog>
  );
}
