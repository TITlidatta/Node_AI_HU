/**
 * @atomic molecule
 * @component SearchSelect (person picker combobox)
 * @spec Delegate / reporting-manager pickers (pages 30, 33, 39): type to search people, avatar + name + email + role,
 *       disabled options carry a reason; full keyboard support (↑ ↓ Enter Esc) with aria-activedescendant.
 * @composedOf atoms/TextInput, atoms/Avatar, atoms/RoleChip, atoms/Icon
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { TextInput } from '../atoms/Input_1';
import { Avatar } from '../atoms/Avatar_1';
import { RoleChip } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { cx } from '../../utils/cx_1';

/**
 * @param {{ options: Array<{ id: string, name: string, email?: string, role?: string, disabled?: boolean, note?: string }>,
 *   value: string|null, onChange: (id: string|null, option?: object) => void, placeholder?: string, invalid?: boolean,
 *   loading?: boolean, onSearch?: (text: string) => void, id?: string }} props
 */
export function SearchSelect({ options = [], value, onChange, placeholder = 'Search by name or email', invalid, loading, onSearch, id, ...rest }) {
  const listId = useId().replace(/:/g, '');
  const selected = options.find((o) => o.id === value) || null;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null);

  const filtered = useMemo(() => {
    const q = text.trim().toLowerCase();
    return q ? options.filter((o) => `${o.name} ${o.email || ''}`.toLowerCase().includes(q)) : options;
  }, [options, text]);

  useEffect(() => {
    const onDoc = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const choose = (o) => {
    if (!o || o.disabled) return;
    onChange(o.id, o);
    setText('');
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(filtered.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter' && open) { e.preventDefault(); choose(filtered[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="combo" ref={wrapRef} data-atomic="molecule" data-component="SearchSelect">
      <TextInput
        id={id}
        icon={selected && !open ? undefined : 'search'}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && filtered[active] ? `${listId}-${filtered[active].id}` : undefined}
        placeholder={selected ? '' : placeholder}
        value={open ? text : selected ? `${selected.name}${selected.email ? ` · ${selected.email}` : ''}` : text}
        invalid={invalid}
        onFocus={() => { setOpen(true); setActive(0); }}
        onChange={(e) => { setText(e.target.value); setOpen(true); setActive(0); onSearch?.(e.target.value); }}
        onKeyDown={onKeyDown}
        trailing={selected ? (
          <button type="button" className="input__icon-btn" aria-label="Clear selection" onClick={() => { onChange(null); setText(''); }}>
            <Icon name="x" size={16} />
          </button>
        ) : <Icon name="chevron-down" size={16} />}
        {...rest}
      />
      {open && (
        <ul className="combo__list popover" role="listbox" id={listId}>
          {loading && <li className="combo__empty">Searching…</li>}
          {!loading && filtered.length === 0 && <li className="combo__empty">No people match “{text}”</li>}
          {!loading && filtered.map((o, i) => (
            <li
              key={o.id}
              id={`${listId}-${o.id}`}
              role="option"
              aria-selected={o.id === value}
              aria-disabled={o.disabled || undefined}
              className={cx('combo__option', i === active && 'is-active')}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); choose(o); }}
            >
              <Avatar name={o.name} size="sm" />
              <div style={{ minWidth: 0 }}>
                <div className="combo__name">{o.name}</div>
                <div className="combo__email">{o.note || o.email}</div>
              </div>
              <span className="combo__trail">
                {o.role && <RoleChip role={o.role} size="sm" withIcon={false} />}
                {o.id === value && <Icon name="check" size={16} />}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default SearchSelect;
