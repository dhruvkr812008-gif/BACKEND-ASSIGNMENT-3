const Department = require('../models/Department');
const Course = require('../models/Course');
const Student = require('../models/Student');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { assertValidObjectId, buildSearchRegex, parsePagination } = require('../utils/queryHelpers');

exports.createDepartment = asyncHandler(async (req, res) => {
  const department = await Department.create(req.body);
  res.status(201).json({
    success: true,
    message: 'Department created successfully',
    data: department,
  });
});

exports.getDepartments = asyncHandler(async (req, res) => {
  const { search, isActive } = req.query;
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};

  if (search && String(search).trim()) {
    const regex = buildSearchRegex(search);
    filter.$or = [{ name: regex }, { code: regex }, { headOfDepartment: regex }];
  }

  if (isActive !== undefined) {
    filter.isActive = isActive === 'true';
  }

  const [departments, total] = await Promise.all([
    Department.find(filter).sort({ code: 1 }).skip(skip).limit(limit),
    Department.countDocuments(filter),
  ]);

  res.json({
    success: true,
    count: departments.length,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    data: departments,
  });
});

exports.getDepartmentById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Department');

  const department = await Department.findById(req.params.id)
    .populate('courses', 'title code credits semester instructor')
    .populate('students', 'name email rollNumber semester status');

  if (!department) {
    throw new ApiError(404, 'Department not found');
  }

  res.json({
    success: true,
    data: department,
  });
});

exports.updateDepartment = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Department');

  const department = await Department.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!department) {
    throw new ApiError(404, 'Department not found');
  }

  res.json({
    success: true,
    message: 'Department updated successfully',
    data: department,
  });
});

exports.deleteDepartment = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Department');

  const [courseCount, studentCount] = await Promise.all([
    Course.countDocuments({ department: req.params.id }),
    Student.countDocuments({ department: req.params.id }),
  ]);

  if (courseCount > 0 || studentCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete department: referenced by ${courseCount} course(s) and ${studentCount} student(s)`
    );
  }

  const department = await Department.findByIdAndDelete(req.params.id);
  if (!department) {
    throw new ApiError(404, 'Department not found');
  }

  res.json({
    success: true,
    message: 'Department deleted successfully',
  });
});
