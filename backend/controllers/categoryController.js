const Category = require('../models/categoryModel');
const Product = require('../models/productModel');
const asyncErrorHandler = require('../middlewares/asyncErrorHandler');
const { categories: hardcodedCategories, subCategoriesByCategory } = require('../utils/constants');
const { toStringList } = require('../utils/categoryUtils');

const allHardcodedSubCategories = () => Object.values(subCategoriesByCategory).flat();

// Categories that products already use, so values saved before the category
// collection existed still appear in the admin forms and filters.
const getCategoriesUsedByProducts = async () => {
    const [single, multi] = await Promise.all([
        Product.distinct('category'),
        Product.distinct('categories'),
    ]);
    const values = [
        ...toStringList(single),
        ...toStringList(Array.isArray(multi) ? multi.flat() : multi),
    ];
    return Array.from(new Set(values.map((v) => v.toUpperCase())));
};

const getSubCategoriesUsedByProducts = async () => {
    const [single, multi] = await Promise.all([
        Product.distinct('subCategory'),
        Product.distinct('subCategories'),
    ]);
    const values = [
        ...toStringList(single),
        ...toStringList(Array.isArray(multi) ? multi.flat() : multi),
    ];
    return Array.from(new Set(values));
};

// Get all categories (hardcoded + DB + used by products)
exports.getAllCategories = asyncErrorHandler(async (req, res) => {
    const [dbCategories, productCategories] = await Promise.all([
        Category.find({ type: 'category' }).select('name').lean(),
        getCategoriesUsedByProducts(),
    ]);
    const dbCategoryNames = dbCategories.map((c) => c.name);

    const allCategories = [...new Set([...hardcodedCategories, ...dbCategoryNames, ...productCategories])];

    res.status(200).json({
        success: true,
        categories: allCategories.filter(Boolean).sort(),
    });
});

// Get all subcategories (hardcoded + DB + used by products)
exports.getAllSubCategories = asyncErrorHandler(async (req, res) => {
    const [dbSubCategories, productSubCategories] = await Promise.all([
        Category.find({ type: 'subcategory' }).select('name').lean(),
        getSubCategoriesUsedByProducts(),
    ]);
    const dbSubCategoryNames = dbSubCategories.map((c) => c.name);

    const allSubCategories = [...new Set([...allHardcodedSubCategories(), ...dbSubCategoryNames, ...productSubCategories])];

    res.status(200).json({
        success: true,
        subCategories: allSubCategories.filter(Boolean).sort(),
    });
});

// Add categories and subcategories from product creation/update.
// Each item is saved on its own so one bad value cannot block the rest.
exports.addCategoriesFromProduct = async (categories, subCategories) => {
    const saveOne = async (value, type) => {
        const name = type === 'category'
            ? String(value ?? '').trim().toUpperCase()
            : String(value ?? '').trim();
        if (!name) return;

        if (type === 'category' && hardcodedCategories.includes(name)) return;
        if (type === 'subcategory' && allHardcodedSubCategories().includes(name)) return;

        try {
            await Category.updateOne(
                { name, type },
                { $setOnInsert: { name, type, parentCategory: null } },
                { upsert: true }
            );
        } catch (err) {
            // A name can already exist with the other type (unique index on name).
            if (err && err.code === 11000) return;
            console.error(`[addCategoriesFromProduct] Failed to save ${type} "${name}":`, err.message);
        }
    };

    const catList = toStringList(categories);
    const subList = toStringList(subCategories);

    for (const cat of catList) {
        await saveOne(cat, 'category');
    }
    for (const sub of subList) {
        await saveOne(sub, 'subcategory');
    }
};

exports.getCategoriesUsedByProducts = getCategoriesUsedByProducts;
exports.getSubCategoriesUsedByProducts = getSubCategoriesUsedByProducts;
