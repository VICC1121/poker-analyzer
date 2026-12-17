import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FilterState,
  ParsedHand,
  Position,
  PotType,
} from './types/poker';
import {
  BreakdownTab,
  buildBreakdown,
  buildGraphSeries,
  buildHeatmap,
  filterHands,
} from './engine/stats';
import { parseNatural8Text } from './engine/natural8Parser';
import { ResultsGraph } from './components/ResultsGraph';
import { BreakdownTable } from './components/BreakdownTable';
import { Heatmap } from './components/Heatmap';
import { HandsList } from './components/HandsList';
import { HandsPage } from './components/HandsPage';
import { HandReplayer } from './components/HandReplayer';
import { UploadsView } from './components/UploadsView';
import { UploadDrawer } from './components/UploadDrawer';
import {
  Layers,
  LineChart,
  RotateCcw,
  Search,
  Spade,
  Upload,
  X,
} from 'lucide-react';

type NavTab = 'hands' | 'results' | 'uploads';

const INITIAL_FILTER: FilterState = {
  gameType: 'All',
  dateFrom: '',
  dateTo: '',
  positions: [],
  potTypes: [],
  buyIns: [],
  months: [],
  combo: null,
  search: '',
  streetAction: 'All',
};

export const App: React.FC = () => {
  const [nav, setNav] = useState<NavTab>('results');
  const [hands, setHands] = useState<ParsedHand[]>([]);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTER);
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('Position');
  const [activeHand, setActiveHand] = useState<ParsedHand | null>(null);
  const [uploadDrawerOpen, setUploadDrawerOpen] = useState(false);
  const storageReady = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const api = (window as unknown as {
        electronAPI?: { loadHands?: () => Promise<ParsedHand[]> };
      }).electronAPI;
      let saved: ParsedHand[] = [];
      if (api?.loadHands) {
        saved = await api.loadHands();
      } else {
        try {
          const raw = localStorage.getItem('poker_analyzer_hands');
          if (raw) saved = JSON.parse(raw);
        } catch {
          saved = [];
        }
      }
      if (!cancelled) {
        if (Array.isArray(saved) && saved.length > 0) {
          setHands(saved);
        }
        storageReady.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!storageReady.current) return;
    const api = (window as unknown as {
      electronAPI?: { saveHands?: (h: ParsedHand[]) => Promise<boolean> };
    }).electronAPI;
    if (api?.saveHands) {
      api.saveHands(hands);
    } else {
      try {
        localStorage.setItem('poker_analyzer_hands', JSON.stringify(hands));
      } catch {
        // Ignore quota errors in browser fallback
      }
    }
  }, [hands]);

  const filteredHands = useMemo(() => filterHands(hands, filters), [hands, filters]);
  const graphSummary = useMemo(() => buildGraphSeries(filteredHands), [filteredHands]);
  const breakdownRows = useMemo(
    () => buildBreakdown(filteredHands, breakdownTab),
    [filteredHands, breakdownTab]
  );
  const heatmapData = useMemo(() => buildHeatmap(filteredHands), [filteredHands]);

  const handleImportTexts = (files: { name: string; content: string }[]) => {
    const newParsed: ParsedHand[] = [];

    for (const f of files) {
      const parsed = parseNatural8Text(f.content);
      newParsed.push(...parsed);
    }

    if (newParsed.length === 0) return;

    setHands((prev) => {
      const map = new Map<string, ParsedHand>();
      for (const h of prev) map.set(h.id, h);
      for (const h of newParsed) map.set(h.id, h);
      return Array.from(map.values()).sort((a, b) => a.timestamp - b.timestamp);
    });
    setNav('results');
  };

  const handleOpenUploadDrawer = () => {
    setUploadDrawerOpen(true);
  };

  const handleToggleBreakdownKey = (key: string) => {
    setFilters((prev) => {
      if (breakdownTab === 'Position') {
        const pos = key as Position;
        const exists = prev.positions.includes(pos);
        return {
          ...prev,
          positions: exists ? prev.positions.filter((p) => p !== pos) : [...prev.positions, pos],
        };
      }
      if (breakdownTab === 'Pot Type') {
        const pt = key as PotType;
        const exists = prev.potTypes.includes(pt);
        return {
          ...prev,
          potTypes: exists ? prev.potTypes.filter((p) => p !== pt) : [...prev.potTypes, pt],
        };
      }
      if (breakdownTab === 'Buy-In') {
        const exists = prev.buyIns.includes(key);
        return {
          ...prev,
          buyIns: exists ? prev.buyIns.filter((b) => b !== key) : [...prev.buyIns, key],
        };
      }
      const exists = prev.months.includes(key);
      return {
        ...prev,
        months: exists ? prev.months.filter((m) => m !== key) : [...prev.months, key],
      };
    });
  };

  const selectedBreakdownKeys =
    breakdownTab === 'Position'
      ? filters.positions
      : breakdownTab === 'Pot Type'
      ? filters.potTypes
      : breakdownTab === 'Buy-In'
      ? filters.buyIns
      : filters.months;

  const hasActiveFilters =
    filters.gameType !== 'All' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    filters.positions.length > 0 ||
    filters.potTypes.length > 0 ||
    filters.buyIns.length > 0 ||
    filters.months.length > 0 ||
    filters.combo !== null ||
    filters.search !== '' ||
    filters.streetAction !== 'All';

  const handleSaveNote = (handId: string, note: string) => {
    setHands((prev) => prev.map((h) => (h.id === handId ? { ...h, note } : h)));
    setActiveHand((prev) => (prev && prev.id === handId ? { ...prev, note } : prev));
  };

  const handleDeleteHand = (handId: string) => {
    setHands((prev) => prev.filter((h) => h.id !== handId));
    setActiveHand((prev) => (prev && prev.id === handId ? null : prev));
  };

  const handleDeleteHands = (handIds: string[]) => {
    const delSet = new Set(handIds);
    setHands((prev) => prev.filter((h) => !delSet.has(h.id)));
    setActiveHand((prev) => (prev && delSet.has(prev.id) ? null : prev));
  };

  const handleDeleteByDays = (days: string[]) => {
    const daySet = new Set(days);
    setHands((prev) => prev.filter((h) => !daySet.has(h.dateStr.slice(0, 10))));
  };

  const handleAddNoteToHands = (handIds: string[], note: string) => {
    const idSet = new Set(handIds);
    setHands((prev) => prev.map((h) => (idSet.has(h.id) ? { ...h, note } : h)));
  };

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', backgroundColor: '#0b0c10' }}>
      {/* Left Navigation Rail */}
      <aside
        style={{
          width: 68,
          backgroundColor: '#08090c',
          borderRight: '1px solid #1c1f29',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          paddingTop: 14,
          gap: 6,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 8,
            background: 'linear-gradient(135deg, #22c55e, #15803d)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 14,
            color: '#052e16',
          }}
          title="Poker Analyzer"
        >
          <Spade size={20} fill="#052e16" />
        </div>

        <NavButton
          active={nav === 'hands'}
          onClick={() => setNav('hands')}
          icon={<Layers size={18} />}
          label="HANDS"
        />
        <NavButton
          active={nav === 'results'}
          onClick={() => setNav('results')}
          icon={<LineChart size={18} />}
          label="RESULTS"
        />
        <NavButton
          active={nav === 'uploads'}
          onClick={() => setNav('uploads')}
          icon={<Upload size={18} />}
          label="UPLOADS"
        />
      </aside>

      {/* Main Content */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
        {nav === 'uploads' ? (
          <UploadsView
            hands={hands}
            onImportTexts={handleImportTexts}
            onOpenUploadDrawer={handleOpenUploadDrawer}
            onDeleteByDays={handleDeleteByDays}
            onGoResults={() => setNav('results')}
          />
        ) : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '12px 16px', gap: 10, minHeight: 0 }}>
            {/* Top Bar */}
            <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#f8fafc' }}>
                  {nav === 'results' ? 'Results' : 'Hands'}
                </h1>

                <div
                  style={{
                    display: 'flex',
                    backgroundColor: '#14171f',
                    border: '1px solid #222736',
                    borderRadius: 6,
                    padding: 2,
                  }}
                >
                  {(['All', 'Tournament', 'Cash'] as const).map((gt) => (
                    <button
                      key={gt}
                      onClick={() => setFilters((f) => ({ ...f, gameType: gt }))}
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                        fontWeight: 600,
                        border: 'none',
                        borderRadius: 4,
                        cursor: 'pointer',
                        backgroundColor: filters.gameType === gt ? '#242938' : 'transparent',
                        color: filters.gameType === gt ? '#f8fafc' : '#94a3b8',
                      }}
                    >
                      {gt}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
                  style={dateInputStyle}
                  title="From Date"
                />
                <span style={{ color: '#64748b' }}>-</span>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
                  style={dateInputStyle}
                  title="To Date"
                />

                <button
                  onClick={handleOpenUploadDrawer}
                  style={{
                    backgroundColor: '#22c55e',
                    border: 'none',
                    color: '#052e16',
                    borderRadius: 6,
                    padding: '6px 14px',
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    marginLeft: 6,
                  }}
                >
                  <Upload size={14} />
                  Upload
                </button>
              </div>
            </header>

            {/* Filters Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600, marginRight: 4 }}>
                  Filters
                </span>
                {(['All', 'Saw Flop', 'All-In', 'Showdown', '3-Bet+'] as const).map((sa) => (
                  <button
                    key={sa}
                    onClick={() => setFilters((f) => ({ ...f, streetAction: sa }))}
                    style={{
                      padding: '4px 10px',
                      fontSize: 11,
                      fontWeight: 600,
                      borderRadius: 5,
                      border: '1px solid #242938',
                      cursor: 'pointer',
                      backgroundColor: filters.streetAction === sa ? '#242938' : '#14171f',
                      color: filters.streetAction === sa ? '#f8fafc' : '#94a3b8',
                    }}
                  >
                    {sa}
                  </button>
                ))}

                {filters.combo && (
                  <span style={chipStyle} onClick={() => setFilters((f) => ({ ...f, combo: null }))}>
                    Hand: {filters.combo} <X size={11} />
                  </span>
                )}
                {filters.positions.length > 0 && (
                  <span style={chipStyle} onClick={() => setFilters((f) => ({ ...f, positions: [] }))}>
                    Pos: {filters.positions.join(',')} <X size={11} />
                  </span>
                )}
                {filters.potTypes.length > 0 && (
                  <span style={chipStyle} onClick={() => setFilters((f) => ({ ...f, potTypes: [] }))}>
                    Pot: {filters.potTypes.join(',')} <X size={11} />
                  </span>
                )}
                {hasActiveFilters && (
                  <button
                    onClick={() => setFilters(INITIAL_FILTER)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#94a3b8',
                      fontSize: 11,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <RotateCcw size={12} />
                    Reset
                  </button>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  backgroundColor: '#14171f',
                  border: '1px solid #222736',
                  borderRadius: 6,
                  padding: '4px 8px',
                  gap: 6,
                  width: 220,
                }}
              >
                <Search size={13} color="#64748b" />
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                  placeholder="Search ID, combo, note..."
                  style={{
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#e2e8f0',
                    fontSize: 12,
                    width: '100%',
                  }}
                />
              </div>
            </div>

            {/* Body */}
            {hands.length === 0 ? (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'linear-gradient(180deg, #151923 0%, #11141c 100%)',
                  border: '1px dashed #2a3145',
                  borderRadius: 12,
                  gap: 12,
                  padding: 32,
                  textAlign: 'center',
                }}
              >
                <Upload size={38} color="#22c55e" />
                <div style={{ fontSize: 17, fontWeight: 700, color: '#f8fafc' }}>
                  No Hand Histories Loaded
                </div>
                <div style={{ fontSize: 13, color: '#94a3b8', maxWidth: 420 }}>
                  Import your `.txt` hand history files to view your Results graph, Breakdown stats, 13×13 Heatmap, and Hand Replayer.
                </div>
                <button
                  onClick={handleOpenUploadDrawer}
                  style={{
                    marginTop: 6,
                    background: 'linear-gradient(90deg, #22c55e, #16a34a)',
                    border: 'none',
                    color: '#052e16',
                    borderRadius: 8,
                    padding: '10px 20px',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Upload size={16} />
                  Upload .txt Files
                </button>
              </div>
            ) : nav === 'results' ? (
              <div
                style={{
                  flex: 1,
                  display: 'grid',
                  gridTemplateColumns: '1fr 404px',
                  gap: 12,
                  minHeight: 0,
                }}
              >
                {/* Left Column: Graph + Bottom Split */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateRows: 'minmax(270px, 1.05fr) minmax(260px, 1fr)',
                    gap: 12,
                    minHeight: 0,
                  }}
                >
                  <ResultsGraph summary={graphSummary} />

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.05fr 1fr',
                      gap: 12,
                      minHeight: 0,
                    }}
                  >
                    <BreakdownTable
                      tab={breakdownTab}
                      onTabChange={setBreakdownTab}
                      rows={breakdownRows}
                      selectedKeys={selectedBreakdownKeys}
                      onToggleKey={handleToggleBreakdownKey}
                    />
                    <Heatmap
                      data={heatmapData}
                      selectedCombo={filters.combo}
                      onSelectCombo={(combo) => setFilters((f) => ({ ...f, combo }))}
                    />
                  </div>
                </div>

                {/* Right Column: Hands List */}
                <HandsList hands={filteredHands} onSelectHand={setActiveHand} />
              </div>
            ) : (
              /* Full-width Hands View */
              <HandsPage
                hands={filteredHands}
                onSelectHand={setActiveHand}
                onDeleteHands={handleDeleteHands}
                onAddNoteToHands={handleAddNoteToHands}
              />
            )}
          </div>
        )}
      </main>

      {/* Hand Replayer Modal */}
      {activeHand && (
        <HandReplayer
          hand={activeHand}
          onClose={() => setActiveHand(null)}
          onSaveNote={handleSaveNote}
          onDeleteHand={handleDeleteHand}
        />
      )}

      {/* Slide-over Upload Drawer */}
      <UploadDrawer
        open={uploadDrawerOpen}
        onClose={() => setUploadDrawerOpen(false)}
        onImportTexts={handleImportTexts}
      />
    </div>
  );
};

const NavButton: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    onClick={onClick}
    style={{
      width: 54,
      padding: '10px 4px',
      borderRadius: 8,
      border: 'none',
      cursor: 'pointer',
      backgroundColor: active ? '#1b202c' : 'transparent',
      color: active ? '#22c55e' : '#64748b',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4,
    }}
  >
    {icon}
    <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 0.4 }}>{label}</span>
  </button>
);

const dateInputStyle: React.CSSProperties = {
  backgroundColor: '#14171f',
  border: '1px solid #222736',
  borderRadius: 6,
  padding: '5px 8px',
  color: '#cbd5e1',
  fontSize: 12,
  colorScheme: 'dark',
};

const chipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '3px 8px',
  borderRadius: 5,
  fontSize: 11,
  fontWeight: 600,
  backgroundColor: 'rgba(34, 197, 94, 0.14)',
  color: '#22c55e',
  border: '1px solid rgba(34, 197, 94, 0.3)',
  cursor: 'pointer',
};
