import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { baseApi } from '../api/baseApi';

// Server state only. Endpoints from projectsApi, bugsApi, usersApi, tagsApi,
// profileApi and commentsApi all live in baseApi's reducer.
export const store = configureStore({
  reducer: {
    [baseApi.reducerPath]: baseApi.reducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
});

// Refetch on window focus / reconnect.
setupListeners(store.dispatch);
