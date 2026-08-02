'use strict';

const router = require('express').Router();
const { success } = require('../utils/response');
const cmsService = require('../services/cms.service');

router.get('/', async (req, res, next) => {
  try {
    const faqs = await cmsService.listFaqs();
    success(res, faqs);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
