/**
 * @atomic molecule
 * @component NotificationItem
 * @spec Notifications (bell dropdown + page): type icon tile, bold title, message, relative time, unread dot;
 *       clicking marks it read and opens its link
 * @composedOf atoms/Icon
 */
import { Icon } from '../atoms/Icon_1';
import { cx } from '../../utils/cx_1';
import { relativeDay } from '../../utils/format_1';

const ICONS = { ASSIGNMENT: 'inbox', DECISION: 'circle-check', ESCALATION: 'forward', MANAGER_CHANGE: 'user-cog', DELEGATION: 'arrow-right-left' };

/** @param {{ item: { id:string, type:string, title:string, message:string, read:boolean, createdAt:string, link?:string }, onOpen: (item:object)=>void }} props */
export function NotificationItem({ item, onOpen }) {
  const icon = item.type === 'DECISION' && /reject/i.test(item.title) ? 'circle-x' : item.type === 'DECISION' && /sent back/i.test(item.title) ? 'corner-up-left' : ICONS[item.type] || 'bell';
  return (
    <div
      role="button"
      tabIndex={0}
      className={cx('notif', !item.read && 'is-unread')}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(item); } }}
      data-atomic="molecule"
      data-component="NotificationItem"
    >
      <span className={cx('notif__icon', `notif__icon--${String(item.type).toLowerCase()}`)}><Icon name={icon} size={17} /></span>
      <div className="notif__body">
        <p className="notif__title">{item.title}{!item.read && <span className="sr-only"> (unread)</span>}</p>
        <p className="notif__msg">{item.message}</p>
      </div>
      <time className="notif__time" dateTime={item.createdAt}>{relativeDay(item.createdAt)}</time>
    </div>
  );
}

export default NotificationItem;
