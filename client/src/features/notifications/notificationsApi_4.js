/**
 * @layer api
 * @module notificationsApi
 * @spec 4.4 NotificationBell: notifications stored in the DB, unread count, mark as read
 */
import { baseApi, cleanParams } from '../../api/baseApi_1';

export const NOTIFICATION_POLL_MS = 30000;

export const notificationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getNotifications: build.query({
      query: (params) => ({ url: '/notifications', params: cleanParams(params) }),
      providesTags: ['Notification'],
      extraOptions: { silent: true },
    }),
    markNotificationRead: build.mutation({
      query: (id) => ({ url: `/notifications/${id}/read`, method: 'POST' }),
      invalidatesTags: ['Notification', 'Dashboard'],
    }),
    markAllNotificationsRead: build.mutation({
      query: () => ({ url: '/notifications/read-all', method: 'POST' }),
      invalidatesTags: ['Notification', 'Dashboard'],
    }),
  }),
});

export const { useGetNotificationsQuery, useMarkNotificationReadMutation, useMarkAllNotificationsReadMutation } = notificationsApi;
