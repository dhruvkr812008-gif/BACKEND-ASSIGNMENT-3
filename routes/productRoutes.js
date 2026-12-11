const express = require('express');
const {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  updateProductStock,
  deleteProduct,
  getInventoryReport,
} = require('../controllers/productController');

const router = express.Router();

router.get('/reports/inventory', getInventoryReport);
router.route('/').post(createProduct).get(getProducts);
router.patch('/:id/stock', updateProductStock);
router.route('/:id').get(getProductById).put(updateProduct).patch(updateProduct).delete(deleteProduct);

module.exports = router;
