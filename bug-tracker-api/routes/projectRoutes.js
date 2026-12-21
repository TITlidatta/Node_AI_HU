const express = require('express');
const {
  createProject,
  getProjects,
  getProject,
  updateProject,
  deleteProject,
} = require('../controllers/projectController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const { loadProject, requireProjectMember } = require('../middleware/loaders');
const { mongoIdParam, projectCreateRules, projectUpdateRules } = require('../middleware/validators');
const validate = require('../middleware/validate');
const bugRoutes = require('./bugRoutes');
const memberRoutes = require('./memberRoutes');

const router = express.Router();
router.use(protect);

/**
 * @openapi
 * /api/projects:
 *   post:
 *     tags: [Projects]
 *     summary: Create a project (admin only)
 *     description: The creator is automatically added as a member.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ProjectInput' }
 *     responses:
 *       201:
 *         description: Project created
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ProjectResponse' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *   get:
 *     tags: [Projects]
 *     summary: List projects the user is a member of (admins see all), with bug stats
 *     responses:
 *       200:
 *         description: Projects
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ProjectsResponse' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router
  .route('/')
  .post(authorize('admin'), projectCreateRules, validate, createProject)
  .get(getProjects);

/**
 * @openapi
 * /api/projects/{id}:
 *   parameters:
 *     - $ref: '#/components/parameters/ProjectId'
 *   get:
 *     tags: [Projects]
 *     summary: Get a project with populated members
 *     responses:
 *       200:
 *         description: Project
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ProjectResponse' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   patch:
 *     tags: [Projects]
 *     summary: Update a project (admin only)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ProjectUpdateInput' }
 *     responses:
 *       200:
 *         description: Updated project
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ProjectResponse' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   delete:
 *     tags: [Projects]
 *     summary: Delete a project with all its bugs and comments (admin only)
 *     responses:
 *       204: { $ref: '#/components/responses/NoContent' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
// Every /:id/... route below has req.project loaded.
router.use('/:id', mongoIdParam('id'), validate, loadProject);

// Nested resources — any project member (admins always) may reach these.
router.use('/:id/bugs', requireProjectMember, bugRoutes);
router.use('/:id/members', requireProjectMember, memberRoutes);

router
  .route('/:id')
  .get(requireProjectMember, getProject)
  .patch(authorize('admin'), projectUpdateRules, validate, updateProject)
  .delete(authorize('admin'), deleteProject);

module.exports = router;
