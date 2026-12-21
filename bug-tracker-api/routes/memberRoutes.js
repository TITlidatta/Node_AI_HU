const express = require('express');
const { getMembers, addMember, removeMember } = require('../controllers/memberController');
const { authorize } = require('../middleware/role');
const { mongoIdParam, memberRules } = require('../middleware/validators');
const validate = require('../middleware/validate');

// Mounted at /api/projects/:id/members by projectRoutes (protect, loadProject, requireProjectMember already ran).
const router = express.Router({ mergeParams: true });

/**
 * @openapi
 * /api/projects/{id}/members:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *   get:
 *     tags: [Members]
 *     summary: List project members
 *     responses:
 *       200:
 *         description: Members
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/MembersResponse' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *   post:
 *     tags: [Members]
 *     summary: Add a user to the project (admin only)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/MemberInput' }
 *     responses:
 *       201:
 *         description: Updated member list
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/MembersResponse' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router
  .route('/')
  .get(getMembers)
  .post(authorize('admin'), memberRules, validate, addMember);

/**
 * @openapi
 * /api/projects/{id}/members/{userId}:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *     - { name: userId, in: path, required: true, schema: { type: string } }
 *   delete:
 *     tags: [Members]
 *     summary: Remove a member from the project (admin only)
 *     responses:
 *       204: { $ref: '#/components/responses/NoContent' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
router.delete('/:userId', authorize('admin'), mongoIdParam('userId'), validate, removeMember);

module.exports = router;
