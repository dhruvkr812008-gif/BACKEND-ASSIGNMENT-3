const Student = require('../models/Student');
const Department = require('../models/Department');
const Course = require('../models/Course');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const {
  assertValidObjectId,
  buildSearchRegex,
  parsePagination,
  resolveReferenceId,
} = require('../utils/queryHelpers');

const POPULATE_FIELDS = [
  { path: 'department', select: 'name code' },
  { path: 'courses', select: 'title code credits semester instructor' },
];

const resolveDepartmentId = async (departmentInput) => {
  const deptId = await resolveReferenceId(Department, departmentInput, ['code', 'name']);
  if (deptId === null) {
    throw new ApiError(400, 'Department reference is required');
  }
  if (deptId === false || !(await Department.exists({ _id: deptId }))) {
    throw new ApiError(404, `Department '${departmentInput}' not found`);
  }
  return deptId;
};

const resolveCourseIds = async (coursesInput) => {
  if (!Array.isArray(coursesInput)) {
    throw new ApiError(400, 'Courses must be an array of course IDs or codes');
  }

  const resolvedIds = [];
  const seen = new Set();

  for (const entry of coursesInput) {
    const courseId = await resolveReferenceId(Course, entry, ['code', 'title']);
    if (!courseId || !(await Course.exists({ _id: courseId }))) {
      throw new ApiError(404, `Course '${entry}' not found`);
    }
    const key = courseId.toString();
    if (!seen.has(key)) {
      seen.add(key);
      resolvedIds.push(courseId);
    }
  }

  return resolvedIds;
};

exports.createStudent = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  payload.department = await resolveDepartmentId(payload.department);

  if (payload.courses !== undefined) {
    payload.courses = await resolveCourseIds(payload.courses);
  }

  const student = await Student.create(payload);
  await student.populate(POPULATE_FIELDS);

  res.status(201).json({
    success: true,
    message: 'Student created successfully',
    data: student,
  });
});

exports.getStudents = asyncHandler(async (req, res) => {
  const { department, course, semester, status, search, sort = 'newest' } = req.query;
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

  if (course && String(course).trim()) {
    const courseId = await resolveReferenceId(Course, course, ['code', 'title']);
    if (courseId === false) {
      return res.json({
        success: true,
        count: 0,
        pagination: { page, limit, total: 0, pages: 1 },
        data: [],
      });
    }
    filter.courses = courseId;
  }

  if (semester !== undefined && semester !== '') {
    const parsedSemester = Number(semester);
    if (!Number.isInteger(parsedSemester) || parsedSemester < 1 || parsedSemester > 8) {
      throw new ApiError(400, 'Semester filter must be an integer between 1 and 8');
    }
    filter.semester = parsedSemester;
  }

  if (status && String(status).trim()) {
    filter.status = String(status).trim().toLowerCase();
  }

  if (search && String(search).trim()) {
    const regex = buildSearchRegex(search);
    filter.$or = [{ name: regex }, { email: regex }, { rollNumber: regex }];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    name: { name: 1 },
    gpa_desc: { gpa: -1 },
    semester: { semester: 1, rollNumber: 1 },
  };
  const sortOrder = sortMap[sort] || sortMap.newest;

  const [students, total] = await Promise.all([
    Student.find(filter)
      .populate(POPULATE_FIELDS)
      .sort(sortOrder)
      .skip(skip)
      .limit(limit),
    Student.countDocuments(filter),
  ]);

  res.json({
    success: true,
    count: students.length,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    data: students,
  });
});

exports.getStudentById = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Student');

  const student = await Student.findById(req.params.id).populate(POPULATE_FIELDS);
  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  res.json({
    success: true,
    data: student,
  });
});

exports.getStudentCourses = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Student');

  const student = await Student.findById(req.params.id)
    .select('name rollNumber department courses')
    .populate('department', 'name code')
    .populate({
      path: 'courses',
      populate: { path: 'department', select: 'name code' },
    });

  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  res.json({
    success: true,
    student: {
      _id: student._id,
      name: student.name,
      rollNumber: student.rollNumber,
      department: student.department,
    },
    count: student.courses.length,
    data: student.courses,
  });
});

exports.updateStudent = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Student');
  const payload = { ...req.body };

  if (payload.department !== undefined) {
    payload.department = await resolveDepartmentId(payload.department);
  }
  if (payload.courses !== undefined) {
    payload.courses = await resolveCourseIds(payload.courses);
  }

  const student = await Student.findByIdAndUpdate(req.params.id, payload, {
    new: true,
    runValidators: true,
  }).populate(POPULATE_FIELDS);

  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  res.json({
    success: true,
    message: 'Student updated successfully',
    data: student,
  });
});

exports.enrollInCourse = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Student');
  const courseInput = req.body.courseId || req.body.course;

  if (!courseInput) {
    throw new ApiError(400, 'courseId or course code is required');
  }

  const courseId = await resolveReferenceId(Course, courseInput, ['code', 'title']);
  if (!courseId || !(await Course.exists({ _id: courseId }))) {
    throw new ApiError(404, `Course '${courseInput}' not found`);
  }

  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { courses: courseId } },
    { new: true, runValidators: true }
  ).populate(POPULATE_FIELDS);

  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  res.json({
    success: true,
    message: 'Student enrolled in course successfully',
    data: student,
  });
});

exports.dropCourse = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Student');
  assertValidObjectId(req.params.courseId, 'Course');

  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { $pull: { courses: req.params.courseId } },
    { new: true }
  ).populate(POPULATE_FIELDS);

  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  res.json({
    success: true,
    message: 'Course removed from student enrollment',
    data: student,
  });
});

exports.deleteStudent = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'Student');

  const student = await Student.findByIdAndDelete(req.params.id);
  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  res.json({
    success: true,
    message: 'Student deleted successfully',
  });
});
