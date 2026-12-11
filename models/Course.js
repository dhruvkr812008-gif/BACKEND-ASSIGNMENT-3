const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
      minlength: [2, 'Course title must be at least 2 characters'],
      maxlength: [120, 'Course title cannot exceed 120 characters'],
    },
    code: {
      type: String,
      required: [true, 'Course code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'Course code must be at least 2 characters'],
      maxlength: [20, 'Course code cannot exceed 20 characters'],
    },
    credits: {
      type: Number,
      required: [true, 'Course credits are required'],
      min: [1, 'Credits must be at least 1'],
      max: [10, 'Credits cannot exceed 10'],
      validate: {
        validator: Number.isInteger,
        message: 'Credits must be an integer',
      },
    },
    semester: {
      type: Number,
      required: [true, 'Semester is required'],
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
      validate: {
        validator: Number.isInteger,
        message: 'Semester must be an integer',
      },
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department reference is required'],
      index: true,
    },
    instructor: {
      type: String,
      trim: true,
      maxlength: [100, 'Instructor name cannot exceed 100 characters'],
      default: 'TBA',
    },
    maxCapacity: {
      type: Number,
      default: 60,
      min: [1, 'Max capacity must be at least 1'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

courseSchema.index({ department: 1, semester: 1 });
courseSchema.index({ title: 'text', code: 'text', instructor: 'text' });

module.exports = mongoose.model('Course', courseSchema);
