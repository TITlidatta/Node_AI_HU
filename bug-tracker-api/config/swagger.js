const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');

const id = { type: 'string', example: '665f1c2e8a1b2c3d4e5f6a7b' };
const userRef = {
  type: 'object',
  properties: {
    _id: id,
    name: { type: 'string', example: 'Sarah K.' },
    email: { type: 'string', example: 'sarah@example.com' },
    role: { type: 'string', example: 'developer' },
  },
};
const ok = (dataProps) => ({
  type: 'object',
  properties: {
    success: { type: 'boolean', example: true },
    data: { type: 'object', properties: dataProps },
  },
});

const definition = {
  openapi: '3.0.3',
  info: {
    title: 'Bug Tracker API',
    version: '1.0.0',
    description:
      'REST API for the Bug Tracker app. Every success response is `{ success: true, data }` and every error is `{ success: false, message }` (validation errors also carry `errors[]`).\n\nAuthenticate with **POST /api/auth/login**, then click **Authorize** and paste the token.',
  },
  servers: [{ url: `http://localhost:${process.env.PORT || 5000}`, description: 'Local' }],
  security: [{ bearerAuth: [] }],
  tags: [
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Profile' },
    { name: 'Projects' },
    { name: 'Members', description: 'Bonus' },
    { name: 'Bugs' },
    { name: 'Tags', description: 'Bonus' },
    { name: 'Comments', description: 'Bonus' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    parameters: {
      ProjectId: { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'Project id' },
      BugId: { name: 'bugId', in: 'path', required: true, schema: { type: 'string' }, description: 'Bug id' },
    },
    schemas: {
      User: {
        ...userRef,
        properties: { ...userRef.properties, createdAt: { type: 'string', format: 'date-time' } },
      },
      UserRef: userRef,
      Profile: {
        type: 'object',
        properties: {
          _id: id,
          user: { $ref: '#/components/schemas/UserRef' },
          bio: { type: 'string', example: 'Full-stack developer from Mumbai' },
          avatar: { type: 'string', example: 'https://i.pravatar.cc/150' },
          github: { type: 'string', example: 'https://github.com/octocat' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ProjectStats: {
        type: 'object',
        properties: {
          total: { type: 'integer', example: 24 },
          open: { type: 'integer', example: 12 },
          'in-progress': { type: 'integer', example: 6 },
          resolved: { type: 'integer', example: 4 },
          closed: { type: 'integer', example: 2 },
        },
      },
      Project: {
        type: 'object',
        properties: {
          _id: id,
          name: { type: 'string', example: 'E-Commerce App' },
          description: { type: 'string', example: 'Online store frontend rebuild' },
          createdBy: { $ref: '#/components/schemas/UserRef' },
          members: { type: 'array', items: { $ref: '#/components/schemas/UserRef' } },
          stats: { $ref: '#/components/schemas/ProjectStats' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Tag: {
        type: 'object',
        properties: { _id: id, name: { type: 'string', example: 'UI' }, color: { type: 'string', example: '#ef4444' } },
      },
      Bug: {
        type: 'object',
        properties: {
          _id: id,
          title: { type: 'string', example: 'Cart total miscalculation on checkout' },
          description: { type: 'string', example: 'Discount is not recalculated when quantity changes.' },
          status: { type: 'string', enum: ['open', 'in-progress', 'resolved', 'closed'] },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          project: { type: 'string', example: '665f1c2e8a1b2c3d4e5f6a70' },
          reportedBy: { $ref: '#/components/schemas/UserRef' },
          assignedTo: { allOf: [{ $ref: '#/components/schemas/UserRef' }], nullable: true },
          tags: { type: 'array', items: { $ref: '#/components/schemas/Tag' } },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Comment: {
        type: 'object',
        properties: {
          _id: id,
          content: { type: 'string', example: 'I can reproduce this.' },
          bug: id,
          author: { $ref: '#/components/schemas/UserRef' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          total: { type: 'integer', example: 12 },
          totalPages: { type: 'integer', example: 2 },
        },
      },

      RegisterInput: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', minLength: 2, example: 'John Doe' },
          email: { type: 'string', format: 'email', example: 'john@example.com' },
          password: { type: 'string', minLength: 8, example: 'password123' },
          role: { type: 'string', enum: ['admin', 'developer', 'reporter'], default: 'reporter' },
        },
      },
      LoginInput: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'admin@example.com' },
          password: { type: 'string', example: 'password123' },
        },
      },
      ProfileInput: {
        type: 'object',
        properties: {
          bio: { type: 'string', maxLength: 300, example: 'Full-stack developer from Mumbai' },
          avatar: { type: 'string', format: 'uri', example: 'https://i.pravatar.cc/150' },
          github: { type: 'string', format: 'uri', example: 'https://github.com/octocat' },
        },
      },
      ProjectInput: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 3, example: 'Mobile API' },
          description: { type: 'string', example: 'REST backend for mobile app' },
          members: { type: 'array', items: { type: 'string' }, description: 'User ids (creator is added automatically)' },
        },
      },
      ProjectUpdateInput: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 3 },
          description: { type: 'string' },
        },
      },
      BugInput: {
        type: 'object',
        required: ['title'],
        properties: {
          title: { type: 'string', minLength: 5, example: 'Product images not loading on mobile' },
          description: { type: 'string', example: 'Steps to reproduce…' },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Tag ids' },
        },
      },
      BugUpdateInput: {
        type: 'object',
        description:
          'Reporter: title, description, priority (own bugs). Developer: status. Admin: all fields. Any other field returns 403.',
        properties: {
          title: { type: 'string', minLength: 5 },
          description: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          status: { type: 'string', enum: ['open', 'in-progress', 'resolved', 'closed'] },
          assignedTo: { type: 'string', nullable: true, description: 'Developer user id, or null to unassign' },
          tags: { type: 'array', items: { type: 'string' } },
        },
      },
      MemberInput: {
        type: 'object',
        required: ['userId'],
        properties: { userId: id },
      },
      TagInput: {
        type: 'object',
        required: ['name'],
        properties: { name: { type: 'string', example: 'Auth' }, color: { type: 'string', example: '#3b82f6' } },
      },
      CommentInput: {
        type: 'object',
        required: ['content'],
        properties: { content: { type: 'string', example: 'Thanks, I will add a watcher on quantity.' } },
      },

      AuthResponse: ok({ token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs…' }, user: { $ref: '#/components/schemas/User' } }),
      UsersResponse: ok({ users: { type: 'array', items: { $ref: '#/components/schemas/User' } } }),
      ProfileResponse: ok({ profile: { $ref: '#/components/schemas/Profile' } }),
      ProjectResponse: ok({ project: { $ref: '#/components/schemas/Project' } }),
      ProjectsResponse: ok({ projects: { type: 'array', items: { $ref: '#/components/schemas/Project' } } }),
      MembersResponse: ok({ members: { type: 'array', items: { $ref: '#/components/schemas/UserRef' } } }),
      BugResponse: ok({ bug: { $ref: '#/components/schemas/Bug' } }),
      BugsResponse: ok({
        bugs: { type: 'array', items: { $ref: '#/components/schemas/Bug' } },
        pagination: { $ref: '#/components/schemas/Pagination' },
      }),
      TagResponse: ok({ tag: { $ref: '#/components/schemas/Tag' } }),
      TagsResponse: ok({ tags: { type: 'array', items: { $ref: '#/components/schemas/Tag' } } }),
      CommentResponse: ok({ comment: { $ref: '#/components/schemas/Comment' } }),
      CommentsResponse: ok({ comments: { type: 'array', items: { $ref: '#/components/schemas/Comment' } } }),

      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Something went wrong' },
        },
      },
      ValidationError: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation failed' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string', example: 'title' },
                location: { type: 'string', example: 'body' },
                message: { type: 'string', example: 'Title must be at least 5 characters' },
              },
            },
          },
        },
      },
    },
    responses: {
      ValidationError: {
        description: 'Validation failed',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ValidationError' } } },
      },
      Unauthorized: {
        description: 'Missing or invalid JWT token',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
            example: { success: false, message: 'Not authorized: missing Bearer token' },
          },
        },
      },
      Forbidden: {
        description: 'Authenticated but not authorised (wrong role or not owner)',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
            example: { success: false, message: "Forbidden: role 'reporter' cannot perform this action" },
          },
        },
      },
      NotFound: {
        description: 'Resource not found',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/Error' },
            example: { success: false, message: 'Bug not found' },
          },
        },
      },
      NoContent: { description: 'Deleted — no response body' },
    },
  },
};

// Glob patterns need forward slashes, even on Windows.
const routesGlob = path.join(__dirname, '..', 'routes', '*.js').replace(/\\/g, '/');
const swaggerSpec = swaggerJsdoc({ definition, apis: [routesGlob] });

module.exports = swaggerSpec;
