import { Link, useLocation } from 'react-router-dom';

export default function Footer() {
  const { pathname } = useLocation();
  if (pathname === '/map') return null; // the map fills the window
  return (
    <footer className="footer">
      <p>Road damage is found by a computer model and is not reviewed by a person.</p>
      <Link to="/journey?notice=1" className="text-link">
        Safety and privacy
      </Link>
    </footer>
  );
}
