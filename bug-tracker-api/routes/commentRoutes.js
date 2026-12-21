const express = require('express');
const { getComments, addComment, deleteComment } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');
const { ownerOrAdmin } = require('../middleware/role');
const { loadBugWithAccess, loadComment } = require('../middleware/loaders');
const { mongoIdParam, commentRules } = require('../middleware/validators');
const validate = require('../middleware/validate');

// Mounted at /api/bugs/:bugId/comments.
const router = express.Router({ mergeParams: true });
router.use(protect, mongoIdParam('bugId'), validate, loadBugWithAccess);

/**
 * @openapi
 * /api/bugs/{bugId}/comments:
 *   parameters:
 *     - $ref: '#/components/parameters/BugId'
 *   get:
 *     tags: [Comments]
 *     summary: List comments for a bug, oldest first, with author names
 *     responses:
 *       200:
 *         description: Comments
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/CommentsResponse' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   post:
 *     tags: [Comments]
 *     summary: Add a comment to a bug
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CommentInput' }
 *     responses:
 *       201:
 *         description: Comment created
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/CommentResponse' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.route('/').get(getComments).post(commentRules, validate, addComment);

/**
 * @openapi
 * /api/bugs/{bugId}/comments/{commentId}:
 *   parameters:
 *     - $ref: '#/components/parameters/BugId'
 *     - { name: commentId, in: path, required: true, schema: { type: string } }
 *   delete:
 *     tags: [Comments]
 *     summary: Delete own comment (admins can delete any)
 *     responses:
 *       204: { $ref: '#/components/responses/NoContent' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.delete(
  '/:commentId',
  mongoIdParam('commentId'),
  validate,
  loadComment,
  ownerOrAdmin('comment', 'author'),
  deleteComment
);

module.exports = router;
