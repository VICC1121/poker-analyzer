import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface DateRangePickerProps {
  dateFrom: string;
  dateTo: string;
  onChange: (from: string, to: string) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fmtDisplay(iso: string): string {
  if (!iso) return 'DD/MM/YYYY';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return 'DD/MM/YYYY';
  return `${d}/${m}/${y}`;
}

function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

interface DayCell {
  iso: string;
  day: number;
  inMonth: boolean;
}

function buildMonthGrid(year: number, month: number): DayCell[] {
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const cells: DayCell[] = [];
  for (let i = firstDow - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevMonthDays - i);
    cells.push({ iso: toISO(d), day: d.getDate(), inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day);
    cells.push({ iso: toISO(d), day, inMonth: true });
  }
  let nextDay = 1;
  while (cells.length < 42) {
    const d = new Date(year, month + 1, nextDay++);
    cells.push({ iso: toISO(d), day: d.getDate(), inMonth: false });
  }
  return cells;
}

export const DateRangePicker: React.FC<DateRangePickerProps> = ({
  dateFrom,
  dateTo,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [hoverIso, setHoverIso] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const now = new Date();
  const todayIso = toISO(now);
  // Default left calendar to previous month so current month is on the right
  const initLeft = addMonths(now.getFullYear(), now.getMonth(), -1);
  const [leftYM, setLeftYM] = useState(initLeft);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const rightYM = addMonths(leftYM.year, leftYM.month, 1);

  const handleDayClick = (iso: string) => {
    if (!dateFrom || (dateFrom && dateTo)) {
      onChange(iso, '');
    } else {
      if (iso < dateFrom) {
        onChange(iso, dateFrom);
      } else {
        onChange(dateFrom, iso);
      }
    }
  };

  const applyPreset = (from: Date, to: Date) => {
    onChange(toISO(from), toISO(to));
  };

  const presets = [
    {
      label: 'Today',
      run: () => applyPreset(now, now),
    },
    {
      label: 'Yesterday',
      run: () => {
        const y = new Date(now);
        y.setDate(y.getDate() - 1);
        applyPreset(y, y);
      },
    },
    {
      label: 'Last 7 days',
      run: () => {
        const s = new Date(now);
        s.setDate(s.getDate() - 6);
        applyPreset(s, now);
      },
    },
    {
      label: 'Last 14 days',
      run: () => {
        const s = new Date(now);
        s.setDate(s.getDate() - 13);
        applyPreset(s, now);
      },
    },
    {
      label: 'Last month',
      run: () => {
        const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const e = new Date(now.getFullYear(), now.getMonth(), 0);
        applyPreset(s, e);
      },
    },
    {
      label: 'Last 3 months',
      run: () => {
        const s = new Date(now);
        s.setMonth(s.getMonth() - 3);
        applyPreset(s, now);
      },
    },
  ];

  const effectiveTo = dateTo || (dateFrom && hoverIso && hoverIso >= dateFrom ? hoverIso : '');

  const renderMonth = (ym: { year: number; month: number }, showPrev: boolean, showNext: boolean) => {
    const cells = buildMonthGrid(ym.year, ym.month);
    return (
      <div style={{ width: 238 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, padding: '0 4px' }}>
          {showPrev ? (
            <button
              onClick={() => setLeftYM((cur) => addMonths(cur.year, cur.month, -1))}
              style={navArrowBtn}
            >
              <ChevronLeft size={14} />
            </button>
          ) : (
            <span style={{ width: 22 }} />
          )}
          <span style={{ fontSize: 13, fontWeight: 700, color: '#f3f4f6' }}>
            {MONTH_NAMES[ym.month]} {ym.year}
          </span>
          {showNext ? (
            <button
              onClick={() => setLeftYM((cur) => addMonths(cur.year, cur.month, 1))}
              style={navArrowBtn}
            >
              <ChevronRight size={14} />
            </button>
          ) : (
            <span style={{ width: 22 }} />
          )}
        </div>

        {/* Weekday header */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', marginBottom: 4 }}>
          {WEEKDAYS.map((w, i) => (
            <span key={i} style={{ fontSize: 10, fontWeight: 600, color: '#9ca3af', padding: '4px 0' }}>
              {w}
            </span>
          ))}
        </div>

        {/* Days grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', rowGap: 2 }}>
          {cells.map((c) => {
            const isStart = c.inMonth && dateFrom === c.iso;
            const isEnd = c.inMonth && effectiveTo === c.iso;
            const inRange =
              c.inMonth &&
              dateFrom &&
              effectiveTo &&
              c.iso > dateFrom &&
              c.iso < effectiveTo;
            const isToday = c.inMonth && c.iso === todayIso;

            return (
              <div
                key={c.iso}
                onMouseEnter={() => c.inMonth && setHoverIso(c.iso)}
                onMouseLeave={() => setHoverIso(null)}
                onClick={() => c.inMonth && handleDayClick(c.iso)}
                style={{
                  height: 32,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: inRange
                    ? 'rgba(255, 255, 255, 0.08)'
                    : isStart && effectiveTo && effectiveTo !== dateFrom
                    ? 'linear-gradient(90deg, transparent 50%, rgba(255,255,255,0.08) 50%)'
                    : isEnd && dateFrom && effectiveTo !== dateFrom
                    ? 'linear-gradient(90deg, rgba(255,255,255,0.08) 50%, transparent 50%)'
                    : 'transparent',
                  background:
                    inRange
                      ? 'rgba(255, 255, 255, 0.08)'
                      : isStart && effectiveTo && effectiveTo !== dateFrom
                      ? 'linear-gradient(90deg, transparent 50%, rgba(255,255,255,0.08) 50%)'
                      : isEnd && dateFrom && effectiveTo !== dateFrom
                      ? 'linear-gradient(90deg, rgba(255,255,255,0.08) 50%, transparent 50%)'
                      : 'transparent',
                  cursor: c.inMonth ? 'pointer' : 'default',
                }}
              >
                <span
                  className="tabular-nums"
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: isStart || isEnd ? 700 : 500,
                    backgroundColor: isStart || isEnd ? '#86efac' : 'transparent',
                    color:
                      isStart || isEnd
                        ? '#052e16'
                        : !c.inMonth
                        ? '#4b5563'
                        : '#e5e7eb',
                    border:
                      isToday && !isStart && !isEnd
                        ? '1px solid #9ca3af'
                        : '1px solid transparent',
                  }}
                >
                  {c.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6 }}>
      <button onClick={() => setOpen((o) => !o)} style={triggerPillStyle}>
        <Calendar size={13} color="#9ca3af" />
        <span className="tabular-nums" style={{ color: dateFrom ? '#e5e7eb' : '#6b7280' }}>
          {fmtDisplay(dateFrom)}
        </span>
      </button>
      <span style={{ color: '#6b7280' }}>-</span>
      <button onClick={() => setOpen((o) => !o)} style={triggerPillStyle}>
        <span className="tabular-nums" style={{ color: dateTo ? '#e5e7eb' : '#6b7280' }}>
          {fmtDisplay(dateTo)}
        </span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            backgroundColor: '#14161c',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 10,
            boxShadow: '0 18px 44px rgba(0, 0, 0, 0.72)',
            display: 'flex',
            zIndex: 70,
            overflow: 'hidden',
          }}
        >
          {/* Left Presets */}
          <div
            style={{
              width: 128,
              padding: '12px 10px',
              borderRight: '1px solid rgba(255, 255, 255, 0.07)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {presets.map((p) => (
                <button key={p.label} onClick={p.run} style={presetBtnStyle}>
                  {p.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => onChange('', '')}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#9ca3af',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 8px',
                marginTop: 6,
              }}
            >
              <X size={12} />
              Clear All
            </button>
          </div>

          {/* Right Dual-Month Calendar */}
          <div style={{ padding: '14px 16px', display: 'flex', gap: 18 }}>
            {renderMonth(leftYM, true, false)}
            {renderMonth(rightYM, false, true)}
          </div>
        </div>
      )}
    </div>
  );
};

const triggerPillStyle: React.CSSProperties = {
  backgroundColor: '#12141a',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: 6,
  padding: '6px 11px',
  fontSize: 12,
  fontWeight: 500,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 108,
  justifyContent: 'center',
};

const presetBtnStyle: React.CSSProperties = {
  backgroundColor: '#1e212b',
  border: '1px solid rgba(255, 255, 255, 0.05)',
  color: '#d1d5db',
  borderRadius: 999,
  padding: '6px 10px',
  fontSize: 11,
  fontWeight: 600,
  cursor: 'pointer',
  textAlign: 'left',
};

const navArrowBtn: React.CSSProperties = {
  background: 'transparent',
  border: 'none',
  color: '#9ca3af',
  cursor: 'pointer',
  padding: 4,
  display: 'inline-flex',
  alignItems: 'center',
};
