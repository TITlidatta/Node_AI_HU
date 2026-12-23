/**
 * @layer util
 * @module validation
 * @spec 5.4 Central helper for validation error messages · Form Validation criteria (same rules as the server)
 *
 * A schema maps field → array of rules. A rule is (value, allValues) => message | undefined.
 * createValidator(schema) returns validate(values) → { field: firstMessage }.
 */
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const messages = {
  required: (label) => `${label} is required`,
  email: () => 'Enter a valid email address',
  minLength: (label, n) => `${label} must be at least ${n} characters`,
  maxLength: (label, n) => `${label} must be at most ${n} characters`,
  password: () => 'Use 8-64 characters with upper and lower case letters, a number and a symbol',
  matches: (label) => `${label} does not match`,
  number: (label) => `${label} must be a number`,
  integer: (label) => `${label} must be a whole number`,
  min: (label, n) => `${label} must be at least ${n}`,
  max: (label, n) => `${label} must be at most ${n}`,
  positive: (label) => `${label} must be greater than 0`,
  dateOrder: () => 'End date must be on or after the start date',
  notPast: (label) => `${label} cannot be in the past`,
  notFuture: (label) => `${label} cannot be in the future`,
};

const isEmpty = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const today = () => new Date().toISOString().slice(0, 10);

export const rules = {
  required: (label) => (v) => (isEmpty(v) ? messages.required(label) : undefined),
  email: () => (v) => (!isEmpty(v) && !EMAIL_PATTERN.test(String(v).trim()) ? messages.email() : undefined),
  minLength: (label, n) => (v) => (!isEmpty(v) && String(v).trim().length < n ? messages.minLength(label, n) : undefined),
  maxLength: (label, n) => (v) => (!isEmpty(v) && String(v).trim().length > n ? messages.maxLength(label, n) : undefined),
  password: () => (v) => (!isEmpty(v) && !PASSWORD_PATTERN.test(v) ? messages.password() : undefined),
  matches: (field, label) => (v, all) => (!isEmpty(v) && v !== all[field] ? messages.matches(label) : undefined),
  number: (label) => (v) => (!isEmpty(v) && Number.isNaN(Number(v)) ? messages.number(label) : undefined),
  integer: (label) => (v) => (!isEmpty(v) && !Number.isInteger(Number(v)) ? messages.integer(label) : undefined),
  min: (label, n) => (v) => (!isEmpty(v) && Number(v) < n ? messages.min(label, n) : undefined),
  max: (label, n) => (v) => (!isEmpty(v) && Number(v) > n ? messages.max(label, n) : undefined),
  positive: (label) => (v) => (!isEmpty(v) && !(Number(v) > 0) ? messages.positive(label) : undefined),
  onOrAfter: (field) => (v, all) => (!isEmpty(v) && !isEmpty(all[field]) && v < all[field] ? messages.dateOrder() : undefined),
  notPast: (label) => (v) => (!isEmpty(v) && v < today() ? messages.notPast(label) : undefined),
  notFuture: (label) => (v) => (!isEmpty(v) && v > today() ? messages.notFuture(label) : undefined),
};

/** @param {Record<string, Array<(v:any, all:any)=>string|undefined>>} schema */
export function createValidator(schema) {
  return (values) => {
    const errors = {};
    Object.entries(schema).forEach(([field, fieldRules]) => {
      for (const rule of fieldRules) {
        const message = rule(values[field], values);
        if (message) {
          errors[field] = message;
          break;
        }
      }
    });
    return errors;
  };
}
