import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FormField } from './FormField_1';
import { PasswordInput, PasswordStrength, passwordScore } from './PasswordField_1';
import { AlertBanner } from './AlertBanner_1';
import { Breadcrumb } from './Breadcrumb_1';
import { SegmentedControl } from './SegmentedControl_2';
import { NumberStepper } from './NumberStepper_2';
import { DateRangePicker, MiniCalendar } from './DateRangePicker_2';
import { LeaveBalanceMeter } from './LeaveBalanceMeter_2';
import { SearchSelect } from './SearchSelect_2';
import { RequestCard, RequestMiniRow, whereNow } from './RequestCard_2';
import { Tabs, PillToggle } from './Tabs_3';
import { SlaRing } from './SlaRing_3';
import { CommentComposer } from './CommentComposer_3';
import { StatCard, Sparkline, Delta } from './StatCard_4';
import { NotificationItem } from './NotificationItem_4';
import { Toast } from './Toast_4';
import { Pagination, pageList } from './Pagination_5';
import { SearchInput, FilterChips } from './SearchInput_5';
import { EmptyState, ErrorState, ListSkeleton } from './EmptyState_5';
import { TextInput } from '../atoms/Input_1';

const router = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('form molecules', () => {
  it('FormField links label, error and hint', () => {
    const { rerender } = render(<FormField label="Email" required hint="Work email"><TextInput /></FormField>);
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('aria-describedby');
    expect(screen.getByText('Work email')).toBeInTheDocument();
    rerender(<FormField label="Email" optional error="Enter a valid email address"><TextInput /></FormField>);
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address');
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('password toggle and strength rules', () => {
    render(<><PasswordInput aria-label="Password" /><PasswordStrength value="Abcdefg1" /></>);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByText('Strength: Good')).toBeInTheDocument();
    expect(passwordScore('Abcdef1!')).toBe(4);
    expect(passwordScore('')).toBe(0);
  });

  it('segmented control: click and arrow keys', () => {
    const onChange = jest.fn();
    render(<SegmentedControl label="Type" value="A" onChange={onChange} options={[{ value: 'A', label: 'Alpha', icon: 'plane' }, { value: 'B', label: 'Beta', disabled: true }, { value: 'C', label: 'Gamma' }]} />);
    fireEvent.keyDown(screen.getByRole('radio', { name: /Alpha/ }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('C');
    fireEvent.click(screen.getByRole('radio', { name: 'Gamma' }));
    fireEvent.keyDown(screen.getByRole('radio', { name: /Alpha/ }), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('number stepper clamps', () => {
    const onChange = jest.fn();
    render(<NumberStepper label="Leave" value={1} min={0} max={2} step={1} suffix="days" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Increase Leave' }));
    expect(onChange).toHaveBeenLastCalledWith(2);
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Leave' }));
    expect(onChange).toHaveBeenLastCalledWith(0);
    fireEvent.change(screen.getByLabelText('Leave'), { target: { value: '9' } });
    expect(onChange).toHaveBeenLastCalledWith(2);
    fireEvent.change(screen.getByLabelText('Leave'), { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('date range picker opens a calendar and picks start then end', () => {
    const onChange = jest.fn();
    render(<DateRangePicker start="2030-01-07" end="2030-01-07" onChange={onChange} errors={{ end: 'End date must be on or after the start date' }} />);
    fireEvent.focus(screen.getByLabelText(/End date/));
    expect(screen.getByRole('grid')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^10 January/ }));
    expect(onChange).toHaveBeenLastCalledWith({ start: '2030-01-07', end: '2030-01-10' });
    expect(screen.getByText('End date must be on or after the start date')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Start date/), { target: { value: '2030-01-09' } });
    expect(onChange).toHaveBeenLastCalledWith({ start: '2030-01-09', end: '2030-01-09' });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('mini calendar keyboard and month navigation', () => {
    const onPick = jest.fn();
    render(<MiniCalendar start="2030-01-07" onPick={onPick} overlapRanges={[{ startDate: '2030-01-08', endDate: '2030-01-08' }]} inline />);
    expect(screen.getByRole('button', { name: /8 January, a teammate is away/ })).toHaveClass('is-overlap');
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'Enter' });
    expect(onPick).toHaveBeenCalledWith('2030-01-08');
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('February 2030')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('January 2030')).toBeInTheDocument();
  });

  it('leave meter warns when the request is too big', () => {
    render(<LeaveBalanceMeter total={20} used={4} pending={2} available={14} request={16} />);
    expect(screen.getByRole('alert')).toHaveTextContent('needs 16 days but only 14');
    expect(screen.getByText('This request 16')).toBeInTheDocument();
  });

  it('search select filters, picks with the keyboard and clears', () => {
    const onChange = jest.fn();
    const options = [{ id: '1', name: 'Priya Nair', email: 'p@x', role: 'MANAGER' }, { id: '2', name: 'Isha Rao', email: 'i@x', role: 'HR', disabled: true, note: 'Already your manager' }];
    const { rerender } = render(<SearchSelect aria-label="Manager" options={options} value={null} onChange={onChange} />);
    const box = screen.getByRole('combobox');
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: 'pri' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('1', options[0]);
    fireEvent.change(box, { target: { value: 'zzz' } });
    expect(screen.getByText(/No people match/)).toBeInTheDocument();
    rerender(<SearchSelect aria-label="Manager" options={options} value="1" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

describe('display molecules', () => {
  const r = { id: 'r1', number: 2041, type: 'LEAVE', status: 'PENDING', startDate: '2030-01-07', endDate: '2030-01-09', days: 3, reason: 'Trip', totalSteps: 2, owner: { name: 'Alex Smith' }, currentStep: { index: 0, approver: { name: 'Priya Nair' } }, createdAt: new Date().toISOString() };

  it('request card / mini row / whereNow', () => {
    router(<><RequestCard request={r} showOwner /><RequestMiniRow request={{ ...r, id: 'r2', status: 'APPROVED' }} showOwner /></>);
    expect(screen.getAllByRole('link')[0]).toHaveAttribute('href', '/requests/2041');
    expect(screen.getByText('With Priya N. · Step 1 of 2')).toBeInTheDocument();
    expect(whereNow({ status: 'SENT_BACK' })).toBe('Needs your changes');
    expect(whereNow({ status: 'REJECTED' })).toBe('Closed');
    expect(whereNow({ status: 'WITHDRAWN' })).toBe('');
  });

  it('tabs + pill toggle', () => {
    const onChange = jest.fn();
    render(<><Tabs label="Inbox" value="a" onChange={onChange} tabs={[{ value: 'a', label: 'Mine', count: 3 }, { value: 'b', label: 'Decided' }]} /><PillToggle label="Filter" value="all" onChange={onChange} options={[{ value: 'all', label: 'All' }, { value: 'd', label: 'Decisions' }]} /></>);
    fireEvent.keyDown(screen.getByRole('tab', { name: /Mine/ }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('b');
    fireEvent.keyDown(screen.getByRole('tab', { name: /Mine/ }), { key: 'x' });
    fireEvent.click(screen.getByRole('button', { name: 'Decisions' }));
    expect(onChange).toHaveBeenLastCalledWith('d');
  });

  it('SLA ring states', () => {
    const now = Date.parse('2030-01-01T12:00:00Z');
    const { container, rerender } = render(<SlaRing deadline="2030-01-03T00:00:00Z" timeoutMinutes={2880} now={now} />);
    expect(container.firstChild).toHaveAttribute('data-state', 'ok');
    rerender(<SlaRing deadline="2030-01-01T13:00:00Z" timeoutMinutes={2880} now={now} />);
    expect(container.firstChild).toHaveAttribute('data-state', 'warn');
    rerender(<SlaRing deadline="2030-01-01T09:00:00Z" enteredAt="2029-12-31T09:00:00Z" now={now} showLabel={false} />);
    expect(screen.getByText('Overdue 3 h')).toHaveClass('sr-only');
    rerender(<SlaRing now={now} />);
    expect(container.firstChild).toBeNull();
  });

  it('comment composer quick replies append', () => {
    const onChange = jest.fn();
    render(<CommentComposer value="Hi" onChange={onChange} required error="A comment is required" />);
    fireEvent.click(screen.getByRole('button', { name: 'Needs the bill' }));
    expect(onChange).toHaveBeenCalledWith('Hi Needs the bill');
    expect(screen.getByRole('alert')).toHaveTextContent('A comment is required');
  });

  it('stat card, sparkline and delta', () => {
    router(<><StatCard label="Pending" value={4} unit="req" icon="hourglass" tone="pending" to="/x" foot="2 over 24 h" spark={[1, 3, 2]} /><Delta value={-12} suffix="%" invert>vs last</Delta><Delta value={null} /><Delta value={null}>n/a</Delta><Delta value={0} /><Sparkline data={[]} /></>);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/x');
    expect(screen.getByRole('img', { name: /Trend: 1, 3, 2/ })).toBeInTheDocument();
    expect(screen.getByText('-12%').closest('.stat__delta')).toHaveClass('stat__delta--up');
    expect(screen.getByText('n/a')).toBeInTheDocument();
  });

  it('notification item and toast', () => {
    jest.useFakeTimers();
    const onOpen = jest.fn();
    const onDismiss = jest.fn();
    render(<><NotificationItem item={{ id: 'n', type: 'DECISION', title: 'Request rejected', message: 'No', read: false, createdAt: new Date().toISOString() }} onOpen={onOpen} /><NotificationItem item={{ id: 'm', type: 'OTHER', title: 'X', message: 'Y', read: true, createdAt: new Date().toISOString() }} onOpen={onOpen} /><Toast toast={{ id: 't', variant: 'success', message: 'Saved', title: 'Done' }} onDismiss={onDismiss} duration={1000} /></>);
    fireEvent.keyDown(screen.getByText('Request rejected').closest('[role="button"]'), { key: 'Enter' });
    expect(onOpen).toHaveBeenCalled();
    const toast = screen.getByText('Saved').closest('.toast');
    fireEvent.mouseEnter(toast);
    act(() => { jest.advanceTimersByTime(2000); });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.mouseLeave(toast);
    act(() => { jest.advanceTimersByTime(1100); });
    expect(onDismiss).toHaveBeenCalledWith('t');
    jest.useRealTimers();
  });

  it('pagination', () => {
    expect(pageList(5, 12)).toEqual([1, '…', 4, 5, 6, '…', 12]);
    expect(pageList(1, 3)).toEqual([1, 2, 3]);
    const onPage = jest.fn();
    const onSize = jest.fn();
    const { container, rerender } = render(<Pagination page={2} size={10} totalItems={48} totalPages={5} onPage={onPage} onSize={onSize} />);
    expect(screen.getByText('11–20')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPage).toHaveBeenCalledWith(3);
    fireEvent.change(screen.getByLabelText('Rows per page'), { target: { value: '20' } });
    expect(onSize).toHaveBeenCalledWith(20);
    rerender(<Pagination page={1} size={10} totalItems={0} totalPages={0} onPage={onPage} />);
    expect(container.firstChild).toBeNull();
  });

  it('search input slash shortcut, clear and chips', () => {
    const onChange = jest.fn();
    const onRemove = jest.fn();
    const onClear = jest.fn();
    const { rerender } = render(<><SearchInput value="" onChange={onChange} /><FilterChips chips={[{ key: 'a', label: 'Type: Leave' }, { key: 'b', label: 'Status: Pending' }]} onRemove={onRemove} onClear={onClear} /></>);
    fireEvent.keyDown(document, { key: '/' });
    expect(screen.getByRole('searchbox')).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter Type: Leave' }));
    expect(onRemove).toHaveBeenCalledWith('a');
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(onClear).toHaveBeenCalled();
    rerender(<><SearchInput value="abc" onChange={onChange} /><FilterChips chips={[]} onRemove={onRemove} /></>);
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('empty, error, skeleton, alert, breadcrumb', () => {
    const onRetry = jest.fn();
    router(<><EmptyState title="Inbox zero" text="Nothing waiting" tone="success" compact actions={<button type="button">Go</button>} /><ErrorState onRetry={onRetry} /><ListSkeleton rows={2} /><AlertBanner tone="error" title="Oops" action={<span>act</span>}>Broken</AlertBanner><Breadcrumb items={[{ label: 'My Requests', to: '/requests' }, { label: '#2041' }]} /></>);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Broken');
    expect(screen.getByRole('link', { name: 'My Requests' })).toHaveAttribute('href', '/requests');
    expect(screen.getByText('#2041')).toHaveAttribute('aria-current', 'page');
  });
});
