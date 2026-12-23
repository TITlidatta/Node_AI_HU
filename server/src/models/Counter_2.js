/**
 * @layer model
 * @module Counter
 * @spec 2.2 Short, human-friendly request numbers (#2041) shown in every list and URL
 * One document per sequence; `next` is a single atomic $inc, so concurrent raises never collide.
 */
const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });

const Counter = mongoose.model('Counter', counterSchema);

/** Request numbers start after this offset so they read like #2001, #2002 … */
const OFFSETS = { request: 2000 };

async function next(name) {
  const doc = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  return (OFFSETS[name] || 0) + doc.seq;
}

module.exports = { Counter, next };
