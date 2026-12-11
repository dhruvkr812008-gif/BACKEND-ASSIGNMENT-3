const Category = require('../models/Category');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { assertValidObjectId, buildSearchRegex, parsePagination } = require('../utils/queryHelpers');

exports.createCategory = asyncHandler(async (req, res) => {
  const category = await Category.create(req.body);
  res.status(201).json({
    success: true,
    message: 'Category created successfully',
    data: category,
  });
});

exports.getCategories = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};

  if (search && String(search).trim()) {
    const regex = buildSearchRegex(search);
    filter.$or = [{ name: regex }, { slug: regex }, { description: regex }];
  }

  const [categories, total] = await Promise.all([
    Category.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Category.countDocuments(filter),
  ]);

  res.json({
    success: true,
    count: categories.length,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    data: categories,
  });
});

exports.getCategoryById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Category');

  const [category, products] = await Promise.all([
    Category.findById(req.params.id),
    Product.find({ category: req.params.id }).select('name sku price stock status').sort({ name: 1 }),
  ]);

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  res.json({
    success: true,
    data: {
      ...category.toObject(),
      products,
    },
  });
});

exports.updateCategory = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Category');

  const category = await Category.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  res.json({
    success: true,
    message: 'Category updated successfully',
    data: category,
  });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Category');

  const productCount = await Product.countDocuments({ category: req.params.id });
  if (productCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete category: referenced by ${productCount} product(s)`
    );
  }

  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  res.json({
    success: true,
    message: 'Category deleted successfully',
  });
});
