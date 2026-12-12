const express = require('express');
const { getAllCategories, getAllSubCategories } = require('../controllers/categoryController');

const router = express.Router();

router.route('/categories').get(getAllCategories);
router.route('/subcategories').get(getAllSubCategories);

module.exports = router;
