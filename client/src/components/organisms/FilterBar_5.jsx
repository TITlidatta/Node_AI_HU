/**
 * @atomic organism
 * @component FilterBar
 * @spec Molecules · Search & filters (page 11) / list pages: search (debounced, "/" to focus), status & type
 *       dropdowns, date range, active-filter chips with Clear all. On mobile the dropdowns move into a
 *       "Filters" bottom sheet with a count badge.
 * @composedOf molecules/SearchInput, molecules/FilterChips, atoms/Select, atoms/TextInput, atoms/Button, organisms/Dialog
 */
import { useState } from 'react';
import { SearchInput, FilterChips } from '../molecules/SearchInput_5';
import { FormField } from '../molecules/FormField_1';
import { Select, TextInput } from '../atoms/Input_1';
import { Button } from '../atoms/Button_1';
import { Dialog } from './Modal_1';
import { formatDate } from '../../utils/format_1';

/**
 * @param {{ search: string, onSearch: (v:string)=>void, searchPlaceholder?: string,
 *   selects?: Array<{ key: string, label: string, options: Array<{value:string,label:string}>, placeholder: string }>,
 *   values: object, onChange: (patch: object) => void, onReset: () => void, dates?: boolean, end?: React.ReactNode }} props
 */
export function FilterBar({ search, onSearch, searchPlaceholder = 'Search', selects = [], values, onChange, onReset, dates = false, end }) {
  const [sheet, setSheet] = useState(false);
  const chips = [
    ...selects.filter((s) => values[s.key]).map((s) => ({ key: s.key, label: `${s.label}: ${s.options.find((o) => o.value === values[s.key])?.label || values[s.key]}` })),
    ...(dates && values.from ? [{ key: 'from', label: `From ${formatDate(values.from)}` }] : []),
    ...(dates && values.to ? [{ key: 'to', label: `To ${formatDate(values.to)}` }] : []),
  ];
  const controls = (inSheet) => (
    <>
      {selects.map((s) => (
        inSheet ? (
          <FormField key={s.key} label={s.label}>
            <Select value={values[s.key] || ''} placeholder={s.placeholder} options={s.options} onChange={(e) => onChange({ [s.key]: e.target.value })} />
          </FormField>
        ) : (
          <Select key={s.key} aria-label={s.label} value={values[s.key] || ''} placeholder={s.placeholder} options={s.options} onChange={(e) => onChange({ [s.key]: e.target.value })} />
        )
      ))}
      {dates && (inSheet ? (
        <div className="form-grid">
          <FormField label="From"><TextInput type="date" value={values.from || ''} onChange={(e) => onChange({ from: e.target.value })} /></FormField>
          <FormField label="To"><TextInput type="date" value={values.to || ''} min={values.from || undefined} onChange={(e) => onChange({ to: e.target.value })} /></FormField>
        </div>
      ) : (
        <div className="filterbar__dates">
          <TextInput type="date" aria-label="From date" value={values.from || ''} onChange={(e) => onChange({ from: e.target.value })} />
          <span aria-hidden="true">–</span>
          <TextInput type="date" aria-label="To date" value={values.to || ''} min={values.from || undefined} onChange={(e) => onChange({ to: e.target.value })} />
        </div>
      ))}
    </>
  );
  return (
    <div data-atomic="organism" data-component="FilterBar">
      <div className="filterbar" role="search">
        <div className="filterbar__search"><SearchInput value={search} onChange={onSearch} placeholder={searchPlaceholder} /></div>
        {controls(false)}
        {(selects.length > 0 || dates) && (
          <Button variant="secondary" icon="funnel" className="filterbar__more" onClick={() => setSheet(true)}>Filters{chips.length ? ` · ${chips.length}` : ''}</Button>
        )}
        {end && <div className="filterbar__end">{end}</div>}
      </div>
      <FilterChips chips={chips} onRemove={(k) => onChange({ [k]: '' })} onClear={onReset} />
      <Dialog open={sheet} onClose={() => setSheet(false)} title="Filters" footer={<><Button variant="secondary" onClick={() => { onReset(); setSheet(false); }}>Clear all</Button><Button onClick={() => setSheet(false)}>Show results</Button></>}>
        {controls(true)}
      </Dialog>
    </div>
  );
}

export default FilterBar;
