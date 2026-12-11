const express = require('express');
const {
  createStudent,
  getStudents,
  getStudentById,
  getStudentCourses,
  updateStudent,
  enrollInCourse,
  dropCourse,
  deleteStudent,
} = require('../controllers/studentController');

const router = express.Router();

router.route('/').post(createStudent).get(getStudents);
router.route('/:id').get(getStudentById).put(updateStudent).patch(updateStudent).delete(deleteStudent);
router.get('/:id/courses', getStudentCourses);
router.post('/:id/enroll', enrollInCourse);
router.delete('/:id/enroll/:courseId', dropCourse);

module.exports = router;
