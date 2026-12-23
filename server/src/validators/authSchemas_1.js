/**
 * @layer validator
 * @module authSchemas
 * @spec 1.3 Server-side validation matching the client (RegisterForm / LoginForm)
 * Note: role / manager are not in the schema → stripped (server ignores them).
 */
const { Joi } = require('./common_1');

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/;

const register = Joi.object({
  name: Joi.string().trim().min(2).max(60).required().label('Name'),
  email: Joi.string().trim().lowercase().email({ tlds: false }).max(254).required().label('Email'),
  password: Joi.string().pattern(PASSWORD_RULE).required().label('Password').messages({
    'string.pattern.base': 'Password must be 8-64 characters with upper and lower case letters, a number and a symbol',
  }),
});

const login = Joi.object({
  email: Joi.string().trim().lowercase().email({ tlds: false }).required().label('Email'),
  password: Joi.string().required().label('Password'),
});

const emailCheck = Joi.object({
  email: Joi.string().trim().lowercase().email({ tlds: false }).required().label('Email'),
});

module.exports = { register, login, emailCheck, PASSWORD_RULE };
