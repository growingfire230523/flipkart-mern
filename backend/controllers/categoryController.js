const Category = require('../models/categoryModel');
const asyncErrorHandler = require('../middlewares/asyncErrorHandler');
const { categories: hardcodedCategories, subCategoriesByCategory } = require('../utils/constants');

// Get all categories (hardcoded + DB)
exports.getAllCategories = asyncErrorHandler(async (req, res) => {
    const dbCategories = await Category.find({ type: 'category' }).select('name').lean();
    const dbCategoryNames = dbCategories.map(c => c.name);

    // Merge hardcoded and DB categories
    const allCategories = [...new Set([...hardcodedCategories, ...dbCategoryNames])];

    res.status(200).json({
        success: true,
        categories: allCategories.sort(),
    });
});

// Get all subcategories (hardcoded + DB)
exports.getAllSubCategories = asyncErrorHandler(async (req, res) => {
    const dbSubCategories = await Category.find({ type: 'subcategory' }).select('name').lean();
    const dbSubCategoryNames = dbSubCategories.map(c => c.name);

    // Merge hardcoded and DB subcategories
    const allHardcodedSubs = Object.values(subCategoriesByCategory).flat();
    const allSubCategories = [...new Set([...allHardcodedSubs, ...dbSubCategoryNames])];

    res.status(200).json({
        success: true,
        subCategories: allSubCategories.sort(),
    });
});

// Add categories and subcategories from product creation
exports.addCategoriesFromProduct = async (categories, subCategories) => {
    try {
        // Add new categories
        if (Array.isArray(categories)) {
            for (const cat of categories) {
                const name = String(cat || '').trim().toUpperCase();
                if (!name) continue;

                // Check if it's a hardcoded category
                if (hardcodedCategories.includes(name)) continue;

                // Check if already in DB
                const exists = await Category.findOne({ name, type: 'category' });
                if (!exists) {
                    await Category.create({ name, type: 'category' });
                }
            }
        }

        // Add new subcategories
        if (Array.isArray(subCategories)) {
            for (const sub of subCategories) {
                const name = String(sub || '').trim();
                if (!name) continue;

                // Check if it's a hardcoded subcategory
                const isHardcoded = Object.values(subCategoriesByCategory)
                    .flat()
                    .includes(name);
                if (isHardcoded) continue;

                // Check if already in DB
                const exists = await Category.findOne({ name, type: 'subcategory' });
                if (!exists) {
                    await Category.create({ name, type: 'subcategory' });
                }
            }
        }
    } catch (err) {
        console.error('[addCategoriesFromProduct] Error:', err.message);
    }
};
