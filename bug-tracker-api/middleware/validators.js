const { body, param, query } = require('express-validator');
const { ROLES, STATUSES, PRIORITIES } = require('../models/constants');

const URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true };

const mongoIdParam = (name) => param(name).isMongoId().withMessage(`${name} must be a valid id`);

const registerRules = [
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('email').trim().isEmail().withMessage('Email must be a valid email address').toLowerCase(),
  body('password').isString().isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('role')
    .optional()
    .isIn(ROLES)
    .withMessage(`Role must be one of: ${ROLES.join(', ')}`),
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Email must be a valid email address').toLowerCase(),
  body('password').isString().notEmpty().withMessage('Password is required'),
];

const profileRules = [
  body('bio').optional().isString().isLength({ max: 300 }).withMessage('Bio cannot exceed 300 characters'),
  body('avatar')
    .optional({ values: 'falsy' })
    .trim()
    .isURL(URL_OPTIONS)
    .withMessage('Avatar must be a valid http(s) URL'),
  body('github')
    .optional({ values: 'falsy' })
    .trim()
    .isURL(URL_OPTIONS)
    .withMessage('GitHub must be a valid http(s) URL'),
];

const projectCreateRules = [
  body('name').trim().isLength({ min: 3 }).withMessage('Project name must be at least 3 characters'),
  body('description').optional().isString().withMessage('Description must be text'),
  body('members').optional().isArray().withMessage('Members must be an array of user ids'),
  body('members.*').isMongoId().withMessage('Each member must be a valid user id'),
];

const projectUpdateRules = [
  body('name').optional().trim().isLength({ min: 3 }).withMessage('Project name must be at least 3 characters'),
  body('description').optional().isString().withMessage('Description must be text'),
];

const tagsRule = [
  body('tags').optional().isArray().withMessage('Tags must be an array of tag ids'),
  body('tags.*').isMongoId().withMessage('Each tag must be a valid tag id'),
];

const bugCreateRules = [
  body('title').trim().isLength({ min: 5 }).withMessage('Title must be at least 5 characters'),
  body('description').optional().isString().withMessage('Description must be text'),
  body('priority')
    .optional()
    .isIn(PRIORITIES)
    .withMessage(`Priority must be one of: ${PRIORITIES.join(', ')}`),
  ...tagsRule,
];

const bugUpdateRules = [
  body('title').optional().trim().isLength({ min: 5 }).withMessage('Title must be at least 5 characters'),
  body('description').optional().isString().withMessage('Description must be text'),
  body('priority')
    .optional()
    .isIn(PRIORITIES)
    .withMessage(`Priority must be one of: ${PRIORITIES.join(', ')}`),
  body('status')
    .optional()
    .isIn(STATUSES)
    .withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  body('assignedTo')
    .optional({ values: 'null' })
    .isMongoId()
    .withMessage('assignedTo must be a valid user id or null'),
  ...tagsRule,
];

const bugListRules = [
  query('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  query('priority')
    .optional()
    .isIn(PRIORITIES)
    .withMessage(`Priority must be one of: ${PRIORITIES.join(', ')}`),
  query('assignee')
    .optional()
    .custom((value) => ['me', 'unassigned'].includes(value) || /^[a-f\d]{24}$/i.test(value))
    .withMessage("Assignee must be a user id, 'me' or 'unassigned'"),
  query('tag').optional().isMongoId().withMessage('Tag must be a valid tag id'),
  query('search').optional().isString().isLength({ max: 100 }).withMessage('Search is limited to 100 characters'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100').toInt(),
];

const memberRules = [body('userId').isMongoId().withMessage('userId must be a valid user id')];

const tagRules = [
  body('name').trim().isLength({ min: 1, max: 30 }).withMessage('Tag name must be 1-30 characters'),
  body('color')
    .optional()
    .matches(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
    .withMessage('Color must be a hex code such as #ef4444'),
];

const commentRules = [body('content').trim().notEmpty().withMessage('Comment content cannot be empty')];

module.exports = {
  mongoIdParam,
  registerRules,
  loginRules,
  profileRules,
  projectCreateRules,
  projectUpdateRules,
  bugCreateRules,
  bugUpdateRules,
  bugListRules,
  memberRules,
  tagRules,
  commentRules,
};
