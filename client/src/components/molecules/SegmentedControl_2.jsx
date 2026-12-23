/**
 * @atomic molecule
 * @component SegmentedControl
 * @spec New request type switcher / hours-minutes toggles: radiogroup with arrow-key navigation
 * @composedOf atoms/Icon
 */
import { useRef } from 'react';
import { Icon } from '../atoms/Icon_1';
import { cx } from '../../utils/cx_1';

/**
 * @param {{ options: Array<{ value: string, label: string, icon?: string, disabled?: boolean }>, value: string,
 *   onChange: (v: string) => void, label: string, size?: 'sm'|'md' }} props
 */
export function SegmentedControl({ options, value, onChange, label, size = 'md', className }) {
  const refs = useRef([]);
  const onKeyDown = (e, i) => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    let next = i;
    for (let n = 0; n < options.length; n += 1) {
      next = (next + dir + options.length) % options.length;
      if (!options[next].disabled) break;
    }
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={cx('segmented', size === 'sm' && 'segmented--sm', className)} data-atomic="molecule" data-component="SegmentedControl">
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => { refs.current[i] = el; }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          disabled={o.disabled}
          className="segmented__opt"
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {o.icon && <Icon name={o.icon} size={16} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default SegmentedControl;
