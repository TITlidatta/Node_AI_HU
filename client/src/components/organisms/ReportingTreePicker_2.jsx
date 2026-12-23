/**
 * @atomic organism
 * @component ReportingTreePicker
 * @spec Reporting-line tree picker (page 40): org tree (expand / collapse), search, pick a new manager;
 *       the user themself and anyone below them are disabled ("would create a loop"), people without the
 *       Manager or HR role are disabled; current manager outlined. Tree keyboard: ↑ ↓ move, → expand, ← collapse, Enter picks.
 * @composedOf atoms/Avatar, atoms/RoleChip, atoms/Icon, molecules/SearchInput
 */
import { useMemo, useRef, useState } from 'react';
import { Avatar } from '../atoms/Avatar_1';
import { RoleChip } from '../atoms/Badge_1';
import { Icon } from '../atoms/Icon_1';
import { SearchInput } from '../molecules/SearchInput_5';
import { cx } from '../../utils/cx_1';

const MANAGER_ROLES = ['MANAGER', 'HR'];

/** Builds { roots, children: Map<id, user[]> } from a flat user list */
export function buildTree(users) {
  const ids = new Set(users.map((u) => u.id));
  const children = new Map();
  const roots = [];
  users.forEach((u) => {
    const m = u.manager?.id;
    if (m && ids.has(m)) {
      if (!children.has(m)) children.set(m, []);
      children.get(m).push(u);
    } else roots.push(u);
  });
  const byName = (a, b) => a.name.localeCompare(b.name);
  roots.sort(byName);
  children.forEach((list) => list.sort(byName));
  return { roots, children };
}

/** The user and everyone who reports to them, directly or not */
export function descendantsOf(id, children) {
  const out = new Set([id]);
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop();
    (children.get(cur) || []).forEach((c) => { if (!out.has(c.id)) { out.add(c.id); stack.push(c.id); } });
  }
  return out;
}

/** @param {{ users: object[], subjectId: string, value: string|null, onChange: (id: string|null) => void }} props */
export function ReportingTreePicker({ users = [], subjectId, value, onChange }) {
  const { roots, children } = useMemo(() => buildTree(users), [users]);
  const blocked = useMemo(() => descendantsOf(subjectId, children), [subjectId, children]);
  const [expanded, setExpanded] = useState(() => new Set(users.filter((u) => children.has(u.id)).map((u) => u.id)));
  const [query, setQuery] = useState('');
  const [focusId, setFocusId] = useState(null);
  const treeRef = useRef(null);
  const current = users.find((u) => u.id === subjectId)?.manager?.id;

  const reason = (u) => (u.id === subjectId ? 'This is the person you’re editing' : blocked.has(u.id) ? 'Reports to this person — would create a loop' : !MANAGER_ROLES.includes(u.role) ? 'Only Managers and HR can manage people' : null);

  // Flatten visible rows (search shows matches flat)
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) return users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q)).map((u) => ({ u, depth: 0 }));
    const out = [];
    const walk = (list, depth) => list.forEach((u) => { out.push({ u, depth }); if (expanded.has(u.id)) walk(children.get(u.id) || [], depth + 1); });
    walk(roots, 0);
    return out;
  }, [query, users, roots, children, expanded]);

  const toggle = (id, open) => setExpanded((prev) => { const n = new Set(prev); (open ?? !n.has(id)) ? n.add(id) : n.delete(id); return n; });
  const pick = (u) => { if (!reason(u)) onChange(u.id); };

  const onKeyDown = (e) => {
    const idx = Math.max(0, rows.findIndex((r) => r.u.id === focusId));
    const go = (i) => { const r = rows[Math.min(rows.length - 1, Math.max(0, i))]; if (r) { setFocusId(r.u.id); treeRef.current?.querySelector(`[data-id="${r.u.id}"]`)?.focus(); } };
    if (e.key === 'ArrowDown') { e.preventDefault(); go(idx + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); go(idx - 1); }
    else if (e.key === 'ArrowRight' && rows[idx]) { e.preventDefault(); toggle(rows[idx].u.id, true); }
    else if (e.key === 'ArrowLeft' && rows[idx]) { e.preventDefault(); toggle(rows[idx].u.id, false); }
    else if ((e.key === 'Enter' || e.key === ' ') && rows[idx]) { e.preventDefault(); pick(rows[idx].u); }
  };

  return (
    <div className="stack" style={{ gap: 10 }} data-atomic="organism" data-component="ReportingTreePicker">
      <SearchInput value={query} onChange={setQuery} placeholder="Search people" label="Search people" shortcut={false} />
      <div className="tree" role="tree" aria-label="Reporting lines" ref={treeRef} onKeyDown={onKeyDown}>
        {rows.map(({ u, depth }) => {
          const why = reason(u);
          const hasKids = children.has(u.id);
          return (
            <div
              key={u.id}
              data-id={u.id}
              role="treeitem"
              aria-level={depth + 1}
              aria-expanded={hasKids && !query ? expanded.has(u.id) : undefined}
              aria-selected={u.id === value}
              aria-disabled={Boolean(why) || undefined}
              tabIndex={(focusId || value || rows[0]?.u.id) === u.id ? 0 : -1}
              className={cx('tree__node', u.id === current && 'is-current')}
              style={{ '--depth': depth }}
              title={why || undefined}
              onClick={() => { setFocusId(u.id); pick(u); }}
            >
              {hasKids && !query ? (
                <button type="button" tabIndex={-1} className="tree__toggle" aria-label={expanded.has(u.id) ? 'Collapse' : 'Expand'} onClick={(e) => { e.stopPropagation(); toggle(u.id); }}>
                  <Icon name={expanded.has(u.id) ? 'chevron-down' : 'chevron-right'} size={14} />
                </button>
              ) : <span className="tree__spacer" />}
              <Avatar name={u.name} size="xs" />
              <span className="tree__name">{u.name}</span>
              <span className="tree__tag">
                {u.id === current && <span className="t-small" style={{ color: 'var(--primary-text)' }}>Current</span>}
                {why && u.id !== subjectId && blocked.has(u.id) && <Icon name="ban" size={14} label="Would create a loop" />}
                <RoleChip role={u.role} size="sm" withIcon={false} />
                {u.id === value && <Icon name="check" size={16} style={{ color: 'var(--primary-text)' }} />}
              </span>
            </div>
          );
        })}
        {!rows.length && <p className="combo__empty">No people match “{query}”</p>}
      </div>
    </div>
  );
}

export default ReportingTreePicker;
