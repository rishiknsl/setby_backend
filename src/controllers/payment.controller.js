'use strict';

const paymentService = require('../services/payment.service');
const { success, paginated } = require('../utils/response');

const createOrder = async (req, res, next) => {
  try {
    const order = await paymentService.createOrder(req.user.id, req.body);
    success(res, order, 201);
  } catch (err) {
    next(err);
  }
};

const verifyPayment = async (req, res, next) => {
  try {
    const payment = await paymentService.verifyPayment(req.user.id, req.body);
    success(res, payment, 201);
  } catch (err) {
    next(err);
  }
};

const list = async (req, res, next) => {
  try {
    const result = await paymentService.list(req.user.id, req.query);
    paginated(res, result.data, result.meta);
  } catch (err) {
    next(err);
  }
};

const getOne = async (req, res, next) => {
  try {
    const payment = await paymentService.getOne(req.user.id, req.params.id);
    success(res, payment);
  } catch (err) {
    next(err);
  }
};

module.exports = { createOrder, verifyPayment, list, getOne };
