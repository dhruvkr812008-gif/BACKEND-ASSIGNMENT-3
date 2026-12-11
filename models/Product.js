const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [2, 'Product name must be at least 2 characters'],
      maxlength: [140, 'Product name cannot exceed 140 characters'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'SKU must be at least 2 characters'],
      maxlength: [40, 'SKU cannot exceed 40 characters'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category reference is required'],
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0.01, 'Price must be greater than 0'],
      index: true,
    },
    stock: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: [0, 'Stock cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Stock must be a whole integer',
      },
      index: true,
    },
    reorderLevel: {
      type: Number,
      default: 5,
      min: [0, 'Reorder level cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Reorder level must be a whole integer',
      },
    },
    unit: {
      type: String,
      trim: true,
      default: 'pcs',
      maxlength: [20, 'Unit cannot exceed 20 characters'],
    },
    supplier: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Supplier name cannot exceed 100 characters'],
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'out_of_stock', 'discontinued'],
        message: 'Status must be active, out_of_stock, or discontinued',
      },
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

productSchema.virtual('isLowStock').get(function () {
  return this.stock <= this.reorderLevel;
});

productSchema.virtual('inventoryValue').get(function () {
  return Number((this.price * this.stock).toFixed(2));
});

productSchema.pre('save', function (next) {
  if (this.status !== 'discontinued') {
    this.status = this.stock === 0 ? 'out_of_stock' : 'active';
  }
  next();
});

productSchema.index({ name: 'text', sku: 'text', description: 'text', supplier: 'text' });

module.exports = mongoose.model('Product', productSchema);
