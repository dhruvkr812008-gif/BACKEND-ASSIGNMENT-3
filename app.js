const express = require('express');
const cors = require('cors');

const departmentRoutes = require('./routes/departmentRoutes');
const courseRoutes = require('./routes/courseRoutes');
const studentRoutes = require('./routes/studentRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const productRoutes = require('./routes/productRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'Lab 3 MVC Backend API (Student/Course/Department & Inventory Management)',
    endpoints: {
      health: '/health',
      departments: '/departments',
      courses: '/courses',
      students: '/students',
      categories: '/categories',
      products: '/products',
      inventoryReport: '/products/reports/inventory',
      apiPrefix: '/api/*',
    },
  });
});

app.get('/health', (_req, res) => {
  res.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Direct root mounts (e.g. GET /students?department=CSE, GET /products/reports/inventory)
app.use('/departments', departmentRoutes);
app.use('/courses', courseRoutes);
app.use('/students', studentRoutes);
app.use('/categories', categoryRoutes);
app.use('/products', productRoutes);

// Versioned/prefixed /api mounts for convenience
app.use('/api/departments', departmentRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
