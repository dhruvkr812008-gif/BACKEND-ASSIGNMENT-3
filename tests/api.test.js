process.env.USE_MEMORY_DB = 'true';
process.env.NODE_ENV = 'test';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');

let server;
let baseUrl;

const request = async (path, options = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await res.json();
  return { status: res.status, body };
};

describe('Lab 3 MVC Backend End-to-End Tests', () => {
  let cseDeptId;
  let eceDeptId;
  let cs201Id;
  let cs301Id;
  let rahulId;
  let priyaId;
  let electronicsCatId;
  let keyboardProdId;

  before(async () => {
    await connectDB();
    server = app.listen(0);
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('GET /health returns ok status', async () => {
    const { status, body } = await request('/health');
    assert.equal(status, 200);
    assert.equal(body.success, true);
    assert.equal(body.status, 'ok');
  });

  it('creates Departments and rejects duplicate department code with 409', async () => {
    const cse = await request('/departments', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Computer Science and Engineering',
        code: 'CSE',
        headOfDepartment: 'Dr. Ananya Rao',
        establishedYear: 2005,
      }),
    });
    assert.equal(cse.status, 201);
    assert.equal(cse.body.data.code, 'CSE');
    cseDeptId = cse.body.data._id;

    const ece = await request('/departments', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Electronics and Communication',
        code: 'ECE',
      }),
    });
    assert.equal(ece.status, 201);
    eceDeptId = ece.body.data._id;

    const dup = await request('/departments', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate CSE',
        code: 'CSE',
      }),
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.success, false);
  });

  it('creates Courses linked to Departments and populates department data', async () => {
    const c1 = await request('/courses', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Data Structures and Algorithms',
        code: 'CS201',
        credits: 4,
        semester: 3,
        department: 'CSE',
        instructor: 'Prof. Arjun Kapoor',
      }),
    });
    assert.equal(c1.status, 201);
    assert.equal(c1.body.data.department.code, 'CSE');
    cs201Id = c1.body.data._id;

    const c2 = await request('/courses', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Database Management Systems',
        code: 'CS301',
        credits: 4,
        semester: 5,
        department: cseDeptId,
        instructor: 'Prof. Meera Iyer',
      }),
    });
    assert.equal(c2.status, 201);
    cs301Id = c2.body.data._id;
  });

  it('performs Student CRUD, validates bad inputs, and prevents duplicate emails', async () => {
    const invalid = await request('/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'A',
        email: 'bad-email',
        rollNumber: 'BAD1',
        department: 'CSE',
        semester: 10,
      }),
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.success, false);

    const rahul = await request('/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Rahul Sharma',
        email: 'rahul.sharma@university.edu',
        rollNumber: 'CSE2024001',
        department: 'CSE',
        courses: [cs201Id],
        semester: 5,
        gpa: 8.9,
      }),
    });
    assert.equal(rahul.status, 201);
    assert.equal(rahul.body.data.department.code, 'CSE');
    assert.equal(rahul.body.data.courses.length, 1);
    assert.equal(rahul.body.data.courses[0].code, 'CS201');
    rahulId = rahul.body.data._id;

    const priya = await request('/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Priya Patel',
        email: 'priya.patel@university.edu',
        rollNumber: 'ECE2024002',
        department: eceDeptId,
        semester: 3,
        gpa: 9.1,
      }),
    });
    assert.equal(priya.status, 201);
    priyaId = priya.body.data._id;

    const dupEmail = await request('/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Rahul Clone',
        email: 'rahul.sharma@university.edu',
        rollNumber: 'CSE2024999',
        department: 'CSE',
        semester: 5,
      }),
    });
    assert.equal(dupEmail.status, 409);

    const updated = await request(`/students/${rahulId}`, {
      method: 'PUT',
      body: JSON.stringify({ gpa: 9.25 }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.gpa, 9.25);
  });

  it('supports Student-Course enrollment, populate(), and filtering/search queries', async () => {
    const enroll = await request(`/students/${rahulId}/enroll`, {
      method: 'POST',
      body: JSON.stringify({ courseId: cs301Id }),
    });
    assert.equal(enroll.status, 200);
    assert.equal(enroll.body.data.courses.length, 2);

    const coursesRes = await request(`/students/${rahulId}/courses`);
    assert.equal(coursesRes.status, 200);
    assert.equal(coursesRes.body.count, 2);
    assert.equal(coursesRes.body.data[0].department.code, 'CSE');

    const byDept = await request('/students?department=CSE');
    assert.equal(byDept.status, 200);
    assert.equal(byDept.body.count, 1);
    assert.equal(byDept.body.data[0].name, 'Rahul Sharma');

    const bySearch = await request('/students?search=Rahul');
    assert.equal(bySearch.status, 200);
    assert.equal(bySearch.body.count, 1);
    assert.equal(bySearch.body.data[0].email, 'rahul.sharma@university.edu');

    const byCourse = await request('/students?course=CS301');
    assert.equal(byCourse.status, 200);
    assert.equal(byCourse.body.count, 1);

    const courseDetails = await request(`/courses/${cs301Id}`);
    assert.equal(courseDetails.status, 200);
    assert.equal(courseDetails.body.data.enrolledStudents.length, 1);

    const drop = await request(`/students/${rahulId}/enroll/${cs301Id}`, {
      method: 'DELETE',
    });
    assert.equal(drop.status, 200);
    assert.equal(drop.body.data.courses.length, 1);
  });

  it('handles invalid ObjectIds, non-existent records, and delete protection', async () => {
    const badId = await request('/students/not-an-object-id');
    assert.equal(badId.status, 400);

    const missing = await request('/students/507f1f77bcf86cd799439011');
    assert.equal(missing.status, 404);

    const deptDeleteBlocked = await request(`/departments/${cseDeptId}`, {
      method: 'DELETE',
    });
    assert.equal(deptDeleteBlocked.status, 409);

    const delPriya = await request(`/students/${priyaId}`, { method: 'DELETE' });
    assert.equal(delPriya.status, 200);
  });

  it('manages Inventory Categories, Products, Stock Updates, and Aggregation Reports', async () => {
    const cat = await request('/categories', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Electronics',
        description: 'Hardware and peripherals',
      }),
    });
    assert.equal(cat.status, 201);
    electronicsCatId = cat.body.data._id;

    const p1 = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Mechanical Keyboard',
        sku: 'KB-100',
        category: electronicsCatId,
        price: 100,
        stock: 10,
        reorderLevel: 5,
        supplier: 'KeyTech',
      }),
    });
    assert.equal(p1.status, 201);
    keyboardProdId = p1.body.data._id;

    const p2 = await request('/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'USB-C Hub',
        sku: 'HUB-200',
        category: 'electronics',
        price: 50,
        stock: 3,
        reorderLevel: 5,
        supplier: 'KeyTech',
      }),
    });
    assert.equal(p2.status, 201);

    const subtractOk = await request(`/products/${keyboardProdId}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ operation: 'subtract', quantity: 4 }),
    });
    assert.equal(subtractOk.status, 200);
    assert.equal(subtractOk.body.data.stock, 6);

    const subtractFail = await request(`/products/${keyboardProdId}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ operation: 'subtract', quantity: 99 }),
    });
    assert.equal(subtractFail.status, 400);

    const lowStock = await request('/products?lowStock=true');
    assert.equal(lowStock.status, 200);
    assert.equal(lowStock.body.count, 1);
    assert.equal(lowStock.body.data[0].sku, 'HUB-200');

    const report = await request('/products/reports/inventory');
    assert.equal(report.status, 200);
    assert.equal(report.body.summary.totalProducts, 2);
    assert.equal(report.body.summary.totalUnits, 9);
    assert.equal(report.body.summary.totalInventoryValue, 750);
    assert.equal(report.body.summary.lowStockCount, 1);
    assert.equal(report.body.byCategory.length, 1);
    assert.equal(report.body.byCategory[0].categoryName, 'Electronics');
    assert.equal(report.body.lowStockItems.length, 1);
  });
});
