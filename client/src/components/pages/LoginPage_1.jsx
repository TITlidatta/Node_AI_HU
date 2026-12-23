/**
 * @atomic page
 * @component LoginPage
 * @spec Login (page 13) · route /login (public only). After sign-in returns to the page the user tried to open.
 * @composedOf templates/AuthLayout, organisms/LoginForm
 */
import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../templates/AuthLayout_1';
import { LoginForm } from '../organisms/LoginForm_1';
import { useLoginMutation } from '../../features/auth/authApi_1';

export function LoginPage() {
  const [login] = useLoginMutation();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => { document.title = 'Sign in · ApproveIt'; }, []);
  const onSubmit = useCallback(async (values) => {
    await login(values).unwrap();
    navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
  }, [login, navigate, location.state]);
  return (
    <AuthLayout>
      <LoginForm onSubmit={onSubmit} />
    </AuthLayout>
  );
}

export default LoginPage;
