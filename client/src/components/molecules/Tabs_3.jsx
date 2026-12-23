/**
 * @atomic molecule
 * @component Tabs · PillToggle
 * @spec Inbox tabs "Mine · Delegated to me · Decided" with counts (page 31), detail page tabs, timeline All/Decisions toggle.
 *       WAI-ARIA tablist with arrow-key navigation; animated underline.
 */
import { useRef } from 'react';
import { cx } from '../../utils/cx_1';

/** @param {{ tabs: Array<{ value: string, label: string, count?: number }>, value: string, onChange: (v:string)=>void, label: string, plain?: boolean }} props */
export function Tabs({ tabs, value, onChange, label, plain = false, idPrefix = 'tab' }) {
  const refs = useRef([]);
  const onKeyDown = (e, i) => {
    const map = { ArrowRight: 1, ArrowLeft: -1 };
    if (!map[e.key]) return;
    e.preventDefault();
    const next = (i + map[e.key] + tabs.length) % tabs.length;
    onChange(tabs[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className={cx('tabs', plain && 'tabs--plain')} data-atomic="molecule" data-component="Tabs">
      {tabs.map((t, i) => (
        <button
          key={t.value}
          ref={(el) => { refs.current[i] = el; }}
          type="button"
          role="tab"
          id={`${idPrefix}-${t.value}`}
          aria-selected={t.value === value}
          tabIndex={t.value === value ? 0 : -1}
          className="tabs__tab"
          onClick={() => onChange(t.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {t.label}
          {t.count > 0 && <span className="tabs__count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** @param {{ options: Array<{ value: string, label: string }>, value: string, onChange: (v:string)=>void, label: string }} props */
export function PillToggle({ options, value, onChange, label }) {
  return (
    <div className="pill-toggle" role="group" aria-label={label} data-component="PillToggle">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export default Tabs;
