const mongoose = require('mongoose');
const ApiError = require('./ApiError');

/**
 * Escapes special regular-expression characters in user search strings.
 */
const escapeRegex = (value) => String(value).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Builds a case-insensitive regex for safe substring matching.
 */
const buildSearchRegex = (value) => new RegExp(escapeRegex(value), 'i');

/**
 * Validates a MongoDB ObjectId string or throws a 400 ApiError.
 */
const assertValidObjectId = (id, label = 'Resource') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label} ID format`);
  }
};

/**
 * Parses pagination query parameters with sensible defaults and upper bounds.
 */
const parsePagination = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

/**
 * Resolves a reference filter value that may be an ObjectId or a human-readable code/name/slug.
 */
const resolveReferenceId = async (Model, value, searchFields = ['code', 'name']) => {
  if (!value || !String(value).trim()) return null;
  const trimmed = String(value).trim();

  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    return new mongoose.Types.ObjectId(trimmed);
  }

  const regex = new RegExp(`^${escapeRegex(trimmed)}$`, 'i');
  const doc = await Model.findOne({
    $or: searchFields.map((field) => ({ [field]: regex })),
  }).select('_id');

  return doc ? doc._id : false;
};

module.exports = {
  escapeRegex,
  buildSearchRegex,
  assertValidObjectId,
  parsePagination,
  resolveReferenceId,
};
