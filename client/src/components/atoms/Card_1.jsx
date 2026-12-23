/**
 * @atomic atom
 * @component Card
 * @spec Foundations (page 07): card padding 20 px, radius xl, elevation 1 (raised on hover = 2)
 */
import { cx } from '../../utils/cx_1';

/** @param {{ as?: string, title?: React.ReactNode, sub?: React.ReactNode, actions?: React.ReactNode, flush?: boolean }} props */
export function Card({ as: Tag = 'section', title, sub, actions, flush = false, className, children, ...rest }) {
  return (
    <Tag className={cx('card', flush && 'card--flush', className)} data-atomic="atom" data-component="Card" {...rest}>
      {(title || actions) && (
        <header className="card__head">
          <div>
            {title && <h2 className="card__title">{title}</h2>}
            {sub && <p className="card__sub">{sub}</p>}
          </div>
          {actions}
        </header>
      )}
      {children}
    </Tag>
  );
}

export default Card;
