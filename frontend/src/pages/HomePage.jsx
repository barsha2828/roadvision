import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera, ChevronRight, Map, Route } from 'lucide-react';
import JourneyMini from '../components/journey/JourneyMini';
import ResumeBanner from '../components/journey/ResumeBanner';
import HeroScene from '../components/road/HeroScene';
import RoadObject from '../components/road/RoadObject';
import RoadStrip from '../components/road/RoadStrip';
import ReportDetailModal from '../components/ReportDetailModal';
import ReportRow from '../components/ReportRow';
import Button from '../components/ui/Button';
import { DamageMark } from '../components/ui/Damage';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/Feedback';
import { DAMAGE_CLASS_LIST } from '../constants/damageTypes';
import { useJourneyList } from '../hooks/useJourneys';
import { useReports } from '../hooks/useReports';
import { formatDistance, formatDuration } from '../journey/format.js';
import { isMockMode } from '../services/api';
import { describeLoadError } from '../lib/errors';
import { plural } from '../lib/format';
import { newestFirst, summarizeReports } from '../lib/reports';

const RECENT_LIMIT = 5;

export default function HomePage() {
  const { reports, loading, error, reload } = useReports();
  const live = !isMockMode();
  const journeys = useJourneyList(live);
  const recentJourneys = journeys.journeys.slice(0, 3);
  const [selected, setSelected] = useState(null);
  const summary = useMemo(() => summarizeReports(reports), [reports]);
  const recent = useMemo(() => [...reports].sort(newestFirst).slice(0, RECENT_LIMIT), [reports]);
  const ready = !loading && !error;
  const mostFound = Math.max(1, ...Object.values(summary.byClass));

  return (
    <div className="page home">
      <RoadStrip />
      <ResumeBanner />
      <section className="home-lead" data-road-mark="start">
        <div className="home-lead-text">
          <h1>Find road damage as you drive</h1>
          <p>Record a journey and RoadVision finds the damage along it. Or report a single spot from a photo.</p>
          <div className="home-actions">
            <Button variant="primary" size="lg" className="btn-start" to="/journey" icon={Route}>
              Start journey
            </Button>
            <Button size="lg" icon={Camera} to="/report">
              Report damage from a photo
            </Button>
            <Link to="/map" className="text-link home-tertiary">
              <Map size={20} aria-hidden="true" /> View hazard map <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <HeroScene />
      </section>

      <div className="divider" aria-hidden="true">
        <RoadObject name="cone-row" size="sm" />
        <RoadObject name="lane-dashed" size={10} className="divider-lane" />
      </div>

      {live && recentJourneys.length > 0 && (
        <section className="home-journeys" aria-labelledby="journeys-title" data-road-mark="journeys">
          <div className="section-head">
            <h2 id="journeys-title">Recent journeys</h2>
            <Link to="/journeys" className="text-link">
              All journeys <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <ul className="journey-cards">
            {recentJourneys.map((j) => (
              <li key={j.id}>
                <Link to={`/journeys/${j.id}`} className="journey-card">
                  <JourneyMini points={j.route_preview} width={140} height={72} />
                  <b>{new Date(j.started_at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</b>
                  <span className="muted">
                    {formatDistance(j.distance_m)} · {formatDuration(j.duration_s * 1000)}
                  </span>
                  <span className="jitem-found">
                    <RoadObject name="cone" size="xs" />
                    {j.findings > 0 ? `${j.findings} damage point${j.findings > 1 ? 's' : ''}` : 'No damage found'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="home-columns">
        <div className="home-numbers">
          {(loading || error || summary.total > 0) && (
          <section aria-labelledby="summary-title" data-road-mark="summary">
            <h2 id="summary-title">Reports so far</h2>
            {loading && <div className="summary-placeholder skeleton" role="status" aria-label="Loading summary" />}
            {error && <p className="muted summary-note">Totals appear once reports can be loaded.</p>}
            {ready && (
              <div className="summary">
                <p className="summary-total">
                  <b>{summary.total}</b>
                  <span>
                    {summary.total === 1 ? 'report' : 'reports'}
                    {summary.lastWeek > 0 && <span className="muted">{summary.lastWeek} added in the last 7 days</span>}
                  </span>
                </p>
                {summary.total > 0 && (
                  <>
                    <div className="status-bar" aria-hidden="true">
                      {summary.statuses.map((item) => (
                        <span key={item.value} className={`tone-${item.tone}`} style={{ flexGrow: item.count }} />
                      ))}
                    </div>
                    <ul className="status-legend" aria-label="Reports by status">
                      {summary.statuses.map((item) => (
                        <li key={item.value}>
                          <span className={`legend-key tone-${item.tone}`} aria-hidden="true" />
                          <span>{item.label}</span>
                          <b>{item.count}</b>
                        </li>
                      ))}
                    </ul>
                    {summary.duplicates > 0 && (
                      <p className="muted">{plural(summary.duplicates, 'report')} flagged as a possible duplicate.</p>
                    )}
                  </>
                )}
              </div>
            )}
          </section>
          )}

          {summary.total > 0 && (
          <section aria-labelledby="types-title">
            <h2 id="types-title">Damage types</h2>
            <p className="muted">Choose one to see it on the map.</p>
            <ul className="type-list">
              {DAMAGE_CLASS_LIST.map((item) => (
                <li key={item.code}>
                  <Link to={`/map?class=${item.code}`} className="type-row">
                    <DamageMark code={item.code} size={32} />
                    <span className="type-body">
                      <span className="type-name">{item.name}</span>
                      <span className="muted">{item.description}</span>
                      <span className="muted small">
                        {item.code} • Typical severity: {item.severityHint}
                      </span>
                      {ready && (
                        <span className="type-meter" aria-hidden="true">
                          <span style={{ width: `${(summary.byClass[item.code] / mostFound) * 100}%`, background: item.color }} />
                        </span>
                      )}
                    </span>
                    <span className="type-count">
                      <b>{ready ? summary.byClass[item.code] : '–'}</b>
                      <span className="muted small">found</span>
                    </span>
                    <ChevronRight size={20} aria-hidden="true" className="muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          )}
        </div>

        <section className="home-recent" aria-labelledby="recent-title" data-road-mark="recent">
          <div className="section-head">
            <h2 id="recent-title">Recent activity</h2>
            {ready && reports.length > 0 && (
              <Link to="/reports" className="text-link">
                All reports <ArrowRight size={18} aria-hidden="true" />
              </Link>
            )}
          </div>
          {loading && <SkeletonRows rows={RECENT_LIMIT} />}
          {error && <ErrorState {...describeLoadError(error)} onRetry={reload} />}
          {ready && recent.length === 0 && (
            <EmptyState icon={Route} title="No reports yet" action={<RoadObject name="cone-row" size="sm" />}>
              Start a journey or send a photo and the damage found shows up here.
            </EmptyState>
          )}
          {ready && recent.length > 0 && (
            <ul className="report-rows">
              {recent.map((report) => (
                <li key={report.id}>
                  <ReportRow report={report} onSelect={setSelected} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ReportDetailModal report={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
