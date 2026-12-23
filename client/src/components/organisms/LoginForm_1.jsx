/**
 * @atomic organism
 * @component LoginForm
 * @spec Login (page 13): email + password (show/hide), errors on blur & submit, "Invalid email or password"
 *       banner from the server, loading button "Signing in", link to Register; demo account chips fill the form
 * @composedOf molecules/FormField, molecules/PasswordInput, molecules/AlertBanner, atoms/TextInput, atoms/Button, atoms/Avatar
 */
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { FormField } from '../molecules/FormField_1';
import { PasswordInput } from '../molecules/PasswordField_1';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { TextInput } from '../atoms/Input_1';
import { Button } from '../atoms/Button_1';
import { Avatar } from '../atoms/Avatar_1';
import { Icon } from '../atoms/Icon_1';
import { useForm } from '../../hooks/useForm_1';
import { createValidator, rules } from '../../utils/validation_1';

const validate = createValidator({
  email: [rules.required('Email'), rules.email()],
  password: [rules.required('Password')],
});

export const DEMO_ACCOUNTS = [
  { email: 'alex.smith@approveit.test', name: 'Alex Smith', role: 'Employee' },
  { email: 'priya.nair@approveit.test', name: 'Priya Nair', role: 'Manager' },
  { email: 'isha.rao@approveit.test', name: 'Isha Rao', role: 'HR' },
  { email: 'dev.patel@approveit.test', name: 'Dev Patel', role: 'Admin' },
];
export const DEMO_PASSWORD = 'Test@1234';

/** @param {{ onSubmit: (values: {email:string,password:string}) => Promise<any>, showDemo?: boolean }} props */
export function LoginForm({ onSubmit, showDemo = true }) {
  const [serverError, setServerError] = useState('');
  const submit = useCallback(async (values) => {
    setServerError('');
    try {
      return await onSubmit({ email: values.email.trim().toLowerCase(), password: values.password });
    } catch (err) {
      setServerError(err?.status === 401 ? 'Invalid email or password. Check both and try again.' : err?.message || 'Could not sign in.');
      throw err;
    }
  }, [onSubmit]);
  const form = useForm({ initialValues: { email: '', password: '' }, validate, onSubmit: submit });

  return (
    <div data-atomic="organism" data-component="LoginForm">
      <h1 className="auth__title">Welcome back</h1>
      <p className="auth__sub">Sign in to review and raise requests.</p>
      <form className="auth__form" onSubmit={form.handleSubmit} noValidate>
        {serverError && <AlertBanner tone="error">{serverError}</AlertBanner>}
        <FormField label="Work email" error={form.errorFor('email')} required>
          <TextInput {...form.field('email')} type="email" icon="mail" autoComplete="email" placeholder="you@company.com" autoFocus />
        </FormField>
        <FormField label="Password" error={form.errorFor('password')} required>
          <PasswordInput {...form.field('password')} autoComplete="current-password" placeholder="Enter your password" />
        </FormField>
        <Button type="submit" size="lg" block loading={form.submitting} loadingText="Signing in" iconRight="arrow-right">Sign in</Button>
      </form>
      <p className="auth__switch">New to ApproveIt? <Link to="/register">Create an account</Link></p>
      {showDemo && (
        <div className="auth__demo">
          <p className="auth__demo-title"><Icon name="sparkles" size={14} /> Demo accounts · password {DEMO_PASSWORD}</p>
          <div className="auth__demo-list">
            {DEMO_ACCOUNTS.map((a) => (
              <button key={a.email} type="button" className="demo-chip" onClick={() => form.setValues({ email: a.email, password: DEMO_PASSWORD })}>
                <Avatar name={a.name} size="xs" />
                {a.role}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default LoginForm;
