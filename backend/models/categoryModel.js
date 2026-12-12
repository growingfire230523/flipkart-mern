const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true,
    },
    type: {
        type: String,
        enum: ['category', 'subcategory'],
        required: true,
    },
    parentCategory: {
        type: String,
        default: null,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

categorySchema.index({ name: 1, type: 1 });

module.exports = mongoose.model('Category', categorySchema);
