require('dotenv').config();
const { connectDB, disconnectDB } = require('../config/db');
const Department = require('../models/Department');
const Course = require('../models/Course');
const Student = require('../models/Student');
const Category = require('../models/Category');
const Product = require('../models/Product');

const seedData = async () => {
  await connectDB();

  await Promise.all([
    Student.deleteMany({}),
    Course.deleteMany({}),
    Department.deleteMany({}),
    Product.deleteMany({}),
    Category.deleteMany({}),
  ]);

  const departments = await Department.insertMany([
    {
      name: 'Computer Science and Engineering',
      code: 'CSE',
      headOfDepartment: 'Dr. Ananya Rao',
      description: 'Focuses on algorithms, distributed systems, AI, and software engineering.',
      establishedYear: 2005,
    },
    {
      name: 'Electronics and Communication Engineering',
      code: 'ECE',
      headOfDepartment: 'Dr. Vikram Mehta',
      description: 'Covers VLSI, embedded systems, signal processing, and communication.',
      establishedYear: 2006,
    },
    {
      name: 'Mechanical Engineering',
      code: 'ME',
      headOfDepartment: 'Dr. Suresh Nair',
      description: 'Covers thermodynamics, robotics, CAD/CAM, and manufacturing.',
      establishedYear: 2004,
    },
  ]);

  const [cse, ece, me] = departments;

  const courses = await Course.insertMany([
    {
      title: 'Data Structures and Algorithms',
      code: 'CS201',
      credits: 4,
      semester: 3,
      department: cse._id,
      instructor: 'Prof. Arjun Kapoor',
      maxCapacity: 80,
    },
    {
      title: 'Database Management Systems',
      code: 'CS301',
      credits: 4,
      semester: 5,
      department: cse._id,
      instructor: 'Prof. Meera Iyer',
      maxCapacity: 70,
    },
    {
      title: 'Backend Web Development',
      code: 'CS305',
      credits: 3,
      semester: 5,
      department: cse._id,
      instructor: 'Prof. Rohan Verma',
      maxCapacity: 60,
    },
    {
      title: 'Digital Signal Processing',
      code: 'EC302',
      credits: 4,
      semester: 5,
      department: ece._id,
      instructor: 'Prof. Kavita Joshi',
      maxCapacity: 65,
    },
    {
      title: 'Thermodynamics',
      code: 'ME204',
      credits: 4,
      semester: 4,
      department: me._id,
      instructor: 'Prof. Deepak Kulkarni',
      maxCapacity: 75,
    },
  ]);

  const [cs201, cs301, cs305, ec302, me204] = courses;

  await Student.insertMany([
    {
      name: 'Rahul Sharma',
      email: 'rahul.sharma@university.edu',
      rollNumber: 'CSE2024001',
      department: cse._id,
      courses: [cs201._id, cs301._id, cs305._id],
      semester: 5,
      enrollmentYear: 2024,
      gpa: 8.9,
      phone: '+91-9876543210',
      status: 'active',
    },
    {
      name: 'Priya Patel',
      email: 'priya.patel@university.edu',
      rollNumber: 'CSE2024002',
      department: cse._id,
      courses: [cs201._id, cs301._id],
      semester: 3,
      enrollmentYear: 2025,
      gpa: 9.2,
      phone: '+91-9876543211',
      status: 'active',
    },
    {
      name: 'Aarav Gupta',
      email: 'aarav.gupta@university.edu',
      rollNumber: 'ECE2024010',
      department: ece._id,
      courses: [ec302._id],
      semester: 5,
      enrollmentYear: 2024,
      gpa: 8.4,
      phone: '+91-9876543212',
      status: 'active',
    },
    {
      name: 'Sneha Reddy',
      email: 'sneha.reddy@university.edu',
      rollNumber: 'ME2024015',
      department: me._id,
      courses: [me204._id],
      semester: 4,
      enrollmentYear: 2024,
      gpa: 8.7,
      phone: '+91-9876543213',
      status: 'active',
    },
  ]);

  const categories = await Category.insertMany([
    {
      name: 'Electronics',
      slug: 'electronics',
      description: 'Peripherals, monitors, and computing accessories',
    },
    {
      name: 'Office Supplies',
      slug: 'office-supplies',
      description: 'Stationery, notebooks, and desk essentials',
    },
    {
      name: 'Warehouse Equipment',
      slug: 'warehouse-equipment',
      description: 'Barcode scanners, shelving, and packing tools',
    },
  ]);

  const [electronics, office, warehouse] = categories;

  await Product.insertMany([
    {
      name: 'Mechanical Keyboard Pro',
      sku: 'ELEC-KB-001',
      category: electronics._id,
      description: 'Hot-swappable wireless mechanical keyboard with aluminum frame',
      price: 89.99,
      stock: 42,
      reorderLevel: 10,
      unit: 'pcs',
      supplier: 'KeyTech Supply',
    },
    {
      name: 'USB-C Multiport Hub',
      sku: 'ELEC-HUB-002',
      category: electronics._id,
      description: '7-in-1 USB-C adapter with HDMI and 100W PD charging',
      price: 39.5,
      stock: 4,
      reorderLevel: 8,
      unit: 'pcs',
      supplier: 'KeyTech Supply',
    },
    {
      name: 'A4 Printer Paper Pack (500 Sheets)',
      sku: 'OFF-PAP-010',
      category: office._id,
      description: '80 GSM bright white multi-purpose office paper',
      price: 6.25,
      stock: 150,
      reorderLevel: 25,
      unit: 'ream',
      supplier: 'PaperCo India',
    },
    {
      name: 'Thermal Barcode Label Printer',
      sku: 'WH-PRN-005',
      category: warehouse._id,
      description: 'High-speed direct thermal shipping and SKU label printer',
      price: 149.0,
      stock: 0,
      reorderLevel: 3,
      unit: 'unit',
      supplier: 'LogiGear Corp',
      status: 'out_of_stock',
    },
  ]);

  console.log('[Seed] Database seeded successfully with Departments, Courses, Students, Categories, and Products.');
  await disconnectDB();
};

seedData().catch(async (err) => {
  console.error('[Seed] Failed:', err);
  await disconnectDB();
  process.exit(1);
});
