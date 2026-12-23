/**
 * @atomic organism
 * @component RegisterForm
 * @spec Register (page 14): full name, work email (async "already registered" check on blur), password with
 *       strength meter + rule checklist, confirm password; submit disabled until valid; new accounts are
 *       Employees without a manager (the dashboard then shows the No-manager state)
 * @composedOf molecules/FormField, molecules/PasswordInput, molecules/PasswordStrength, atoms/TextInput, atoms/Button
 */
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { FormField } from '../molecules/FormField_1';
import { PasswordInput, PasswordStrength } from '../molecules/PasswordField_1';
import { AlertBanner } from '../molecules/AlertBanner_1';
import { TextInput } from '../atoms/Input_1';
import { Button } from '../atoms/Button_1';
import { Spinner } from '../atoms/Spinner_1';
import { Icon } from '../atoms/Icon_1';
import { useForm } from '../../hooks/useForm_1';
import { createValidator, rules } from '../../utils/validation_1';

const validate = createValidator({
  name: [rules.required('Full name'), rules.minLength('Full name', 2), rules.maxLength('Full name', 60)],
  email: [rules.required('Email'), rules.email()],
  password: [rules.required('Password'), rules.password()],
  confirmPassword: [rules.required('Confirm password'), rules.matches('password', 'Passwords')],
});

/**
 * @param {{ onSubmit: (v: {name:string,email:string,password:string}) => Promise<any>,
 *   checkEmail?: (email:string) => Promise<{available:boolean}> }} props
 */
export function RegisterForm({ onSubmit, checkEmail }) {
  const [emailState, setEmailState] = useState('idle');
  const submit = useCallback(
    (v) => onSubmit({ name: v.name.trim(), email: v.email.trim().toLowerCase(), password: v.password }),
    [onSubmit]
  );
  const form = useForm({ initialValues: { name: '', email: '', password: '', confirmPassword: '' }, validate, onSubmit: submit });

  const onEmailBlur = async (e) => {
    form.handleBlur(e);
    if (!checkEmail || form.errors.email || !form.values.email) return;
    setEmailState('checking');
    try {
      const res = await checkEmail(form.values.email.trim().toLowerCase());
      if (res && res.available === false) {
        setEmailState('taken');
        form.setServerErrors((prev) => ({ ...prev, email: 'This email is already registered' }));
      } else setEmailState('ok');
    } catch {
      setEmailState('idle');
    }
  };

  return (
    <div data-atomic="organism" data-component="RegisterForm">
      <h1 className="auth__title">Create your account</h1>
      <p className="auth__sub">You’ll join as an Employee. An admin assigns your manager.</p>
      <form className="auth__form" onSubmit={form.handleSubmit} noValidate>
        {form.submitted && !form.isValid && <AlertBanner tone="error">Fix the highlighted fields to continue.</AlertBanner>}
        <FormField label="Full name" error={form.errorFor('name')} required>
          <TextInput {...form.field('name')} icon="user" autoComplete="name" placeholder="Alex Smith" autoFocus />
        </FormField>
        <FormField label="Work email" error={form.errorFor('email')} required hint={emailState === 'ok' ? 'Email is available' : undefined}>
          <TextInput
            {...form.field('email')}
            onBlur={onEmailBlur}
            type="email"
            icon="mail"
            autoComplete="email"
            placeholder="you@company.com"
            trailing={emailState === 'checking' ? <Spinner size={14} label="Checking email" /> : emailState === 'ok' ? <Icon name="circle-check" size={16} style={{ color: 'var(--success-fg)' }} /> : null}
          />
        </FormField>
        <div className="field">
          <FormField label="Password" error={form.errorFor('password')} required>
            <PasswordInput {...form.field('password')} autoComplete="new-password" placeholder="Create a password" />
          </FormField>
          <PasswordStrength value={form.values.password} />
        </div>
        <FormField label="Confirm password" error={form.errorFor('confirmPassword')} required>
          <PasswordInput {...form.field('confirmPassword')} autoComplete="new-password" placeholder="Repeat the password" />
        </FormField>
        <Button type="submit" size="lg" block loading={form.submitting} loadingText="Creating account" disabled={form.submitted && !form.isValid}>Create account</Button>
      </form>
      <p className="auth__switch">Already have an account? <Link to="/login">Sign in</Link></p>
    </div>
  );
}

export default RegisterForm;
