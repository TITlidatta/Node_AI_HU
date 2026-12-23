/**
 * @atomic atom
 * @component Spinner
 * @spec Atoms (page 09): loading state of every action button; inline spinner instead of a skeleton for actions
 * @composedOf atoms/Icon
 */
import { Icon } from './Icon_1';

/** @param {{ size?: number, label?: string }} props */
export function Spinner({ size = 16, label }) {
  return (
    <span className="spinner" role={label ? 'status' : undefined} data-atomic="atom" data-component="Spinner">
      <Icon name="loader" size={size} />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}

export default Spinner;
