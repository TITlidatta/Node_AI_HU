/**
 * @layer app
 * @module App
 * @spec 1.3 / 4.3 Session restoration on load, then routing
 */
import { useSessionRestore } from '../hooks/useSessionRestore_1';
import { AppRouter } from '../routes/AppRouter_1';

export function App() {
  useSessionRestore();
  return <AppRouter />;
}

export default App;
