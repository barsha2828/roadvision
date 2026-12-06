import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './components/ui/Toast';
import Navbar from './components/Navbar';
import RouteEffects from './components/RouteEffects';
import HomePage from './pages/HomePage';
import ReportFlowPage from './pages/ReportFlowPage';
import MapPage from './pages/MapPage';
import HistoryPage from './pages/HistoryPage';
import JourneyPage from './pages/JourneyPage';
import JourneysPage from './pages/JourneysPage';
import JourneyDetailPage from './pages/JourneyDetailPage';
import Footer from './components/Footer';
import TabVisibility from './components/road/TabVisibility';

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ToastProvider>
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <RouteEffects />
          <TabVisibility />
          <Navbar />
          <main id="main" className="main" tabIndex={-1}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/report" element={<ReportFlowPage />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/reports" element={<HistoryPage />} />
              <Route path="/journey" element={<JourneyPage />} />
              <Route path="/journeys" element={<JourneysPage />} />
              <Route path="/journeys/:id" element={<JourneyDetailPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
        </ToastProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
