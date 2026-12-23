/**
 * @atomic molecule
 * @component Breadcrumb
 * @spec Page headers on detail screens: "My Requests › #2041"
 * @composedOf atoms/Icon
 */
import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon_1';

/** @param {{ items: Array<{ label: string, to?: string }> }} props */
export function Breadcrumb({ items = [] }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb" data-atomic="molecule" data-component="Breadcrumb">
      {items.map((item, i) => (
        <Fragment key={`${item.label}-${i}`}>
          {i > 0 && <Icon name="chevron-right" size={14} />}
          {item.to && i < items.length - 1 ? <Link to={item.to}>{item.label}</Link> : <span aria-current={i === items.length - 1 ? 'page' : undefined}>{item.label}</span>}
        </Fragment>
      ))}
    </nav>
  );
}

export default Breadcrumb;
