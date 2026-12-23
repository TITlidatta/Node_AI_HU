/**
 * @atomic molecule
 * @component SearchInput · FilterChips
 * @spec Molecules · Search & filters (page 11): search field with clear button and "/" shortcut;
 *       removable active-filter chips with "Clear all"
 * @composedOf atoms/TextInput, atoms/Icon
 */
import { useEffect, useRef } from 'react';
import { TextInput } from '../atoms/Input_1';
import { Icon } from '../atoms/Icon_1';
import { Kbd } from '../atoms/Tooltip_1';

/** @param {{ value: string, onChange: (v:string)=>void, placeholder?: string, label?: string, shortcut?: boolean }} props */
export function SearchInput({ value, onChange, placeholder = 'Search', label = 'Search', shortcut = true, className }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!shortcut) return undefined;
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) { e.preventDefault(); ref.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shortcut]);
  return (
    <TextInput
      ref={ref}
      type="search"
      icon="search"
      className={className}
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      trailing={value ? (
        <button type="button" className="input__icon-btn" aria-label="Clear search" onClick={() => onChange('')}><Icon name="x" size={16} /></button>
      ) : shortcut ? <Kbd>/</Kbd> : null}
      data-component="SearchInput"
    />
  );
}

/** @param {{ chips: Array<{ key: string, label: string }>, onRemove: (key:string)=>void, onClear?: ()=>void }} props */
export function FilterChips({ chips, onRemove, onClear }) {
  if (!chips.length) return null;
  return (
    <div className="chips" data-atomic="molecule" data-component="FilterChips">
      {chips.map((c) => (
        <span key={c.key} className="chip">
          {c.label}
          <button type="button" aria-label={`Remove filter ${c.label}`} onClick={() => onRemove(c.key)}><Icon name="x" size={14} /></button>
        </span>
      ))}
      {onClear && chips.length > 1 && <button type="button" className="chips__clear" onClick={onClear}>Clear all</button>}
    </div>
  );
}

export default SearchInput;
