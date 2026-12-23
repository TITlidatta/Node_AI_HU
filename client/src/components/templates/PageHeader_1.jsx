/**
 * @atomic template
 * @component PageHeader
 * @spec Every page: optional breadcrumb / eyebrow, H1 title (30 / 38), subtitle, actions aligned right
 *       (actions stretch full-width on mobile)
 * @composedOf molecules/Breadcrumb
 */
import { Breadcrumb } from '../molecules/Breadcrumb_1';

/** @param {{ title: React.ReactNode, subtitle?: React.ReactNode, actions?: React.ReactNode, breadcrumb?: Array<{label:string,to?:string}>, eyebrow?: React.ReactNode }} props */
export function PageHeader({ title, subtitle, actions, breadcrumb, eyebrow }) {
  return (
    <header className="page-head" data-atomic="template" data-component="PageHeader">
      <div style={{ minWidth: 0 }}>
        {breadcrumb && <Breadcrumb items={breadcrumb} />}
        {eyebrow && <p className="page-head__eyebrow">{eyebrow}</p>}
        <h1 className="page-head__title">{title}</h1>
        {subtitle && <p className="page-head__sub">{subtitle}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </header>
  );
}

export default PageHeader;
