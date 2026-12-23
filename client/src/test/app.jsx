/* Mounts the real route table (lazy pages, guards, shell) in a MemoryRouter with a real store. */
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { makeStore } from '../app/store_1';
import { AppRoutes } from '../routes/AppRouter_1';
import { authState } from './utils';

export function renderApp(route, { role, preloadedState = {} } = {}) {
  const store = makeStore({ auth: authState(role), ...preloadedState });
  const utils = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </Provider>
  );
  return { store, ...utils };
}

/** Responses every signed-in page needs (shell polling) */
export const shellApis = {
  'GET /notifications': { items: [], page: 1, size: 10, totalItems: 0, totalPages: 0, unreadCount: 0 },
  'GET /requests/inbox': { items: [], page: 1, size: 1, totalItems: 2, totalPages: 2, counts: { mine: 2, delegated: 0 } },
};
