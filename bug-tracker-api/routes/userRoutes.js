const express = require('express');
const { getUsers } = require('../controllers/userController');
const { protect } = require('../middleware/auth');

const router = express.Router();

/**
 * @openapi
 * /api/users:
 *   get:
 *     tags: [Users]
 *     summary: List all users (name, email, role)
 *     responses:
 *       200:
 *         description: Users
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/UsersResponse' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
router.get('/', protect, getUsers);

module.exports = router;
