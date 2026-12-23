/**
 * @layer util
 * @module pagination
 * @spec 1.2 / API Consistency Rules: every list accepts page, size, sort and returns one paginated shape
 *
 * Response shape: { items, page, size, totalItems, totalPages, sort }
 * Query: page (1-based), size (1..100), sort "field,asc|desc"
 */
const AppError = require('./AppError_1');

const MAX_SIZE = 100;

/**
 * @param {object} query req.query
 * @param {{ allowedSort: string[], defaultSort?: string }} opts
 */
function parsePagination(query, { allowedSort, defaultSort = 'createdAt,desc' }) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const size = Math.min(MAX_SIZE, Math.max(1, parseInt(query.size, 10) || 10));
  const sortParam = query.sort || defaultSort;
  const [field, dirRaw = 'asc'] = String(sortParam).split(',');
  if (!allowedSort.includes(field)) {
    throw AppError.badRequest(`Cannot sort by '${field}'`, {
      sort: `Allowed: ${allowedSort.join(', ')}`,
    });
  }
  const dir = dirRaw.toLowerCase() === 'desc' ? -1 : 1;
  return {
    page,
    size,
    skip: (page - 1) * size,
    sort: { [field]: dir, _id: dir },
    sortLabel: `${field},${dir === -1 ? 'desc' : 'asc'}`,
  };
}

/**
 * Runs a paginated find on a model and returns the standard page shape.
 * @param {import('mongoose').Model} Model
 * @param {object} filter
 * @param {ReturnType<typeof parsePagination>} p
 * @param {{ populate?: any, map?: (doc:any)=>any, select?: string }} [opts]
 */
async function paginate(Model, filter, p, opts = {}) {
  let q = Model.find(filter).sort(p.sort).skip(p.skip).limit(p.size);
  if (opts.select) q = q.select(opts.select);
  if (opts.populate) q = q.populate(opts.populate);
  const [docs, totalItems] = await Promise.all([q.exec(), Model.countDocuments(filter)]);
  return toPage(opts.map ? docs.map(opts.map) : docs, totalItems, p);
}

function toPage(items, totalItems, p) {
  return {
    items,
    page: p.page,
    size: p.size,
    totalItems,
    totalPages: Math.max(1, Math.ceil(totalItems / p.size)),
    sort: p.sortLabel,
  };
}

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { parsePagination, paginate, toPage, escapeRegex, MAX_SIZE };
