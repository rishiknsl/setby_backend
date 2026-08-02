'use strict';

const router = require('express').Router();
const controller = require('../controllers/webhooks.controller');

// Internal delivery-status callbacks — not authenticated via Bearer
router.post('/sendgrid',   controller.sendgrid);
router.post('/msg91',      controller.msg91);
router.post('/expo-push',  controller.expoPush);
router.post('/razorpay',   controller.razorpay);

module.exports = router;
