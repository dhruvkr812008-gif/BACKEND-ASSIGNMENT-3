const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Department name must be at least 2 characters'],
      maxlength: [100, 'Department name cannot exceed 100 characters'],
    },
    code: {
      type: String,
      required: [true, 'Department code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'Department code must be at least 2 characters'],
      maxlength: [12, 'Department code cannot exceed 12 characters'],
    },
    headOfDepartment: {
      type: String,
      trim: true,
      maxlength: [100, 'Head of department name cannot exceed 100 characters'],
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    establishedYear: {
      type: Number,
      min: [1900, 'Established year must be 1900 or later'],
      max: [2100, 'Established year is out of range'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

departmentSchema.virtual('courses', {
  ref: 'Course',
  localField: '_id',
  foreignField: 'department',
});

departmentSchema.virtual('students', {
  ref: 'Student',
  localField: '_id',
  foreignField: 'department',
});

module.exports = mongoose.model('Department', departmentSchema);
