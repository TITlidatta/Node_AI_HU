/**
 * @atomic atom
 * @component TextInput · Textarea · Select · Checkbox · Switch
 * @spec Atoms (page 09) form inputs: 42 px fields, focused, error, disabled (lock), leading icons,
 *       textarea with character counter · selection controls (checkbox, toggle)
 * @composedOf atoms/Icon
 */
import { forwardRef } from 'react';
import { Icon } from './Icon_1';
import { cx } from '../../utils/cx_1';

/**
 * @param {{ icon?: string, trailing?: React.ReactNode, invalid?: boolean, prefix?: string, className?: string }} props
 */
export const TextInput = forwardRef(function TextInput({ icon, trailing, invalid, prefix, className, disabled, ...rest }, ref) {
  return (
    <div className={cx('input', invalid && 'is-invalid', disabled && 'is-disabled', className)} data-atomic="atom" data-component="TextInput">
      {icon && <span className="input__lead"><Icon name={icon} size={16} /></span>}
      {prefix && <span className="input__lead" aria-hidden="true">{prefix}</span>}
      <input ref={ref} className="input__control" aria-invalid={invalid || undefined} disabled={disabled} {...rest} />
      {(trailing || disabled) && (
        <span className="input__trail">{trailing || (disabled && <Icon name="lock" size={16} />)}</span>
      )}
    </div>
  );
});

/** @param {{ invalid?: boolean, maxLength?: number, value?: string }} props */
export const Textarea = forwardRef(function Textarea({ invalid, maxLength, value = '', className, ...rest }, ref) {
  return (
    <div className={cx('textarea', invalid && 'is-invalid', className)} data-atomic="atom" data-component="Textarea">
      <textarea ref={ref} className="textarea__control" aria-invalid={invalid || undefined} maxLength={maxLength} value={value} {...rest} />
      {maxLength && <span className="textarea__count" aria-hidden="true">{String(value).length} / {maxLength}</span>}
    </div>
  );
});

/**
 * @param {{ options: Array<{ value: string, label: string }>, placeholder?: string, invalid?: boolean, icon?: string }} props
 */
export const Select = forwardRef(function Select({ options = [], placeholder, invalid, icon, className, disabled, ...rest }, ref) {
  return (
    <div className={cx('select', invalid && 'is-invalid', disabled && 'is-disabled', className)} data-atomic="atom" data-component="Select">
      {icon && <span className="input__lead"><Icon name={icon} size={16} /></span>}
      <select ref={ref} className="select__control" aria-invalid={invalid || undefined} disabled={disabled} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
        ))}
      </select>
      <Icon name="chevron-down" size={16} className="select__chevron" />
    </div>
  );
});

export function Checkbox({ label, className, ...rest }) {
  return (
    <label className={cx('check', className)} data-atomic="atom" data-component="Checkbox">
      <input type="checkbox" {...rest} />
      {label && <span>{label}</span>}
    </label>
  );
}

/** @param {{ checked: boolean, onChange: (next: boolean) => void, label: string }} props */
export function Switch({ checked, onChange, label, ...rest }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} data-atomic="atom" data-component="Switch" {...rest} />
  );
}

export default TextInput;
