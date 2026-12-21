const express = require('express');
const { getTags, createTag } = require('../controllers/tagController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const { tagRules } = require('../middleware/validators');
const validate = require('../middleware/validate');

const router = express.Router();
router.use(protect);

/**
 * @openapi
 * /api/tags:
 *   get:
 *     tags: [Tags]
 *     summary: List all tags
 *     responses:
 *       200:
 *         description: Tags
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/TagsResponse' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *   post:
 *     tags: [Tags]
 *     summary: Create a tag (admin only)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/TagInput' }
 *     responses:
 *       201:
 *         description: Tag created
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/TagResponse' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 */
router.route('/').get(getTags).post(authorize('admin'), tagRules, validate, createTag);

module.exports = router;
