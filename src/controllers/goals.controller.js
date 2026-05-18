'use strict';

const goalsService = require('../services/goals.service');
const emisService = require('../services/emis.service');
const { success, paginated, noContent } = require('../utils/response');
const { hashIp } = require('../utils/crypto');

const list = async (req, res, next) => {
  try {
    const result = await goalsService.list(req.user.id, req.query);
    paginated(res, result.data, result.meta);
  } catch (err) {
    next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const goal = await goalsService.create(req.user.id, req.body, hashIp(req.ip));
    success(res, goal, 201);
  } catch (err) {
    next(err);
  }
};

const getOne = async (req, res, next) => {
  try {
    const goal = await goalsService.getOne(req.user.id, req.params.id);
    success(res, goal);
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const goal = await goalsService.update(req.user.id, req.params.id, req.body, hashIp(req.ip));
    success(res, goal);
  } catch (err) {
    next(err);
  }
};

const pause = async (req, res, next) => {
  try {
    const result = await goalsService.pause(req.user.id, req.params.id, req.body.reason, hashIp(req.ip));
    success(res, result);
  } catch (err) {
    next(err);
  }
};

const resume = async (req, res, next) => {
  try {
    const result = await goalsService.resume(req.user.id, req.params.id, hashIp(req.ip));
    success(res, result);
  } catch (err) {
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    await goalsService.remove(req.user.id, req.params.id, hashIp(req.ip));
    noContent(res);
  } catch (err) {
    next(err);
  }
};

const confirmFirstPayment = async (req, res, next) => {
  try {
    const goal = await goalsService.confirmFirstPayment(
      req.user.id,
      req.params.id,
      req.body,
      hashIp(req.ip)
    );
    success(res, goal);
  } catch (err) {
    next(err);
  }
};

const markEmi = async (req, res, next) => {
  try {
    const result = await emisService.markComplete(
      req.user.id,
      req.params.id,
      req.params.emi_id,
      req.body.marked_via,
      hashIp(req.ip)
    );
    success(res, result);
  } catch (err) {
    next(err);
  }
};

module.exports = { list, create, getOne, update, pause, resume, remove, confirmFirstPayment, markEmi };
