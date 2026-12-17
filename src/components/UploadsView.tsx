import React, { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { ParsedHand } from '../types/poker';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileUp,
  FolderOpen,
  Layers,
  Trash2,
} from 'lucide-react';

export interface ImportedFileLog {
  name: string;
  handsCount: number;
  importedAt: string;
}

interface UploadsViewProps {
  hands: ParsedHand[];
  onImportTexts: (files: { name: string; content: string }[]) => void;
  onDeleteByDays: (days: string[]) => void;
  onGoResults: () => void;
}

interface DayGroupRow {
  day: string;
  hands: number;
  sdCount: number;
  allInCount: number;
  nsdCount: number;
  netBB: number;
  evBB: number;
}

export const UploadsView: React.FC<UploadsViewProps> = ({
  hands,
  onImportTexts,
  onDeleteByDays,
  onGoResults,
}) => {
  const [dragging, setDragging] = useState(false);
  const [selectedDays, setSelectedDays] = useState<Set<string>>(new Set());
  const [confirmDeleteDays, setConfirmDeleteDays] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const inputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const extractZipBase64 = async (base64: string): Promise<{ name: string; content: string }[]> => {
    const zip = await JSZip.loadAsync(base64, { base64: true });
    const out: { name: string; content: string }[] = [];
    for (const [entryName, entry] of Object.entries(zip.files)) {
      if (!entry.dir && entryName.toLowerCase().endsWith('.txt')) {
        out.push({ name: entryName, content: await entry.async('string') });
      }
    }
    return out;
  };

  const handleDropFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const api = (window as unknown as {
      electronAPI?: {
        getPathForFile?: (file: File) => string;
        readDroppedPaths?: (paths: string[]) => Promise<{ name: string; content: string; isZip?: boolean; base64?: string }[]>;
      };
    }).electronAPI;

    if (api?.getPathForFile && api?.readDroppedPaths) {
      const paths: string[] = [];
      for (let i = 0; i < fileList.length; i++) {
        const p = api.getPathForFile(fileList[i]);
        if (p) paths.push(p);
      }
      if (paths.length > 0) {
        const files = await api.readDroppedPaths(paths);
        const loaded: { name: string; content: string }[] = [];
        for (const f of files) {
          if (f.isZip && f.base64) {
            loaded.push(...(await extractZipBase64(f.base64)));
          } else if (f.content) {
            loaded.push({ name: f.name, content: f.content });
          }
        }
        if (loaded.length > 0) {
          onImportTexts(loaded);
          return;
        }
      }
    }

    // Fallback for browser / non-Electron
    const loaded: { name: string; content: string }[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      const lower = f.name.toLowerCase();
      if (lower.endsWith('.txt')) {
        loaded.push({ name: f.name, content: await f.text() });
      } else if (lower.endsWith('.zip')) {
        const buf = await f.arrayBuffer();
        const zip = await JSZip.loadAsync(buf);
        for (const [entryName, entry] of Object.entries(zip.files)) {
          if (!entry.dir && entryName.toLowerCase().endsWith('.txt')) {
            loaded.push({ name: entryName, content: await entry.async('string') });
          }
        }
      }
    }
    if (loaded.length > 0) onImportTexts(loaded);
  };

  const handleOpenPicker = async () => {
    const api = (window as unknown as {
      electronAPI?: {
        openHandFiles: () => Promise<{ name: string; content: string; isZip?: boolean; base64?: string }[]>;
      };
    }).electronAPI;
    if (api?.openHandFiles) {
      const files = await api.openHandFiles();
      const loaded: { name: string; content: string }[] = [];
      for (const f of files) {
        if (f.isZip && f.base64) {
          loaded.push(...(await extractZipBase64(f.base64)));
        } else if (f.content) {
          loaded.push({ name: f.name, content: f.content });
        }
      }
      if (loaded.length > 0) onImportTexts(loaded);
    } else {
      inputRef.current?.click();
    }
  };

  const handleOpenFolder = async () => {
    const api = (window as unknown as {
      electronAPI?: {
        openHandFolder?: () => Promise<{ name: string; content: string; isZip?: boolean; base64?: string }[]>;
      };
    }).electronAPI;
    if (api?.openHandFolder) {
      const files = await api.openHandFolder();
      const loaded: { name: string; content: string }[] = [];
      for (const f of files) {
        if (f.isZip && f.base64) {
          loaded.push(...(await extractZipBase64(f.base64)));
        } else if (f.content) {
          loaded.push({ name: f.name, content: f.content });
        }
      }
      if (loaded.length > 0) onImportTexts(loaded);
    } else {
      folderInputRef.current?.click();
    }
  };

  const { dayRows, totalSD, totalAllIn, totalNetBB, totalEvBB } = useMemo(() => {
    const map = new Map<string, DayGroupRow>();
    let sd = 0;
    let ai = 0;
    let net = 0;
    let ev = 0;

    for (const h of hands) {
      const day = h.dateStr.slice(0, 10);
      const cur = map.get(day) || {
        day,
        hands: 0,
        sdCount: 0,
        allInCount: 0,
        nsdCount: 0,
        netBB: 0,
        evBB: 0,
      };
      cur.hands += 1;
      if (h.isAllIn) {
        cur.allInCount += 1;
        ai += 1;
      } else if (h.wentToShowdown) {
        cur.sdCount += 1;
        sd += 1;
      } else {
        cur.nsdCount += 1;
      }
      if (h.wentToShowdown && h.isAllIn) sd += 1;
      cur.netBB += h.netBB;
      cur.evBB += h.evBB;
      net += h.netBB;
      ev += h.evBB;
      map.set(day, cur);
    }

    const rows = Array.from(map.values()).sort((a, b) => b.day.localeCompare(a.day));
    return { dayRows: rows, totalSD: sd, totalAllIn: ai, totalNetBB: net, totalEvBB: ev };
  }, [hands]);

  const totalPages = Math.max(1, Math.ceil(dayRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = dayRows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const allPageSelected =
    pageRows.length > 0 && pageRows.every((r) => selectedDays.has(r.day));

  const toggleDay = (day: string) => {
    setConfirmDeleteDays(false);
    setSelectedDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  };

  const togglePageAll = () => {
    setConfirmDeleteDays(false);
    setSelectedDays((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        pageRows.forEach((r) => next.delete(r.day));
      } else {
        pageRows.forEach((r) => next.add(r.day));
      }
      return next;
    });
  };

  const bb100 = hands.length > 0 ? (totalNetBB / hands.length) * 100 : 0;

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
        handleDropFiles(e.dataTransfer.files);
      }}
      style={{
        padding: '14px 18px',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#f8fafc' }}>
            Uploads
          </h1>
          <span
            style={{
              fontSize: 12,
              color: '#94a3b8',
              backgroundColor: '#14171f',
              border: '1px solid #222838',
              borderRadius: 6,
              padding: '4px 10px',
            }}
          >
            Grouped by <strong style={{ color: '#e2e8f0' }}>Day Played</strong>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={handleOpenPicker}
            style={{
              backgroundColor: '#1a1d26',
              border: '1px solid #2b303e',
              color: '#e5e7eb',
              borderRadius: 6,
              padding: '7px 12px',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <FileText size={14} />
            Pick a File
          </button>
          <button
            onClick={handleOpenFolder}
            style={{
              backgroundColor: '#22c55e',
              border: 'none',
              color: '#052e16',
              borderRadius: 6,
              padding: '7px 14px',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <FolderOpen size={14} />
            Pick a Folder
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".txt,.zip"
            style={{ display: 'none' }}
            onChange={(e) => handleDropFiles(e.target.files)}
          />
          <input
            ref={folderInputRef}
            type="file"
            // @ts-expect-error webkitdirectory is supported in Chromium
            webkitdirectory=""
            multiple
            style={{ display: 'none' }}
            onChange={(e) => handleDropFiles(e.target.files)}
          />
        </div>
      </div>

      {/* Summary KPI Cards (matching screenshot) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div style={summaryCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Layers size={16} color="#22c55e" />
              <span style={{ color: '#94a3b8', fontSize: 12 }}>Total Hands</span>
              <span className="tabular-nums" style={{ fontSize: 16, fontWeight: 800, color: '#f8fafc' }}>
                {hands.length.toLocaleString()}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={15} color="#22c55e" />
              <span style={{ color: '#94a3b8', fontSize: 12 }}>Showdowns</span>
              <span className="tabular-nums" style={{ fontSize: 16, fontWeight: 800, color: '#f8fafc' }}>
                {totalSD.toLocaleString()}
              </span>
            </div>
          </div>

          <button
            onClick={onGoResults}
            style={{
              backgroundColor: '#1e2330',
              border: '1px solid #2e364a',
              color: '#e2e8f0',
              borderRadius: 6,
              padding: '5px 12px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            See all stats
          </button>
        </div>

        <div style={summaryCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: '#94a3b8', fontSize: 12 }}>All-Ins</span>
              <span className="tabular-nums" style={{ fontSize: 16, fontWeight: 800, color: '#eab308' }}>
                {totalAllIn.toLocaleString()}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: '#94a3b8', fontSize: 12 }}>Win/Loss</span>
              <span
                className="tabular-nums"
                style={{ fontSize: 16, fontWeight: 800, color: totalNetBB >= 0 ? '#22c55e' : '#ef4444' }}
              >
                {totalNetBB >= 0 ? '+' : ''}
                {totalNetBB.toFixed(1)}bb
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: '#94a3b8', fontSize: 12 }}>All-in EV</span>
              <span
                className="tabular-nums"
                style={{ fontSize: 16, fontWeight: 800, color: totalEvBB >= 0 ? '#eab308' : '#ef4444' }}
              >
                {totalEvBB >= 0 ? '+' : ''}
                {totalEvBB.toFixed(1)}bb
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: '#94a3b8', fontSize: 12 }}>BB/100</span>
              <span
                className="tabular-nums"
                style={{ fontSize: 15, fontWeight: 700, color: bb100 >= 0 ? '#22c55e' : '#ef4444' }}
              >
                {bb100.toFixed(1)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Table or Dropzone */}
      {hands.length === 0 ? (
        <div
          onClick={handleOpenPicker}
          style={{
            flex: 1,
            border: `2px dashed ${dragging ? '#22c55e' : '#262b38'}`,
            backgroundColor: dragging ? 'rgba(34, 197, 94, 0.08)' : '#12141a',
            borderRadius: 10,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            gap: 10,
          }}
        >
          <FileUp size={38} color="#22c55e" />
          <div style={{ fontSize: 16, fontWeight: 700, color: '#f3f4f6' }}>
            Drag & drop `.txt`, `.zip`, or a folder here
          </div>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            Duplicate hand IDs are automatically deduplicated
          </div>
        </div>
      ) : (
        <>
          {/* Compact Dropzone Bar */}
          <div
            onClick={handleOpenPicker}
            style={{
              border: `1.5px dashed ${dragging ? '#22c55e' : '#262b38'}`,
              backgroundColor: dragging ? 'rgba(34, 197, 94, 0.1)' : '#12141a',
              borderRadius: 8,
              padding: '9px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: 'pointer',
              fontSize: 12,
              color: dragging ? '#22c55e' : '#9ca3af',
              transition: 'all 0.15s',
            }}
          >
            <FileUp size={15} color="#22c55e" />
            <span>
              Drag & drop <strong style={{ color: '#e5e7eb' }}>.txt</strong>, <strong style={{ color: '#e5e7eb' }}>.zip</strong>, or a <strong style={{ color: '#e5e7eb' }}>folder</strong> here to append
            </span>
          </div>

          <div
            style={{
              flex: 1,
              backgroundColor: '#12141a',
              border: `1px solid ${dragging ? '#22c55e' : '#222631'}`,
              borderRadius: 8,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              overflow: 'hidden',
            }}
          >
          <div style={{ flex: 1, overflowY: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead style={{ position: 'sticky', top: 0, backgroundColor: '#12151d', zIndex: 2 }}>
                <tr style={{ color: '#64748b', fontSize: 11, fontWeight: 600, borderBottom: '1px solid #1e2330', textAlign: 'left' }}>
                  <th style={{ padding: '10px 12px', width: 38 }}>
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={togglePageAll}
                      style={{ accentColor: '#22c55e', cursor: 'pointer' }}
                    />
                  </th>
                  <th style={{ padding: '10px 10px' }}>Day Played</th>
                  <th style={{ padding: '10px 10px', width: 70 }}>Status</th>
                  <th style={{ padding: '10px 10px', textAlign: 'right', width: 100 }}>Tracked</th>
                  <th style={{ padding: '10px 16px', width: 280 }}>Breakdown (SD / AI / Fold)</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', width: 110 }}>Net (bb)</th>
                  <th style={{ padding: '10px 16px', textAlign: 'right', width: 120 }}>All-in EV (bb)</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => {
                  const isSel = selectedDays.has(r.day);
                  const sdPct = (r.sdCount / r.hands) * 100;
                  const aiPct = (r.allInCount / r.hands) * 100;
                  return (
                    <tr
                      key={r.day}
                      onClick={() => toggleDay(r.day)}
                      style={{
                        borderBottom: '1px solid #191d28',
                        cursor: 'pointer',
                        backgroundColor: isSel ? 'rgba(34, 197, 94, 0.08)' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '9px 12px' }}>
                        <input
                          type="checkbox"
                          checked={isSel}
                          onChange={() => {}}
                          style={{ accentColor: '#22c55e', cursor: 'pointer' }}
                        />
                      </td>
                      <td className="tabular-nums" style={{ padding: '9px 10px', fontWeight: 600, color: '#e2e8f0' }}>
                        {r.day}
                      </td>
                      <td style={{ padding: '9px 10px' }}>
                        <CheckCircle2 size={15} color="#22c55e" />
                      </td>
                      <td className="tabular-nums" style={{ padding: '9px 10px', textAlign: 'right', fontWeight: 600, color: '#e2e8f0' }}>
                        {r.hands.toLocaleString()}
                      </td>
                      <td style={{ padding: '9px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div
                            style={{
                              flex: 1,
                              height: 6,
                              borderRadius: 3,
                              backgroundColor: '#242938',
                              overflow: 'hidden',
                              display: 'flex',
                            }}
                          >
                            <div style={{ width: `${sdPct}%`, backgroundColor: '#22c55e' }} />
                            <div style={{ width: `${aiPct}%`, backgroundColor: '#eab308' }} />
                          </div>
                          <span className="tabular-nums" style={{ fontSize: 11, color: '#94a3b8', minWidth: 80 }}>
                            <span style={{ color: '#22c55e' }}>{r.sdCount}</span> /{' '}
                            <span style={{ color: '#eab308' }}>{r.allInCount}</span> / {r.nsdCount}
                          </span>
                        </div>
                      </td>
                      <td
                        className="tabular-nums"
                        style={{
                          padding: '9px 12px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: r.netBB >= 0 ? '#22c55e' : '#ef4444',
                        }}
                      >
                        {r.netBB >= 0 ? '+' : ''}
                        {r.netBB.toFixed(2)}
                      </td>
                      <td
                        className="tabular-nums"
                        style={{
                          padding: '9px 16px',
                          textAlign: 'right',
                          fontWeight: 600,
                          color: r.evBB >= 0 ? '#eab308' : '#ef4444',
                        }}
                      >
                        {r.evBB >= 0 ? '+' : ''}
                        {r.evBB.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div
            style={{
              padding: '8px 14px',
              borderTop: '1px solid #1e2330',
              backgroundColor: '#11141c',
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
              gap: 12,
              fontSize: 12,
              color: '#94a3b8',
            }}
          >
            <span className="tabular-nums">
              {safePage * pageSize + 1}-{Math.min((safePage + 1) * pageSize, dayRows.length)} of {dayRows.length}
            </span>
            <button
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              style={pagBtn(safePage === 0)}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              style={pagBtn(safePage >= totalPages - 1)}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
        </>
      )}

      {/* Floating Delete Bar for Selected Days */}
      {selectedDays.size > 0 && (
        <div
          style={{
            position: 'absolute',
            bottom: 48,
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#1a1e29',
            border: '1px solid #2e364a',
            borderRadius: 10,
            padding: '8px 14px',
            boxShadow: '0 12px 32px rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            zIndex: 20,
          }}
        >
          {confirmDeleteDays ? (
            <>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#f8fafc' }}>
                Are you sure about deleting all hands from the selected days permanently?
              </span>
              <button
                onClick={() => setConfirmDeleteDays(false)}
                style={{
                  backgroundColor: '#252b3b',
                  border: '1px solid #3a435a',
                  color: '#e2e8f0',
                  borderRadius: 6,
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Go Back
              </button>
              <button
                onClick={() => {
                  onDeleteByDays(Array.from(selectedDays));
                  setSelectedDays(new Set());
                  setConfirmDeleteDays(false);
                }}
                style={{
                  backgroundColor: '#ef4444',
                  border: 'none',
                  color: '#fff',
                  borderRadius: 6,
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Trash2 size={13} />
                Delete selected days
              </button>
            </>
          ) : (
            <>
              <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 700, color: '#f8fafc' }}>
                {selectedDays.size} {selectedDays.size === 1 ? 'day' : 'days'} selected
              </span>
              <button
                onClick={() => setConfirmDeleteDays(true)}
                style={{
                  backgroundColor: '#242938',
                  border: '1px solid #333c52',
                  color: '#f87171',
                  borderRadius: 6,
                  padding: '5px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Trash2 size={13} />
                Delete selected
              </button>
              <button
                onClick={() => setSelectedDays(new Set())}
                style={{
                  backgroundColor: '#242938',
                  border: '1px solid #333c52',
                  color: '#cbd5e1',
                  borderRadius: 6,
                  padding: '5px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Clear
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

const summaryCard: React.CSSProperties = {
  backgroundColor: '#14171f',
  border: '1px solid #222838',
  borderRadius: 10,
  padding: '12px 16px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
};

const pagBtn = (disabled: boolean): React.CSSProperties => ({
  backgroundColor: '#1a1e29',
  border: '1px solid #2a3142',
  color: disabled ? '#334155' : '#cbd5e1',
  borderRadius: 5,
  padding: '3px 6px',
  cursor: disabled ? 'default' : 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
});
