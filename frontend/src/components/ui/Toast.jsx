import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CircleCheck, X } from 'lucide-react';
import Button from './Button';

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const counter = useRef(0);
  const show = useCallback((message) => setToast({ id: ++counter.current, message }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div className="toast" key={toast.id}>
            <CircleCheck size={20} aria-hidden="true" />
            <span>{toast.message}</span>
            <Button variant="quiet" icon={X} onClick={() => setToast(null)} aria-label="Dismiss message" />
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
