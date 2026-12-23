/**
 * @atomic molecule
 * @component PasswordInput · PasswordStrength
 * @spec Register (page 14): show/hide toggle, 4-segment strength meter (Weak / Fair / Good / Strong)
 *       and live rule checklist (8+ chars, upper & lower case, number, symbol)
 * @composedOf atoms/TextInput, atoms/Icon
 */
import { forwardRef, useState } from 'react';
import { TextInput } from '../atoms/Input_1';
import { Icon } from '../atoms/Icon_1';
import { cx } from '../../utils/cx_1';

export const PASSWORD_RULES = [
  { id: 'length', label: '8+ characters', test: (v) => v.length >= 8 && v.length <= 64 },
  { id: 'case', label: 'Upper & lower case', test: (v) => /[a-z]/.test(v) && /[A-Z]/.test(v) },
  { id: 'number', label: 'A number', test: (v) => /\d/.test(v) },
  { id: 'symbol', label: 'A symbol', test: (v) => /[^A-Za-z0-9]/.test(v) },
];
const LEVELS = [
  { label: 'Too weak', color: 'var(--status-rejected-dot)' },
  { label: 'Weak', color: 'var(--status-rejected-dot)' },
  { label: 'Fair', color: 'var(--status-pending-dot)' },
  { label: 'Good', color: 'var(--chart-1)' },
  { label: 'Strong', color: 'var(--status-approved-dot)' },
];

/** 0–4 */
export const passwordScore = (v = '') => PASSWORD_RULES.filter((r) => r.test(v)).length;

export const PasswordInput = forwardRef(function PasswordInput(props, ref) {
  const [shown, setShown] = useState(false);
  return (
    <TextInput
      ref={ref}
      icon="lock"
      type={shown ? 'text' : 'password'}
      trailing={
        <button type="button" className="input__icon-btn" onClick={() => setShown((s) => !s)} aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown}>
          <Icon name={shown ? 'eye-off' : 'eye'} size={16} />
        </button>
      }
      {...props}
    />
  );
});

/** @param {{ value: string }} props */
export function PasswordStrength({ value = '' }) {
  const score = passwordScore(value);
  const level = LEVELS[score];
  return (
    <div data-atomic="molecule" data-component="PasswordStrength" aria-live="polite">
      <div className="strength" style={{ '--strength-color': level.color }} aria-hidden="true">
        {[1, 2, 3, 4].map((i) => <span key={i} className={cx('strength__bar', value && score >= i && 'is-on')} />)}
      </div>
      {value && <p className="strength__label">Strength: {level.label}</p>}
      <ul className="rules">
        {PASSWORD_RULES.map((r) => {
          const met = r.test(value);
          return (
            <li key={r.id} className={cx(met && 'is-met')}>
              <Icon name={met ? 'circle-check' : 'circle-dashed'} size={14} />
              {r.label}
              <span className="sr-only">{met ? ' — met' : ' — not met'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default PasswordInput;
