/**
 * @atomic organism
 * @component UserEditDrawer
 * @spec Admin · Users · Edit user (page 39): 420 px drawer — profile header, role select, reporting manager
 *       (tree picker, "No manager" option), leave balance stepper; demoting someone who still has reports or
 *       picking a loop is refused by the server and shown inline; Save / Cancel footer
 * @composedOf organisms/Drawer, organisms/ReportingTreePicker, molecules/FormField, molecules/NumberStepper,
 *             molecules/AlertBanner, atoms/Select, atoms/Button, atoms/Avatar, atoms/RoleChip
 */
import { useEffect, useState } from 'react';
import { Drawer } from './Modal_1';
import { ReportingTreePicker } from './ReportingTreePicker_2';
import { FormField } from '../molecules/FormField_1';
import { NumberStepper } from '../molecules/NumberStepper_2';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { Select, Checkbox } from '../atoms/Input_1';
import { Button } from '../atoms/Button_1';
import { Avatar } from '../atoms/Avatar_1';
import { RoleChip } from '../atoms/Badge_1';
import { ROLE_LABELS, toOptions } from '../../utils/constants_1';

/** @param {{ user: object|null, users: object[], onClose: () => void, onSave: (body: object) => Promise<any> }} props */
export function UserEditDrawer({ user, users = [], onClose, onSave }) {
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) setValues({ role: user.role, managerId: user.manager?.id || null, leaveBalance: user.leaveBalance ?? 0 });
    setErrors({});
  }, [user]);

  if (!user || !values) return null;
  const reports = users.filter((u) => u.manager?.id === user.id).length;
  const changed = values.role !== user.role || values.managerId !== (user.manager?.id || null) || Number(values.leaveBalance) !== Number(user.leaveBalance);

  const save = async () => {
    const lb = Number(values.leaveBalance);
    if (Number.isNaN(lb) || lb < 0 || lb > 365) { setErrors({ leaveBalance: 'Leave balance must be between 0 and 365' }); return; }
    const body = {};
    if (values.role !== user.role) body.role = values.role;
    if (values.managerId !== (user.manager?.id || null)) body.managerId = values.managerId;
    if (lb !== Number(user.leaveBalance)) body.leaveBalance = lb;
    setSaving(true);
    try {
      await onSave(body);
      onClose();
    } catch (err) {
      setErrors({ ...(err?.fieldErrors || {}), form: err?.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open={Boolean(user)}
      onClose={onClose}
      title="Edit user"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={saving} loadingText="Saving" disabled={!changed}>Save changes</Button></>}
    >
      <div className="row" style={{ gap: 14 }}>
        <Avatar name={user.name} size="xl" />
        <div style={{ minWidth: 0 }}>
          <p style={{ fontWeight: 700, fontSize: 16 }}>{user.name}</p>
          <p className="t-small" style={{ color: 'var(--text-tertiary)' }}>{user.email}</p>
          <div className="row" style={{ gap: 6, marginTop: 6 }}><RoleChip role={user.role} size="sm" />{reports > 0 && <span className="t-small" style={{ color: 'var(--text-secondary)' }}>{reports} direct {reports === 1 ? 'report' : 'reports'}</span>}</div>
        </div>
      </div>
      {errors.form && <AlertBanner tone="error">{errors.form}</AlertBanner>}
      <FormField label="Role" error={errors.role} hint={reports > 0 && !['MANAGER', 'HR'].includes(values.role) ? `Reassign ${reports} reports before changing this role.` : undefined}>
        <Select value={values.role} options={toOptions(ROLE_LABELS)} onChange={(e) => setValues({ ...values, role: e.target.value })} />
      </FormField>
      <FormField label="Leave balance" error={errors.leaveBalance} hint="Working days available this year">
        <NumberStepper label="Leave balance" value={values.leaveBalance} min={0} max={365} step={0.5} suffix="days" onChange={(n) => setValues({ ...values, leaveBalance: n })} />
      </FormField>
      <div className="field">
        <span className="field__label">Reporting manager</span>
        <Checkbox label="No manager" checked={!values.managerId} onChange={(e) => setValues({ ...values, managerId: e.target.checked ? null : user.manager?.id || null })} />
        {errors.managerId && <p className="field__error" role="alert">{errors.managerId}</p>}
        <ReportingTreePicker users={users} subjectId={user.id} value={values.managerId} onChange={(id) => setValues({ ...values, managerId: id })} />
      </div>
    </Drawer>
  );
}

export default UserEditDrawer;
