/**
 * @atomic atom
 * @component Skeleton
 * @spec Global states · Loading (page 22): skeletons use the real layout so nothing jumps;
 *       shimmer 1.4 s loop, replaced by a static tint under reduced motion
 */
import { cx } from '../../utils/cx_1';

/** @param {{ w?: string|number, h?: string|number, circle?: boolean, className?: string }} props */
export function Skeleton({ w = '100%', h = 12, circle = false, className }) {
  return <span className={cx('skeleton', circle && 'skeleton--circle', className)} style={{ width: w, height: h }} aria-hidden="true" data-atomic="atom" data-component="Skeleton" />;
}

export default Skeleton;
