/**
 * @atomic page
 * @component RegisterPage
 * @spec Register (page 14) · route /register (public only). Creates the account, signs in, lands on the
 *       dashboard (which shows the No-manager state until an admin assigns one).
 * @composedOf templates/AuthLayout, organisms/RegisterForm
 */
import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthLayout } from '../templates/AuthLayout_1';
import { RegisterForm } from '../organisms/RegisterForm_1';
import { useRegisterMutation, useLoginMutation, useLazyCheckEmailQuery } from '../../features/auth/authApi_1';
import { toastService } from '../../services/toastService_4';

export function RegisterPage() {
  const [register] = useRegisterMutation();
  const [login] = useLoginMutation();
  const [check] = useLazyCheckEmailQuery();
  const navigate = useNavigate();
  useEffect(() => { document.title = 'Create account · ApproveIt'; }, []);
  const onSubmit = useCallback(async (values) => {
    await register(values).unwrap();
    await login({ email: values.email, password: values.password }).unwrap();
    toastService.success(`Welcome, ${values.name.split(' ')[0]}! Your account is ready.`);
    navigate('/dashboard', { replace: true });
  }, [register, login, navigate]);
  const checkEmail = useCallback((email) => check(email).unwrap(), [check]);
  return (
    <AuthLayout>
      <RegisterForm onSubmit={onSubmit} checkEmail={checkEmail} />
    </AuthLayout>
  );
}

export default RegisterPage;
