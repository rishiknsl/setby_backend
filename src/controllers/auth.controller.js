'use strict';

const authService = require('../services/auth.service');
const { success, noContent } = require('../utils/response');
const { hashIp } = require('../utils/crypto');

const signup = async (req, res, next) => {
  try {
    const result = await authService.signup(req.body);
    success(res, result, 201);
  } catch (err) {
    next(err);
  }
};

const otpSend = async (req, res, next) => {
  try {
    const result = await authService.otpSend(req.body.phone_e164);
    success(res, result);
  } catch (err) {
    next(err);
  }
};

const otpVerify = async (req, res, next) => {
  try {
    const result = await authService.otpVerify(req.body, hashIp(req.ip));
    success(res, result);
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.body, hashIp(req.ip));
    success(res, result);
  } catch (err) {
    next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const result = await authService.refresh(req.body.refresh_token);
    success(res, result);
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    await authService.logout(req.user.id);
    noContent(res);
  } catch (err) {
    next(err);
  }
};

module.exports = { signup, otpSend, otpVerify, login, refresh, logout };
