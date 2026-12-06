import { useEffect } from 'react';

/** Marks the document while the tab is hidden so decorative animations pause instead of running unseen. */
export default function TabVisibility() {
  useEffect(() => {
    const apply = () => document.documentElement.toggleAttribute('data-tab-hidden', document.visibilityState === 'hidden');
    apply();
    document.addEventListener('visibilitychange', apply);
    return () => document.removeEventListener('visibilitychange', apply);
  }, []);
  return null;
}
