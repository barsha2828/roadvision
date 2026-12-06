import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { List, Map as MapIcon, SearchX, SlidersHorizontal } from 'lucide-react';
import JourneyList from '../components/journey/JourneyList';
import JourneyPanel from '../components/map/JourneyPanel';
import { useJourney, useJourneyList } from '../hooks/useJourneys';
import { pointAtFraction, prepareTrack } from '../lib/journeys';
import { isMockMode } from '../services/api';
import HazardMap from '../components/HazardMap';
import ReportDetailModal from '../components/ReportDetailModal';
import ReportRow from '../components/ReportRow';
import MapFilters from '../components/map/MapFilters';
import { GroupPanel, ReportPanel } from '../components/map/MapDetail';
import Button from '../components/ui/Button';
import Dialog from '../components/ui/Dialog';
import { Alert, EmptyState, ErrorState, SkeletonRows } from '../components/ui/Feedback';
import { DAMAGE_CLASSES } from '../constants/damageTypes';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useReports } from '../hooks/useReports';
import { describeLoadError } from '../lib/errors';
import { plural } from '../lib/format';
import { getSourceLabel, peakConfidence } from '../lib/reports';

const LIST_PAGE = 60;

export default function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const classParam = searchParams.get('class');
  const classCode = DAMAGE_CLASSES[classParam] ? classParam : 'ALL';
  const reportParam = searchParams.get('report');
  const journeyParam = searchParams.get('journey');
  const journeysAvailable = !isMockMode();
  const [layer, setLayer] = useState(journeysAvailable && (searchParams.get('layer') === 'journeys' || journeyParam) ? 'journeys' : 'reports');
  const [journeyId, setJourneyId] = useState(journeyParam);
  const [scrub, setScrub] = useState(0);

  const [source, setSource] = useState('ALL');
  const [minConfidence, setMinConfidence] = useState(0);
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(reportParam);
  const [groupIds, setGroupIds] = useState(null);
  const [view, setView] = useState('map');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [inspecting, setInspecting] = useState(null);
  const [limit, setLimit] = useState(LIST_PAGE);
  const listRef = useRef(null);
  const stageRef = useRef(null);
  const openedFromList = useRef(false);
  const wide = useMediaQuery('(min-width: 900px)');

  const { reports, loading, error, reload } = useReports({ classCode, source });
  const journeyList = useJourneyList(layer === 'journeys');
  const chosen = useJourney(layer === 'journeys' ? journeyId : null);
  const track = useMemo(() => prepareTrack(chosen.journey?.track), [chosen.journey]);
  const journeyRoutes = useMemo(() => {
    if (layer !== 'journeys') return [];
    if (chosen.journey && track.latlngs.length > 1) {
      return [{ id: chosen.journey.id, selected: true, latlngs: track.latlngs, startLabel: '0', endLabel: (chosen.journey.distance_m / 1000).toFixed(1) }];
    }
    return journeyList.journeys.filter((j) => j.route_preview?.length > 1).map((j) => ({ id: j.id, selected: false, latlngs: j.route_preview }));
  }, [layer, chosen.journey, track, journeyList.journeys]);
  const scrubPoint = chosen.journey ? pointAtFraction(track.clean, scrub) : null;
  const journeyReportIds = useMemo(() => new Set((chosen.journey?.reports || []).map((r) => r.id)), [chosen.journey]);
  const shown = useMemo(
    () => reports.filter((r) => (!duplicatesOnly || r.is_potential_duplicate) && peakConfidence(r) * 100 >= minConfidence),
    [reports, duplicatesOnly, minConfidence]
  );
  const ready = !loading && !error;
  const mapReports = ready ? shown : [];

  const selected = mapReports.find((r) => r.id === selectedId) || null;
  const group = !selected && groupIds ? mapReports.filter((r) => groupIds.includes(r.id)) : [];
  const missing = ready && selectedId && !selected;
  const filters = { classCode, source, minConfidence, duplicatesOnly };
  const activeFilters = [
    classCode !== 'ALL' && DAMAGE_CLASSES[classCode].name,
    source !== 'ALL' && getSourceLabel(source),
    minConfidence > 0 && `${minConfidence}%+ confidence`,
    duplicatesOnly && 'Possible duplicates',
  ].filter(Boolean);

  useEffect(() => {
    if (reportParam) setSelectedId(reportParam);
  }, [reportParam]);

  // A selected report is brought into view in the list, even beyond the first page.
  useEffect(() => {
    if (!selected) return;
    const index = shown.indexOf(selected);
    if (index >= limit) setLimit(Math.ceil((index + 1) / LIST_PAGE) * LIST_PAGE);
    else listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selected?.id, limit]);

  function clearSelection() {
    setSelectedId(null);
    setGroupIds(null);
    if (reportParam) {
      const next = new URLSearchParams(searchParams);
      next.delete('report');
      setSearchParams(next, { replace: true });
    }
  }

  function changeFilters(patch) {
    setSelectedId(null);
    setGroupIds(null);
    setLimit(LIST_PAGE);
    if ('source' in patch) setSource(patch.source);
    if ('minConfidence' in patch) setMinConfidence(patch.minConfidence);
    if ('duplicatesOnly' in patch) setDuplicatesOnly(patch.duplicatesOnly);
    const next = new URLSearchParams(searchParams);
    next.delete('report');
    if ('classCode' in patch) {
      if (patch.classCode === 'ALL') next.delete('class');
      else next.set('class', patch.classCode);
    }
    setSearchParams(next, { replace: true });
  }

  const resetFilters = () => changeFilters({ classCode: 'ALL', source: 'ALL', minConfidence: 0, duplicatesOnly: false });

  function select(id, fromList = false) {
    openedFromList.current = fromList;
    setSelectedId(id);
    setGroupIds(null);
    setView('map');
  }

  /** Focus goes back to the report's row when it is on screen, otherwise to the map. */
  function restoreFocus(id) {
    requestAnimationFrame(() => {
      const row = id && listRef.current?.querySelector(`[data-report-id="${CSS.escape(String(id))}"]`);
      if (row && row.getClientRects().length) row.focus();
      else stageRef.current?.querySelector('.hazard-canvas')?.focus({ preventScroll: true });
    });
  }

  function closeDetail() {
    const id = selectedId;
    clearSelection();
    if (openedFromList.current && !wide) setView('list');
    openedFromList.current = false;
    restoreFocus(id);
  }

  function closeGroup() {
    setGroupIds(null);
    restoreFocus(null);
  }

  function chooseJourney(id) {
    setJourneyId(id);
    setScrub(0);
    setSelectedId(null);
    setView('map');
  }

  function closeJourney() {
    setJourneyId(null);
    if (journeyParam) {
      const next = new URLSearchParams(searchParams);
      next.delete('journey');
      setSearchParams(next, { replace: true });
    }
  }

  function changeLayer(next) {
    setLayer(next);
    setSelectedId(null);
    setGroupIds(null);
    if (next === 'reports') closeJourney();
  }

  const journeysOn = layer === 'journeys';
  const countText = journeysOn ? (journeyList.loading ? 'Loading journeys…' : journeyList.error ? 'Journeys unavailable' : plural(journeyList.journeys.length, 'journey')) : loading ? 'Loading reports…' : error ? 'Reports unavailable' : plural(shown.length, 'report');
  const journeyOpen = Boolean(journeysOn && chosen.journey && !selected);
  const detailOpen = Boolean(selected || group.length || journeyOpen);

  return (
    <div className={`mapx ${detailOpen ? 'has-detail' : ''}`} data-view={wide ? 'both' : view}>
      <div className="mapx-head">
        <h1>Hazard map</h1>
        {journeysAvailable && (
          <div className="layer-switch" role="group" aria-label="Map layer">
            <button type="button" aria-pressed={!journeysOn} onClick={() => changeLayer('reports')}>
              Reports
            </button>
            <button type="button" aria-pressed={journeysOn} onClick={() => changeLayer('journeys')}>
              My journeys
            </button>
          </div>
        )}
        {!wide && !journeysOn && (
          <div className="mapx-switches">
            <Button icon={SlidersHorizontal} onClick={() => setFiltersOpen(true)} aria-haspopup="dialog">
              Filters{activeFilters.length ? ` (${activeFilters.length})` : ''}
            </Button>
            <Button
              icon={view === 'map' ? List : MapIcon}
              onClick={() => {
                clearSelection();
                setView(view === 'map' ? 'list' : 'map');
              }}
            >
              {view === 'map' ? 'List' : 'Map'}
            </Button>
          </div>
        )}
      </div>

      {wide && !journeysOn && (
        <div className="mapx-filters">
          <MapFilters filters={filters} onChange={changeFilters} />
        </div>
      )}

      <div className="mapx-summary filter-summary">
        <p aria-live="polite">
          <b>{countText}</b>
          {activeFilters.length > 0 && <span className="muted"> • {activeFilters.join(' • ')}</span>}
        </p>
        {!journeysOn && activeFilters.length > 0 && (
          <Button variant="quiet" onClick={resetFilters}>
            Reset
          </Button>
        )}
      </div>

      <div className="mapx-list" ref={listRef}>
        {journeysOn && (
          <JourneyList
            journeys={journeyList.journeys}
            loading={journeyList.loading}
            error={journeyList.error}
            onRetry={journeyList.reload}
            selectedId={journeyId}
            onSelect={chooseJourney}
            onDeleted={(id) => {
              if (id === journeyId) closeJourney();
              journeyList.reload();
              reload();
            }}
          />
        )}
        {!journeysOn && <>
        {missing && (
          <div className="mapx-notice">
            <Alert tone="warn" title="That report isn't in these results" actions={<Button onClick={activeFilters.length ? resetFilters : clearSelection}>{activeFilters.length ? 'Reset filters' : 'Dismiss'}</Button>}>
              It may have been deleted, or the filters hide it.
            </Alert>
          </div>
        )}
        {loading && <SkeletonRows rows={5} />}
        {error && <ErrorState {...describeLoadError(error)} onRetry={reload} />}
        {ready && shown.length === 0 && (
          <EmptyState
            icon={SearchX}
            title={activeFilters.length ? 'No reports match' : 'No reports yet'}
            action={
              activeFilters.length ? (
                <Button onClick={resetFilters}>Reset filters</Button>
              ) : (
                <Button to="/report">Report damage</Button>
              )
            }
          >
            {activeFilters.length ? 'Try a different damage type, source or confidence.' : 'Reports appear here once they are sent.'}
          </EmptyState>
        )}
        {ready && shown.length > 0 && (
          <>
            <ul>
              {shown.slice(0, limit).map((report) => (
                <li key={report.id}>
                  <ReportRow report={report} selected={report.id === selectedId} onSelect={() => select(report.id, !wide)} />
                </li>
              ))}
            </ul>
            {shown.length > limit && (
              <div className="more">
                <Button onClick={() => setLimit(limit + LIST_PAGE)}>Show more ({shown.length - limit} left)</Button>
              </div>
            )}
          </>
        )}
        </>}
      </div>

      <div className="mapx-stage" ref={stageRef}>
        <HazardMap
          reports={mapReports}
          selectedReportId={selectedId}
          onSelectReport={(id) => select(id)}
          onSelectGroup={(ids) => {
            clearSelection();
            setGroupIds(ids);
          }}
          journeys={journeyRoutes}
          onSelectJourney={chooseJourney}
          scrubAt={scrubPoint ? [scrubPoint.lat, scrubPoint.lng] : null}
          highlightIds={journeyReportIds}
        />
        {!wide && !journeysOn && view === 'map' && (error || (ready && shown.length === 0) || missing) && (
          <div className="mapx-overlay">
            {error ? (
              <Alert tone="bad" title={describeLoadError(error).title} actions={<Button onClick={reload}>Try again</Button>}>
                {describeLoadError(error).message}
              </Alert>
            ) : missing ? (
              <Alert tone="warn" title="That report isn't in these results" actions={<Button onClick={activeFilters.length ? resetFilters : clearSelection}>{activeFilters.length ? 'Reset filters' : 'Dismiss'}</Button>} />
            ) : (
              <Alert tone="info" title={activeFilters.length ? 'No reports match' : 'No reports yet'} actions={activeFilters.length > 0 && <Button onClick={resetFilters}>Reset filters</Button>} />
            )}
          </div>
        )}
      </div>

      {journeyOpen && <JourneyPanel journey={chosen.journey} track={track} scrub={scrub} onScrub={setScrub} onClose={closeJourney} onSelectReport={(id) => select(id)} />}
      {selected && <ReportPanel report={selected} onClose={closeDetail} onInspect={setInspecting} />}
      {group.length > 0 && <GroupPanel reports={group} onClose={closeGroup} onSelect={(id) => select(id)} />}

      {!wide && filtersOpen && (
        <Dialog
          title="Filters"
          onClose={() => setFiltersOpen(false)}
          footer={
            <div className="dialog-actions">
              <Button onClick={resetFilters} disabled={!activeFilters.length}>
                Reset
              </Button>
              <Button variant="primary" onClick={() => setFiltersOpen(false)}>
                {loading ? 'Show reports' : `Show ${plural(shown.length, 'report')}`}
              </Button>
            </div>
          }
        >
          <MapFilters filters={filters} onChange={changeFilters} />
        </Dialog>
      )}

      <ReportDetailModal
        report={inspecting}
        onClose={() => setInspecting(null)}
        onLocate={(report) => {
          setInspecting(null);
          select(report.id);
        }}
      />
    </div>
  );
}
