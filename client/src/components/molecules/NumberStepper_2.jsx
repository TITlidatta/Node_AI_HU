/**
 * @atomic molecule
 * @component NumberStepper
 * @spec Workflow builder timeout / condition value and Users leave balance: − value + with min / max / step
 * @composedOf atoms/IconButton
 */
import { IconButton } from '../atoms/Button_1';

/** @param {{ value: number|string, onChange: (n:number)=>void, min?: number, max?: number, step?: number, label: string, id?: string, suffix?: string }} props */
export function NumberStepper({ value, onChange, min = 0, max = 10000, step = 1, label, id, suffix, ...rest }) {
  const n = Number(value) || 0;
  const clamp = (v) => Math.min(max, Math.max(min, v));
  return (
    <div className="stepper-input" data-atomic="molecule" data-component="NumberStepper">
      <IconButton icon="minus" label={`Decrease ${label}`} variant="ghost" size="sm" onClick={() => onChange(clamp(+(n - step).toFixed(2)))} disabled={n <= min} />
      <input
        id={id}
        className="stepper-input__value"
        inputMode="decimal"
        aria-label={label}
        value={value}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d.]/g, '');
          onChange(raw === '' ? '' : clamp(Number(raw)));
        }}
        {...rest}
      />
      {suffix && <span className="t-small" style={{ color: 'var(--text-tertiary)', paddingRight: 4 }}>{suffix}</span>}
      <IconButton icon="plus" label={`Increase ${label}`} variant="ghost" size="sm" onClick={() => onChange(clamp(+(n + step).toFixed(2)))} disabled={n >= max} />
    </div>
  );
}

export default NumberStepper;
