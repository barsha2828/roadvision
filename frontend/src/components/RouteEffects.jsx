import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const TITLES = {
  '/': 'RoadVision — Road damage reporting',
  '/report': 'Report damage — RoadVision',
  '/map': 'Hazard map — RoadVision',
  '/reports': 'Report history — RoadVision',
  '/journey': 'Journey — RoadVision',
  '/journeys': 'My journeys — RoadVision',
};

/** Page title, scroll position and focus on navigation. */
export default function RouteEffects() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    document.title = TITLES[pathname] || (pathname.startsWith('/journeys/') ? 'Journey — RoadVision' : TITLES['/']);
    if (previous.current === pathname) return;
    previous.current = pathname;
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}
