const express = require('express');
const {
    shiprocketWebhook,
    createShipment,
    updateOrderStatus,
    cancelOrder,
    requestReturn,
    processReturn,
    completeRefund,
    getTracking,
    estimateShipping,
    checkCodAvailability,
    getDeliveryEstimate,
} = require('../controllers/shiprocketController');
const { isAuthenticatedUser, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

// ── Public webhook (Shiprocket pushes updates here) ────────────────
router.route('/logistics/webhook').post(shiprocketWebhook);

// ── Public delivery check for the product page ────────────────────
router.route('/shipping/delivery-estimate').get(getDeliveryEstimate);

// ── Customer actions ───────────────────────────────────────────────
router.route('/order/:id/cancel').put(isAuthenticatedUser, cancelOrder);
router.route('/order/:id/return').post(isAuthenticatedUser, requestReturn);
router.route('/order/:id/tracking').get(isAuthenticatedUser, getTracking);
router.route('/shipping/cod-check').get(isAuthenticatedUser, checkCodAvailability);
router.route('/shipping/estimate').get(isAuthenticatedUser, estimateShipping);

// ── Admin actions ──────────────────────────────────────────────────
router.route('/admin/order/:id/ship').post(isAuthenticatedUser, authorizeRoles('admin'), createShipment);
router.route('/admin/order/:id/status').put(isAuthenticatedUser, authorizeRoles('admin'), updateOrderStatus);
router.route('/admin/order/:id/return').put(isAuthenticatedUser, authorizeRoles('admin'), processReturn);
router.route('/admin/order/:id/refund').put(isAuthenticatedUser, authorizeRoles('admin'), completeRefund);

module.exports = router;
