const Course = require('../models/Course');
const Department = require('../models/Department');
const Student = require('../models/Student');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const {
  assertValidObjectId,
  buildSearchRegex,
  parsePagination,
  resolveReferenceId,
} = require('../utils/queryHelpers');

const resolveDepartmentOrThrow = async (departmentInput) => {
  const deptId = await resolveReferenceId(Department, departmentInput, ['code', 'name']);
  if (deptId === null) {
    throw new ApiError(400, 'Department reference is required');
  }
  if (deptId === false) {
    throw new ApiError(404, `Department '${departmentInput}' not found`);
  }
  const exists = await Department.exists({ _id: deptId });
  if (!exists) {
    throw new ApiError(404, 'Referenced department not found');
  }
  return deptId;
};

exports.createCourse = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  payload.department = await resolveDepartmentOrThrow(payload.department);

  const course = await Course.create(payload);
  await course.populate('department', 'name code');

  res.status(201).json({
    success: true,
    message: 'Course created successfully',
    data: course,
  });
});

exports.getCourses = asyncHandler(async (req, res) => {
  const { department, semester, search } = req.query;
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};

  if (department && String(department).trim()) {
    const deptId = await resolveReferenceId(Department, department, ['code', 'name']);
    if (deptId === false) {
      return res.json({
        success: true,
        count: 0,
        pagination: { page, limit, total: 0, pages: 1 },
        data: [],
      });
    }
    filter.department = deptId;
  }

  if (semester !== undefined && semester !== '') {
    const parsedSemester = Number(semester);
    if (!Number.isInteger(parsedSemester) || parsedSemester < 1 || parsedSemester > 8) {
      throw new ApiError(400, 'Semester filter must be an integer between 1 and 8');
    }
    filter.semester = parsedSemester;
  }

  if (search && String(search).trim()) {
    const regex = buildSearchRegex(search);
    filter.$or = [{ title: regex }, { code: regex }, { instructor: regex }];
  }

  const [courses, total] = await Promise.all([
    Course.find(filter)
      .populate('department', 'name code')
      .sort({ semester: 1, code: 1 })
      .skip(skip)
      .limit(limit),
    Course.countDocuments(filter),
  ]);

  res.json({
    success: true,
    count: courses.length,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    data: courses,
  });
});

exports.getCourseById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Course');

  const [course, enrolledStudents] = await Promise.all([
    Course.findById(req.params.id).populate('department', 'name code headOfDepartment'),
    Student.find({ courses: req.params.id })
      .select('name email rollNumber semester status')
      .sort({ rollNumber: 1 }),
  ]);

  if (!course) {
    throw new ApiError(404, 'Course not found');
  }

  res.json({
    success: true,
    data: {
      ...course.toObject(),
      enrolledStudents,
    },
  });
});

exports.updateCourse = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Course');
  const payload = { ...req.body };

  if (payload.department !== undefined) {
    payload.department = await resolveDepartmentOrThrow(payload.department);
  }

  const course = await Course.findByIdAndUpdate(req.params.id, payload, {
    new: true,
    runValidators: true,
  }).populate('department', 'name code');

  if (!course) {
    throw new ApiError(404, 'Course not found');
  }

  res.json({
    success: true,
    message: 'Course updated successfully',
    data: course,
  });
});

exports.deleteCourse = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Course');

  const course = await Course.findByIdAndDelete(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Course not found');
  }

  await Student.updateMany({ courses: req.params.id }, { $pull: { courses: req.params.id } });

  res.json({
    success: true,
    message: 'Course deleted successfully',
  });
});
