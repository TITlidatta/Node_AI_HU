import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

/** @returns {{ user, token, isAuthenticated, isReady, login, logout }} */
export default function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
