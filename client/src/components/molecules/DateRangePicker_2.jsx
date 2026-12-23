/**
 * @atomic molecule
 * @component DateRangePicker · MiniCalendar
 * @spec New Request · Leave (page 17): start / end date fields with a month calendar; weekends & holidays muted,
 *       range highlighted, team-overlap days marked with an amber dot; working-day count below.
 *       Keyboard: arrows move by day / week, Enter picks, Esc closes (page 62).
 * @composedOf atoms/TextInput, atoms/IconButton, atoms/Icon
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { TextInput } from '../atoms/Input_1';
import { IconButton } from '../atoms/Button_1';
import { cx } from '../../utils/cx_1';
import { MONTH_NAMES, monthGrid, iso, isHoliday, isWeekend, utcDay, addDays, overlaps, todayIso } from '../../utils/dates_2';

const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/**
 * @param {{ start?: string, end?: string, onPick: (iso: string) => void, overlapRanges?: Array<{startDate:string,endDate:string}>,
 *   min?: string, max?: string, inline?: boolean, initialMonth?: string }} props
 */
export function MiniCalendar({ start, end, onPick, overlapRanges = [], min, max, inline = false, initialMonth }) {
  const base = utcDay(initialMonth || start || todayIso());
  const [view, setView] = useState({ y: base.getUTCFullYear(), m: base.getUTCMonth() });
  const [focus, setFocus] = useState(iso(start || todayIso()));
  const gridRef = useRef(null);
  const weeks = useMemo(() => monthGrid(view.y, view.m), [view]);
  const today = todayIso();

  const move = (delta) => setView(({ y, m }) => { const d = new Date(Date.UTC(y, m + delta, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const disabled = (d) => (min && iso(d) < min) || (max && iso(d) > max);

  useEffect(() => {
    const f = utcDay(focus);
    if (f.getUTCFullYear() !== view.y || f.getUTCMonth() !== view.m) setView({ y: f.getUTCFullYear(), m: f.getUTCMonth() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const onKeyDown = (e) => {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (steps[e.key]) {
      e.preventDefault();
      const next = iso(addDays(focus, steps[e.key]));
      setFocus(next);
      requestAnimationFrame(() => gridRef.current?.querySelector(`[data-date="${next}"]`)?.focus());
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!disabled(focus)) onPick(focus);
    }
  };

  return (
    <div className={cx('calendar', inline ? 'calendar--inline popover' : 'popover')} data-atomic="molecule" data-component="MiniCalendar">
      <div className="calendar__head">
        <IconButton icon="chevron-left" label="Previous month" variant="ghost" size="sm" onClick={() => move(-1)} />
        <span aria-live="polite">{MONTH_NAMES[view.m]} {view.y}</span>
        <IconButton icon="chevron-right" label="Next month" variant="ghost" size="sm" onClick={() => move(1)} />
      </div>
      <div className="calendar__grid" role="grid" ref={gridRef} onKeyDown={onKeyDown}>
        {DOW.map((d) => <span key={d} className="calendar__dow" role="columnheader">{d}</span>)}
        {weeks.flat().map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const k = iso(d);
          const inRange = start && end && k > iso(start) && k < iso(end);
          const isOverlap = overlapRanges.some((r) => overlaps(d, d, r.startDate, r.endDate));
          return (
            <button
              key={k}
              type="button"
              data-date={k}
              tabIndex={k === focus ? 0 : -1}
              className={cx('calendar__day', k === today && 'is-today', isWeekend(d) && 'is-weekend', isHoliday(d) && 'is-holiday', inRange && 'is-in-range', start && k === iso(start) && 'is-start', end && k === iso(end) && 'is-end', isOverlap && 'is-overlap')}
              disabled={disabled(d)}
              aria-pressed={(start && k === iso(start)) || (end && k === iso(end)) || undefined}
              aria-label={`${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]}${isHoliday(d) ? ', holiday' : ''}${isOverlap ? ', a teammate is away' : ''}`}
              onClick={() => { setFocus(k); onPick(k); }}
            >
              {d.getUTCDate()}
            </button>
          );
        })}
      </div>
      <div className="calendar__legend">
        <span><i className="calendar__swatch" /> Selected</span>
        <span><i className="calendar__swatch calendar__swatch--overlap" /> Teammate away</span>
        <span><i className="calendar__swatch calendar__swatch--off" /> Weekend / holiday</span>
      </div>
    </div>
  );
}

/**
 * Two date fields + shared calendar. Clicking a day sets start, the next click sets end.
 * @param {{ start: string, end: string, onChange: (next: { start: string, end: string }) => void,
 *   errors?: { start?: string, end?: string }, overlapRanges?: any[], min?: string, labels?: [string, string] }} props
 */
export function DateRangePicker({ start, end, onChange, errors = {}, overlapRanges, min, labels = ['Start date', 'End date'], onBlur }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const picking = useRef('start');

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const pick = (k) => {
    if (picking.current === 'start' || (start && k < start)) {
      onChange({ start: k, end: end && end >= k ? end : k });
      picking.current = 'end';
    } else {
      onChange({ start, end: k });
      picking.current = 'start';
      setOpen(false);
    }
  };

  return (
    <div className="daterange" ref={wrapRef} data-atomic="molecule" data-component="DateRangePicker">
      <div className="daterange__fields">
        {['start', 'end'].map((which, i) => (
          <div className="field" key={which}>
            <label className="field__label" htmlFor={`dr-${which}`}>{labels[i]}<span className="field__req" aria-hidden="true">*</span></label>
            <TextInput
              id={`dr-${which}`}
              name={which === 'start' ? 'startDate' : 'endDate'}
              type="date"
              icon="calendar"
              value={which === 'start' ? start : end}
              min={which === 'end' ? start || min : min}
              invalid={Boolean(errors[which])}
              aria-describedby={errors[which] ? `dr-${which}-err` : undefined}
              onFocus={() => { picking.current = which; setOpen(true); }}
              onBlur={onBlur}
              onChange={(e) => onChange(which === 'start' ? { start: e.target.value, end: end && end < e.target.value ? e.target.value : end } : { start, end: e.target.value })}
            />
            {errors[which] && <p className="field__error" id={`dr-${which}-err`} role="alert">{errors[which]}</p>}
          </div>
        ))}
      </div>
      {open && (
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', top: 8, left: 0, zIndex: 40 }}>
            <MiniCalendar start={start} end={end} onPick={pick} overlapRanges={overlapRanges} min={min} />
          </div>
        </div>
      )}
    </div>
  );
}

export default DateRangePicker;
