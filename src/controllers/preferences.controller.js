'use strict';

const preferencesService = require('../services/preferences.service');
const { success } = require('../utils/response');

const get = async (req, res, next) => {
  try {
    const prefs = await preferencesService.get(req.user.id);
    success(res, prefs);
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const prefs = await preferencesService.upsert(req.user.id, req.body);
    success(res, prefs);
  } catch (err) {
    next(err);
  }
};

module.exports = { get, update };
