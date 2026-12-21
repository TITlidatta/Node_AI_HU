const express = require('express');
const { createBug, getBugs, getBug, updateBug, deleteBug } = require('../controllers/bugController');
const { authorize, restrictBugFields, reporterOwnsBug } = require('../middleware/role');
const { loadBug } = require('../middleware/loaders');
const {
  mongoIdParam,
  bugCreateRules,
  bugUpdateRules,
  bugListRules,
} = require('../middleware/validators');
const validate = require('../middleware/validate');

// Mounted at /api/projects/:id/bugs by projectRoutes (protect, loadProject, requireProjectMember already ran).
const router = express.Router({ mergeParams: true });

/**
 * @openapi
 * /api/projects/{id}/bugs:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *   post:
 *     tags: [Bugs]
 *     summary: Report a new bug (any project member)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/BugInput' }
 *     responses:
 *       201:
 *         description: Bug created
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/BugResponse' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   get:
 *     tags: [Bugs]
 *     summary: List bugs with filters and pagination
 *     parameters:
 *       - { name: status, in: query, schema: { type: string, enum: [open, in-progress, resolved, closed] } }
 *       - { name: priority, in: query, schema: { type: string, enum: [low, medium, high, critical] } }
 *       - { name: assignee, in: query, schema: { type: string }, description: "User id, 'me' or 'unassigned'" }
 *       - { name: tag, in: query, schema: { type: string }, description: Tag id }
 *       - { name: search, in: query, schema: { type: string }, description: Case-insensitive partial match on title }
 *       - { name: page, in: query, schema: { type: integer, minimum: 1, default: 1 } }
 *       - { name: limit, in: query, schema: { type: integer, minimum: 1, maximum: 100, default: 10 } }
 *     responses:
 *       200:
 *         description: Paginated bugs
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/BugsResponse' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 */
router
  .route('/')
  .post(bugCreateRules, validate, createBug)
  .get(bugListRules, validate, getBugs);

/**
 * @openapi
 * /api/projects/{id}/bugs/{bugId}:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *     - $ref: '#/components/parameters/BugId'
 *   get:
 *     tags: [Bugs]
 *     summary: Get a bug with populated reporter, assignee and tags
 *     responses:
 *       200:
 *         description: Bug
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/BugResponse' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   patch:
 *     tags: [Bugs]
 *     summary: Partially update a bug (fields depend on role)
 *     description: |
 *       - **Reporter**: title, description, priority — own bugs only
 *       - **Developer**: status — any bug in their project
 *       - **Admin**: title, description, priority, status, assignedTo, tags
 *
 *       Sending a field your role may not change returns **403**.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/BugUpdateInput' }
 *           examples:
 *             developer: { summary: Developer changes status, value: { status: in-progress } }
 *             admin: { summary: Admin assigns, value: { assignedTo: 665f1c2e8a1b2c3d4e5f6a7b, priority: critical } }
 *     responses:
 *       200:
 *         description: Updated bug
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/BugResponse' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   delete:
 *     tags: [Bugs]
 *     summary: Delete a bug and its comments (admin only)
 *     responses:
 *       204: { $ref: '#/components/responses/NoContent' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.use('/:bugId', mongoIdParam('bugId'), validate, loadBug);

router
  .route('/:bugId')
  .get(getBug)
  // Field permissions first so a forbidden field yields 403 before body validation.
  .patch(restrictBugFields, reporterOwnsBug, bugUpdateRules, validate, updateBug)
  .delete(authorize('admin'), deleteBug);

module.exports = router;
