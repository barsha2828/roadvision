import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Camera, ClipboardList, RotateCcw, Search, SearchX, X } from 'lucide-react';
import ReportDetailModal from '../components/ReportDetailModal';
import ReportRow from '../components/ReportRow';
import Button from '../components/ui/Button';
import { DamageSummary } from '../components/ui/Damage';
import { EmptyState, ErrorState, SkeletonRows } from '../components/ui/Feedback';
import { SelectField, TextField } from '../components/ui/Field';
import ReportImage from '../components/ui/ReportImage';
import { DuplicateFlag, ReportBadge } from '../components/ui/Status';
import { useToast } from '../components/ui/Toast';
import { DAMAGE_CLASSES, DAMAGE_CLASS_LIST } from '../constants/damageTypes';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useReports } from '../hooks/useReports';
import { describeLoadError } from '../lib/errors';
import { formatDate, formatDateTime, plural, shortId, toPercent } from '../lib/format';
import { CONFIDENCE_FLOORS, getSourceLabel, peakConfidence, REPORT_SOURCES, reportTitle } from '../lib/reports';
import { deleteReport, isMockMode, resetMockReports } from '../services/api';

const PAGE = 60;
const SORTS = {
  newest: { label: 'Newest first', compare: (a, b) => new Date(b.created_at) - new Date(a.created_at) },
  oldest: { label: 'Oldest first', compare: (a, b) => new Date(a.created_at) - new Date(b.created_at) },
  confidence: { label: 'Highest confidence', compare: (a, b) => peakConfidence(b) - peakConfidence(a) },
};

function matches(report, query) {
  return [report.id, report.address_label, report.notes].some((value) => String(value || '').toLowerCase().includes(query));
}

export default function HistoryPage() {
  const [search, setSearch] = useState('');
  const [classCode, setClassCode] = useState('ALL');
  const [source, setSource] = useState('ALL');
  const [minConfidence, setMinConfidence] = useState(0);
  const [sort, setSort] = useState('newest');
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState(null);
  const wide = useMediaQuery('(min-width: 900px)');
  const toast = useToast();
  const headingRef = useRef(null);
  const { reports, loading, error, reload, setReports } = useReports({ classCode, source });
  const mock = isMockMode();

  const query = search.trim().toLowerCase();
  const results = useMemo(
    () => reports.filter((r) => peakConfidence(r) * 100 >= minConfidence && (!query || matches(r, query))).sort(SORTS[sort].compare),
    [reports, query, sort, minConfidence]
  );
  const ready = !loading && !error;
  const filtered = classCode !== 'ALL' || source !== 'ALL';
  const activeFilters = [
    query && `“${search.trim()}”`,
    classCode !== 'ALL' && DAMAGE_CLASSES[classCode].name,
    source !== 'ALL' && getSourceLabel(source),
    minConfidence > 0 && `${minConfidence}%+ confidence`,
  ].filter(Boolean);

  function update(setter) {
    return (value) => {
      setter(value);
      setLimit(PAGE);
    };
  }

  function resetFilters() {
    setSearch('');
    setClassCode('ALL');
    setSource('ALL');
    setMinConfidence(0);
    setLimit(PAGE);
  }

  function resetSamples() {
    const samples = resetMockReports();
    resetFilters();
    setReports(samples);
    toast('Sample reports restored.');
  }

  async function remove(reportId) {
    let remaining = null;
    try {
      remaining = await deleteReport(reportId);
    } catch (failure) {
      // deleteReport reloads the list afterwards. If only that reload failed, the report is gone.
      // Anything else is a real delete failure, which the dialog explains.
      if (!String(failure.message).startsWith('Failed to load reports')) throw failure;
    }
    // The API call returns the unfiltered list, so filtered views are fetched again.
    if (filtered || !remaining) reload();
    else setReports(remaining);
    setSelected(null);
    toast('Report deleted.');
    // The row that opened the dialog no longer exists, so focus moves to the page heading.
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  }

  const countText = loading
    ? 'Loading reports…'
    : error
      ? 'Reports unavailable'
      : query
        ? `${results.length} of ${plural(reports.length, 'report')} match`
        : plural(results.length, 'report');

  function sortHeader(label, options) {
    const active = options.includes(sort);
    const nextSort = options[(options.indexOf(sort) + 1) % options.length];
    const ascending = sort === 'oldest';
    const Arrow = ascending ? ArrowUp : ArrowDown;
    return (
      <th scope="col" aria-sort={active ? (ascending ? 'ascending' : 'descending') : 'none'}>
        <button type="button" className="sort-button" onClick={() => update(setSort)(nextSort)}>
          {label}
          {active && <Arrow size={16} aria-hidden="true" />}
        </button>
      </th>
    );
  }

  return (
    <div className="page history">
      <div className="page-head">
        <h1 ref={headingRef} tabIndex={-1}>
          Report history
        </h1>
        {mock && (
          <Button variant="quiet" icon={RotateCcw} onClick={resetSamples}>
            Reset sample data
          </Button>
        )}
      </div>

      <div className="history-filters" role="search">
        <TextField
          className="history-search"
          label="Search reports"
          type="search"
          icon={Search}
          placeholder="Street, notes or report ID"
          value={search}
          onChange={(e) => update(setSearch)(e.target.value)}
          trailing={search && <Button variant="quiet" icon={X} aria-label="Clear search" onClick={() => update(setSearch)('')} />}
        />
        <SelectField label="Damage type" value={classCode} onChange={(e) => update(setClassCode)(e.target.value)}>
          <option value="ALL">All types</option>
          {DAMAGE_CLASS_LIST.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name} ({item.code})
            </option>
          ))}
        </SelectField>
        <SelectField label="Source" value={source} onChange={(e) => update(setSource)(e.target.value)}>
          <option value="ALL">All sources</option>
          {REPORT_SOURCES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </SelectField>
        <SelectField label="Model confidence" value={minConfidence} onChange={(e) => update(setMinConfidence)(Number(e.target.value))}>
          <option value={0}>Any confidence</option>
          {CONFIDENCE_FLOORS.map((value) => (
            <option key={value} value={value}>
              {value}% or higher
            </option>
          ))}
        </SelectField>
        <SelectField label="Sort by" value={sort} onChange={(e) => update(setSort)(e.target.value)}>
          {Object.entries(SORTS).map(([value, item]) => (
            <option key={value} value={value}>
              {item.label}
            </option>
          ))}
        </SelectField>
      </div>

      <div className="filter-summary">
        <p aria-live="polite">
          <b>{countText}</b>
          {activeFilters.length > 0 && <span className="muted break"> • {activeFilters.join(' • ')}</span>}
        </p>
        {activeFilters.length > 0 && (
          <Button variant="quiet" onClick={resetFilters}>
            Reset
          </Button>
        )}
      </div>

      <div className="history-results">
        {loading && <SkeletonRows rows={6} />}
        {error && <ErrorState {...describeLoadError(error)} onRetry={reload} />}
        {ready && results.length === 0 && (
          activeFilters.length ? (
            <EmptyState icon={SearchX} title="No reports match" action={<Button onClick={resetFilters}>Reset filters</Button>}>
              Try fewer words or a different filter.
            </EmptyState>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="No reports yet"
              action={
                <Button icon={Camera} to="/report">
                  Create the first report
                </Button>
              }
            />
          )
        )}

        {ready && results.length > 0 && !wide && (
          <ul>
            {results.slice(0, limit).map((report) => (
              <li key={report.id}>
                <ReportRow report={report} onSelect={setSelected} />
              </li>
            ))}
          </ul>
        )}

        {ready && results.length > 0 && wide && (
          <table className="report-table">
            <caption className="sr-only">Road damage reports</caption>
            <thead>
              <tr>
                <th scope="col">Location</th>
                <th scope="col">Damage</th>
                {sortHeader('Top confidence', ['confidence'])}
                <th scope="col">Source</th>
                {sortHeader('Reported', ['newest', 'oldest'])}
              </tr>
            </thead>
            <tbody>
              {results.slice(0, limit).map((report) => (
                <tr key={report.id} onClick={() => setSelected(report)}>
                  <td>
                    <button
                      type="button"
                      className="table-open"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected(report);
                      }}
                    >
                      <ReportImage src={report.image_url} className="table-thumb" />
                      <span>
                        <span className="report-row-title">{reportTitle(report)}</span>
                        <span className="muted small" title={report.id}>
                          {shortId(report.id)}
                        </span>
                      </span>
                    </button>
                    {report.notes && <p className="table-notes muted small">{report.notes}</p>}
                  </td>
                  <td>
                    <DamageSummary detections={report.detections} limit={3} />
                  </td>
                  <td className="table-score">{report.detections?.length ? `${toPercent(peakConfidence(report))}%` : '—'}</td>
                  <td>
                    <span className="table-status">
                      <ReportBadge report={report} />
                      {report.is_potential_duplicate && <DuplicateFlag />}
                    </span>
                  </td>
                  <td className="table-date" title={formatDateTime(report.created_at)}>
                    {formatDate(report.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {ready && results.length > limit && (
          <div className="more">
            <Button onClick={() => setLimit(limit + PAGE)}>
              Show more ({results.length - limit} left)
            </Button>
          </div>
        )}
      </div>

      <ReportDetailModal report={selected} onClose={() => setSelected(null)} onDelete={remove} />
    </div>
  );
}
