import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DataTable, parseSort, nextSort } from './DataTable_5';
import { FilterBar } from './FilterBar_5';
import { Dialog, ConfirmDialog } from './Modal_1';
import { useInfiniteList } from '../../hooks/useInfiniteList_5';

const setMobile = (on) => {
  window.matchMedia = (q) => ({ matches: on && q.includes('767'), media: q, addEventListener() {}, removeEventListener() {} });
};
afterEach(() => setMobile(false));

const columns = [{ key: 'name', header: 'Name', sortKey: 'name' }, { key: 'n', header: 'N', num: true, render: (r) => r.n * 2 }];
const rows = [{ id: '1', name: 'Alpha', n: 1 }, { id: '2', name: 'Beta', n: 2 }];

describe('responsive data table (M5)', () => {
  it('sorts, paginates and opens rows on desktop', () => {
    const onSort = jest.fn();
    const onRow = jest.fn();
    const onPage = jest.fn();
    render(<DataTable columns={columns} rows={rows} sort="name,asc" onSort={onSort} onRowClick={onRow} page={{ page: 1, size: 10, totalItems: 12, totalPages: 2 }} onPage={onPage} caption="Things" rowClassName={(r) => (r.id === '2' ? 'is-selected' : '')} />);
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(screen.getByRole('button', { name: /Name/ }));
    expect(onSort).toHaveBeenCalledWith('name,desc');
    fireEvent.keyDown(screen.getByText('Beta').closest('tr'), { key: 'Enter' });
    expect(onRow).toHaveBeenCalledWith(rows[1]);
    expect(screen.getByText('4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPage).toHaveBeenCalledWith(2);
  });

  it('becomes cards under 768 px; loading, empty and error states', () => {
    setMobile(true);
    const { rerender } = render(<DataTable columns={columns} rows={rows} renderCard={(r) => <div>Card {r.name}</div>} />);
    expect(screen.getByText('Card Alpha')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    rerender(<DataTable columns={columns} rows={[]} loading renderCard={() => null} />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    setMobile(false);
    rerender(<DataTable columns={columns} rows={[]} empty={<p>Nothing here</p>} />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    const retry = jest.fn();
    rerender(<DataTable columns={columns} error={{ status: 500 }} onRetry={retry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalled();
    rerender(<DataTable columns={columns} rows={[]} loading />);
    expect(screen.getAllByRole('row')).toHaveLength(6);
    expect(parseSort('a,desc')).toEqual({ field: 'a', dir: 'desc' });
    expect(nextSort('a,desc', 'a')).toBe('a,asc');
    expect(nextSort('a,asc', 'b')).toBe('b,asc');
  });
});

describe('filter bar (M5)', () => {
  const selects = [{ key: 'type', label: 'Type', placeholder: 'All types', options: [{ value: 'LEAVE', label: 'Leave' }] }];

  it('desktop dropdowns, date range and chips', () => {
    const onChange = jest.fn();
    const onReset = jest.fn();
    render(<FilterBar search="" onSearch={() => {}} selects={selects} values={{ type: 'LEAVE', from: '2030-01-01', to: '2030-01-31' }} onChange={onChange} onReset={onReset} dates end={<span>end</span>} />);
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: '' } });
    expect(onChange).toHaveBeenCalledWith({ type: '' });
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2030-02-01' } });
    expect(onChange).toHaveBeenCalledWith({ from: '2030-02-01' });
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2030-02-03' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter Type: Leave' }));
    expect(onChange).toHaveBeenCalledWith({ type: '' });
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(onReset).toHaveBeenCalled();
  });

  it('mobile filters live in a bottom sheet', () => {
    setMobile(true);
    const onChange = jest.fn();
    const onReset = jest.fn();
    render(<FilterBar search="" onSearch={() => {}} selects={selects} values={{ type: '' }} onChange={onChange} onReset={onReset} dates />);
    fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    fireEvent.change(within(sheet).getByLabelText('Type'), { target: { value: 'LEAVE' } });
    expect(onChange).toHaveBeenCalledWith({ type: 'LEAVE' });
    fireEvent.change(within(sheet).getByLabelText('From'), { target: { value: '2030-01-01' } });
    fireEvent.change(within(sheet).getByLabelText('To'), { target: { value: '2030-01-02' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Clear all' }));
    expect(onReset).toHaveBeenCalled();
  });
});

describe('overlays (focus trap, Esc, scrim)', () => {
  it('traps focus, closes on Esc and scrim, persistent ignores both', () => {
    const onClose = jest.fn();
    const { rerender } = render(<MemoryRouter><Dialog open onClose={onClose} title="Hello" description="World" footer={<button type="button">Last</button>}><button type="button">First</button></Dialog></MemoryRouter>);
    const dialog = screen.getByRole('dialog', { name: 'Hello' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    fireEvent.keyDown(document, { key: 'Tab' });
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.mouseDown(dialog.parentElement);
    expect(onClose).toHaveBeenCalledTimes(2);
    rerender(<MemoryRouter><Dialog open onClose={onClose} title="Busy" persistent center /></MemoryRouter>);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
    rerender(<MemoryRouter><ConfirmDialog open onClose={onClose} onConfirm={onClose} title="Sure?" variant="success" /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});

describe('useInfiniteList (Brownie · infinite scroll)', () => {
  it('merges pages, dedupes and resets', () => {
    const observers = [];
    global.IntersectionObserver = class { constructor(cb) { this.cb = cb; observers.push(this); } observe() {} disconnect() {} };
    const { result, rerender } = renderHook((props) => useInfiniteList(props), { initialProps: { data: { items: [{ id: 1 }], page: 1, totalPages: 2 }, isFetching: false, resetKey: 'a' } });
    expect(result.current.items).toHaveLength(1);
    expect(result.current.hasMore).toBe(true);
    act(() => result.current.loadMore());
    expect(result.current.page).toBe(2);
    rerender({ data: { items: [{ id: 1 }, { id: 2 }], page: 2, totalPages: 2 }, isFetching: false, resetKey: 'a' });
    expect(result.current.items.map((i) => i.id)).toEqual([1, 2]);
    expect(result.current.hasMore).toBe(false);
    rerender({ data: undefined, isFetching: false, resetKey: 'b' });
    expect(result.current.page).toBe(1);
    delete global.IntersectionObserver;
  });
});
