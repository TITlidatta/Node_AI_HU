/**
 * @atomic molecule
 * @component FormField
 * @spec Molecules (page 11) form fields: label (+ required star / optional), control, hint, inline error with icon.
 *       Errors are linked with aria-describedby so screen readers read them with the field.
 * @composedOf atoms/Icon
 */
import { cloneElement, isValidElement, useId } from 'react';
import { Icon } from '../atoms/Icon_1';
import { cx } from '../../utils/cx_1';

/**
 * @param {{ label?: React.ReactNode, error?: string, hint?: React.ReactNode, required?: boolean, optional?: boolean,
 *   id?: string, className?: string, labelAction?: React.ReactNode, children: React.ReactElement }} props
 */
export function FormField({ label, error, hint, required, optional, id, className, labelAction, children }) {
  const auto = useId();
  const fieldId = id || `f${auto.replace(/:/g, '')}`;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
  const control = isValidElement(children)
    ? cloneElement(children, { id: children.props.id || fieldId, 'aria-describedby': describedBy, invalid: children.props.invalid ?? Boolean(error), 'aria-required': required || undefined })
    : children;
  return (
    <div className={cx('field', className)} data-atomic="molecule" data-component="FormField">
      {label && (
        <div className="row-between">
          <label className="field__label" htmlFor={fieldId}>
            {label}
            {required && <span className="field__req" aria-hidden="true">*</span>}
            {optional && <span className="field__opt"> (optional)</span>}
          </label>
          {labelAction}
        </div>
      )}
      {control}
      {error ? (
        <p className="field__error" id={errorId} role="alert">
          <Icon name="circle-alert" size={14} />
          {error}
        </p>
      ) : (
        hint && <p className="field__hint" id={hintId}>{hint}</p>
      )}
    </div>
  );
}

export default FormField;
