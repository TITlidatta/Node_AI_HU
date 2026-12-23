import { fireEvent, render, screen } from '@testing-library/react';
import { Button, IconButton } from './Button_1';
import { TextInput, Textarea, Select, Checkbox, Switch } from './Input_1';
import { Badge, StatusBadge, RoleChip, TypeChip, CountBadge } from './Badge_1';
import { Avatar, AvatarStack, avatarColor } from './Avatar_1';
import { Card } from './Card_1';
import { Tooltip, Kbd } from './Tooltip_1';
import { Spinner } from './Spinner_1';
import { Icon, ICON_NAMES } from './Icon_1';
import { Skeleton } from './Skeleton_5';

describe('atoms', () => {
  it('Button variants, loading and icon button', () => {
    const onClick = jest.fn();
    const { rerender } = render(<Button variant="danger" size="sm" icon="trash" iconRight="arrow-right" onClick={onClick}>Delete</Button>);
    const btn = screen.getByRole('button', { name: /delete/i });
    expect(btn).toHaveClass('btn', 'btn--danger', 'btn--sm');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalled();
    rerender(<Button loading loadingText="Saving">Save</Button>);
    expect(screen.getByRole('button', { name: /saving/i })).toBeDisabled();
    render(<IconButton icon="x" label="Close" badge={<span>3</span>} />);
    expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('title', 'Close');
  });

  it('inputs: invalid, disabled lock, counter, select, checkbox, switch', () => {
    const onSwitch = jest.fn();
    render(
      <>
        <TextInput aria-label="Name" invalid icon="user" prefix="₹" />
        <TextInput aria-label="Locked" disabled />
        <Textarea aria-label="Reason" value="hello" maxLength={500} onChange={() => {}} />
        <Select aria-label="Type" placeholder="All" options={[{ value: 'A', label: 'Alpha' }]} value="" onChange={() => {}} />
        <Checkbox label="Remember" />
        <Switch checked={false} onChange={onSwitch} label="Dark" />
      </>
    );
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Locked')).toBeDisabled();
    expect(screen.getByText('5 / 500')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Alpha' })).toBeInTheDocument();
    expect(screen.getByLabelText('Remember')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Dark' }));
    expect(onSwitch).toHaveBeenCalledWith(true);
  });

  it('badges carry words, never colour alone', () => {
    render(
      <>
        <StatusBadge status="SENT_BACK" />
        <StatusBadge status="WEIRD" size="sm" />
        <RoleChip role="HR" />
        <RoleChip role={null} />
        <TypeChip type="EXPENSE" long />
        <Badge tone="success" dot icon="check" square>Ok</Badge>
        <CountBadge count={12} label="12 unread" />
        <CountBadge count={0} />
        <CountBadge count={4} soft />
      </>
    );
    expect(screen.getByText('Sent Back')).toHaveClass('badge--sent-back');
    expect(screen.getByText('WEIRD')).toBeInTheDocument();
    expect(screen.getByText('HR')).toBeInTheDocument();
    expect(screen.getByText('Expense claim')).toBeInTheDocument();
    expect(screen.getByLabelText('12 unread')).toHaveTextContent('9+');
    expect(screen.getByText('4')).toHaveClass('badge--count-soft');
  });

  it('avatars use a stable colour from the name', () => {
    expect(avatarColor('Priya Nair')).toBe(avatarColor('Priya Nair'));
    expect(avatarColor('')).toBeGreaterThanOrEqual(1);
    const { container } = render(<><Avatar name="Priya Nair" size="lg" away /><AvatarStack names={['A B', 'C D', 'E F', 'G H']} max={2} /></>);
    expect(screen.getAllByText('PN')[0]).toBeInTheDocument();
    expect(screen.getByText('+2')).toBeInTheDocument();
    expect(container.querySelector('.avatar__away')).toBeTruthy();
  });

  it('card, tooltip, kbd, spinner, icon, skeleton', () => {
    render(
      <>
        <Card title="Leave balance" sub="This year" actions={<button type="button">More</button>} flush>Body</Card>
        <Tooltip text="Escalates in 14 min"><span>SLA</span></Tooltip>
        <Kbd>Esc</Kbd>
        <Spinner label="Loading" />
        <Icon name="check" label="Done" />
        <Icon name="does-not-exist" />
        <Skeleton circle w={20} h={20} />
      </>
    );
    expect(screen.getByRole('heading', { name: 'Leave balance' })).toBeInTheDocument();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Escalates in 14 min');
    expect(screen.getByText('Esc').tagName).toBe('KBD');
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(screen.getByRole('img', { name: 'Done' })).toBeInTheDocument();
    expect(ICON_NAMES.length).toBeGreaterThan(60);
  });
});
