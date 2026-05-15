'use strict';

const usersService = require('../services/users.service');
const { success } = require('../utils/response');

const getMe = async (req, res, next) => {
  try {
    const user = await usersService.getMe(req.user.id);
    success(res, user);
  } catch (err) {
    next(err);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const user = await usersService.updateMe(req.user.id, req.body);
    success(res, user);
  } catch (err) {
    next(err);
  }
};

module.exports = { getMe, updateMe };
