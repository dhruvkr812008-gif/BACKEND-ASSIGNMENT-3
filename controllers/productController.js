const Product = require('../models/Product');
const Category = require('../models/Category');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const {
  assertValidObjectId,
  buildSearchRegex,
  parsePagination,
  resolveReferenceId,
} = require('../utils/queryHelpers');

const resolveCategoryId = async (categoryInput) => {
  const categoryId = await resolveReferenceId(Category, categoryInput, ['slug', 'name']);
  if (categoryId === null) {
    throw new ApiError(400, 'Category reference is required');
  }
  if (categoryId === false || !(await Category.exists({ _id: categoryId }))) {
    throw new ApiError(404, `Category '${categoryInput}' not found`);
  }
  return categoryId;
};

exports.createProduct = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  payload.category = await resolveCategoryId(payload.category);

  const product = await Product.create(payload);
  await product.populate('category', 'name slug');

  res.status(201).json({
    success: true,
    message: 'Product created successfully',
    data: product,
  });
});

exports.getProducts = asyncHandler(async (req, res) => {
  const {
    category,
    search,
    minPrice,
    maxPrice,
    inStock,
    lowStock,
    status,
    supplier,
    sort = 'newest',
  } = req.query;
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};

  if (category && String(category).trim()) {
    const categoryId = await resolveReferenceId(Category, category, ['slug', 'name']);
    if (categoryId === false) {
      return res.json({
        success: true,
        count: 0,
        pagination: { page, limit, total: 0, pages: 1 },
        data: [],
      });
    }
    filter.category = categoryId;
  }

  if (minPrice !== undefined && minPrice !== '') {
    const min = Number(minPrice);
    if (Number.isNaN(min) || min < 0) {
      throw new ApiError(400, 'minPrice must be a non-negative number');
    }
    filter.price = { ...(filter.price || {}), $gte: min };
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    const max = Number(maxPrice);
    if (Number.isNaN(max) || max < 0) {
      throw new ApiError(400, 'maxPrice must be a non-negative number');
    }
    filter.price = { ...(filter.price || {}), $lte: max };
  }

  if (inStock === 'true') {
    filter.stock = { $gt: 0 };
  }

  if (lowStock === 'true') {
    filter.$expr = { $lte: ['$stock', '$reorderLevel'] };
  }

  if (status && String(status).trim()) {
    filter.status = String(status).trim().toLowerCase();
  }

  if (supplier && String(supplier).trim()) {
    filter.supplier = buildSearchRegex(supplier);
  }

  if (search && String(search).trim()) {
    const regex = buildSearchRegex(search);
    filter.$or = [
      { name: regex },
      { sku: regex },
      { description: regex },
      { supplier: regex },
    ];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    stock_asc: { stock: 1 },
    stock_desc: { stock: -1 },
    name: { name: 1 },
  };
  const sortOrder = sortMap[sort] || sortMap.newest;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort(sortOrder)
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    count: products.length,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    data: products,
  });
});

exports.getProductById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Product');

  const product = await Product.findById(req.params.id).populate('category', 'name slug');
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  res.json({
    success: true,
    data: product,
  });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Product');

  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  const payload = { ...req.body };
  if (payload.category !== undefined) {
    payload.category = await resolveCategoryId(payload.category);
  }

  Object.assign(product, payload);
  await product.save();
  await product.populate('category', 'name slug');

  res.json({
    success: true,
    message: 'Product updated successfully',
    data: product,
  });
});

exports.updateProductStock = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Product');

  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  const { operation = 'set', quantity, stock } = req.body;
  const rawQty = quantity !== undefined ? quantity : stock;

  if (
    rawQty === undefined ||
    rawQty === null ||
    rawQty === '' ||
    typeof rawQty === 'boolean' ||
    !Number.isInteger(Number(rawQty)) ||
    Number(rawQty) < 0
  ) {
    throw new ApiError(400, 'Stock quantity must be a non-negative integer');
  }

  const qty = Number(rawQty);

  if (operation === 'set') {
    product.stock = qty;
  } else if (operation === 'add') {
    product.stock += qty;
  } else if (operation === 'subtract') {
    if (product.stock - qty < 0) {
      throw new ApiError(
        400,
        `Insufficient stock: current stock is ${product.stock}, cannot subtract ${qty}`
      );
    }
    product.stock -= qty;
  } else {
    throw new ApiError(400, "Operation must be 'set', 'add', or 'subtract'");
  }

  await product.save();
  await product.populate('category', 'name slug');

  res.json({
    success: true,
    message: 'Stock level updated successfully',
    data: product,
  });
});

exports.deleteProduct = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Product');

  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  res.json({
    success: true,
    message: 'Product deleted successfully',
  });
});

exports.getInventoryReport = asyncHandler(async (_req, res) => {
  const [report] = await Product.aggregate([
    {
      $lookup: {
        from: 'categories',
        localField: 'category',
        foreignField: '_id',
        as: 'categoryInfo',
      },
    },
    {
      $unwind: {
        path: '$categoryInfo',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $addFields: {
        lineValue: { $multiply: ['$price', '$stock'] },
        isLowStock: { $lte: ['$stock', '$reorderLevel'] },
        categoryName: { $ifNull: ['$categoryInfo.name', 'Uncategorized'] },
        categorySlug: { $ifNull: ['$categoryInfo.slug', 'uncategorized'] },
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalProducts: { $sum: 1 },
              totalUnits: { $sum: '$stock' },
              totalInventoryValue: { $sum: '$lineValue' },
              avgPrice: { $avg: '$price' },
              outOfStockCount: {
                $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] },
              },
              lowStockCount: {
                $sum: { $cond: ['$isLowStock', 1, 0] },
              },
              activeCount: {
                $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
              },
              discontinuedCount: {
                $sum: { $cond: [{ $eq: ['$status', 'discontinued'] }, 1, 0] },
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalProducts: 1,
              totalUnits: 1,
              totalInventoryValue: { $round: ['$totalInventoryValue', 2] },
              avgPrice: { $round: ['$avgPrice', 2] },
              outOfStockCount: 1,
              lowStockCount: 1,
              activeCount: 1,
              discontinuedCount: 1,
            },
          },
        ],
        byCategory: [
          {
            $group: {
              _id: '$category',
              categoryName: { $first: '$categoryName' },
              categorySlug: { $first: '$categorySlug' },
              productCount: { $sum: 1 },
              totalUnits: { $sum: '$stock' },
              totalValue: { $sum: '$lineValue' },
              avgPrice: { $avg: '$price' },
            },
          },
          {
            $project: {
              _id: 1,
              categoryName: 1,
              categorySlug: 1,
              productCount: 1,
              totalUnits: 1,
              totalValue: { $round: ['$totalValue', 2] },
              avgPrice: { $round: ['$avgPrice', 2] },
            },
          },
          { $sort: { totalValue: -1 } },
        ],
        lowStockItems: [
          { $match: { isLowStock: true } },
          {
            $project: {
              _id: 1,
              name: 1,
              sku: 1,
              stock: 1,
              reorderLevel: 1,
              price: 1,
              status: 1,
              categoryName: 1,
            },
          },
          { $sort: { stock: 1, name: 1 } },
        ],
      },
    },
  ]);

  const summary = report.summary[0] || {
    totalProducts: 0,
    totalUnits: 0,
    totalInventoryValue: 0,
    avgPrice: 0,
    outOfStockCount: 0,
    lowStockCount: 0,
    activeCount: 0,
    discontinuedCount: 0,
  };

  res.json({
    success: true,
    generatedAt: new Date().toISOString(),
    summary,
    byCategory: report.byCategory,
    lowStockItems: report.lowStockItems,
  });
});
