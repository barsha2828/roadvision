import { NavLink, useLocation } from 'react-router-dom';
import { Camera, History, House, Map, Moon, Route, Sun } from 'lucide-react';
import { isMockMode } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import BrandMark from './BrandMark';

const LINKS = [
  { to: '/', end: true, label: 'Home', short: 'Home', icon: House },
  { to: '/journeys', label: 'My journeys', short: 'Journeys', icon: Route },
  { to: '/report', label: 'Report damage', short: 'Report', icon: Camera, isReport: true },
  { to: '/map', label: 'Hazard map', short: 'Map', icon: Map },
  { to: '/reports', label: 'Report history', short: 'History', icon: History },
];

export default function Navbar() {
  const mock = isMockMode();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const next = theme === 'dark' ? 'light' : 'dark';
  // Only pages without their own primary action get the filled report button.
  const emphasiseReport = false;
  const modeHelp = mock
    ? 'Detection and reports use built-in sample responses (set VITE_USE_MOCK_API=false for the live service)'
    : 'Connected to the live RoadVision service';

  return (
    <>
      <header className="appbar">
        <div className="appbar-inner">
          <NavLink to="/" className="brand" aria-label="RoadVision home">
            <BrandMark />
            <span className="brand-name">RoadVision</span>
          </NavLink>

          <nav className="topnav" aria-label="Main">
            {LINKS.filter((link) => !link.isReport).map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className="topnav-link">
                <link.icon size={20} aria-hidden="true" />
                <span>{link.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="appbar-tools">
            <span className={`mode ${mock ? 'is-sample' : 'is-live'}`} title={modeHelp}>
              <span className="mode-dot" aria-hidden="true" />
              {mock ? 'Sample data' : 'Live'}
              <span className="sr-only">. {modeHelp}</span>
            </span>
            <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
              {theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
              <span aria-hidden="true">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <NavLink to="/journey" className="btn btn-primary appbar-journey">
              <Route size={20} aria-hidden="true" />
              <span>Start journey</span>
            </NavLink>
            <NavLink to="/report" className={`btn appbar-report ${emphasiseReport ? 'btn-primary' : 'btn-secondary'}`}>
              <Camera size={20} aria-hidden="true" />
              <span>Report damage</span>
            </NavLink>
          </div>
        </div>
      </header>

      <nav className="tabbar" aria-label="Main">
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.end} className={`tab ${link.isReport ? 'tab-report' : ''}`} aria-label={link.label}>
            <span className="tab-icon">
              <link.icon size={22} aria-hidden="true" />
            </span>
            <span>{link.short}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
