const mongoose = require('mongoose');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
      minlength: [2, 'Student name must be at least 2 characters'],
      maxlength: [100, 'Student name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Student email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, 'Please provide a valid email address'],
    },
    rollNumber: {
      type: String,
      required: [true, 'Roll number is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: [2, 'Roll number must be at least 2 characters'],
      maxlength: [30, 'Roll number cannot exceed 30 characters'],
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department reference is required'],
      index: true,
    },
    courses: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
      },
    ],
    semester: {
      type: Number,
      required: [true, 'Semester is required'],
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
      validate: {
        validator: Number.isInteger,
        message: 'Semester must be an integer',
      },
      index: true,
    },
    enrollmentYear: {
      type: Number,
      default: () => new Date().getFullYear(),
      min: [2000, 'Enrollment year must be 2000 or later'],
      max: [2100, 'Enrollment year is out of range'],
    },
    gpa: {
      type: Number,
      default: 0,
      min: [0, 'GPA cannot be negative'],
      max: [10, 'GPA cannot exceed 10'],
    },
    phone: {
      type: String,
      trim: true,
      validate: {
        validator: (val) => !val || PHONE_REGEX.test(val),
        message: 'Please provide a valid phone number',
      },
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'inactive', 'graduated'],
        message: 'Status must be active, inactive, or graduated',
      },
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

studentSchema.index({ department: 1, semester: 1, status: 1 });
studentSchema.index({ name: 'text', email: 'text', rollNumber: 'text' });

module.exports = mongoose.model('Student', studentSchema);
