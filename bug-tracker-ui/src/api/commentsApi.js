import { baseApi } from './baseApi';

const commentsTag = (bugId) => ({ type: 'Comment', id: bugId });

export const commentsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // GET /api/bugs/:bugId/comments (bonus)
    getComments: build.query({
      query: (bugId) => `/bugs/${bugId}/comments`,
      transformResponse: (res) => res.data.comments,
      providesTags: (result, error, bugId) => [commentsTag(bugId)],
    }),

    // POST /api/bugs/:bugId/comments
    addComment: build.mutation({
      query: ({ bugId, content }) => ({ url: `/bugs/${bugId}/comments`, method: 'POST', body: { content } }),
      invalidatesTags: (result, error, { bugId }) => (error ? [] : [commentsTag(bugId)]),
    }),

    // DELETE /api/bugs/:bugId/comments/:commentId
    deleteComment: build.mutation({
      query: ({ bugId, commentId }) => ({ url: `/bugs/${bugId}/comments/${commentId}`, method: 'DELETE' }),
      invalidatesTags: (result, error, { bugId }) => (error ? [] : [commentsTag(bugId)]),
    }),
  }),
});

export const { useGetCommentsQuery, useAddCommentMutation, useDeleteCommentMutation } = commentsApi;
