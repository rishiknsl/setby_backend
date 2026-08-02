'use strict';

const router = require('express').Router();
const { success } = require('../utils/response');
const cmsService = require('../services/cms.service');

// GET /content/:slug  — fetch any CMS page by slug (e.g. privacy-policy, about-us)
router.get('/:slug', async (req, res, next) => {
  try {
    const page = await cmsService.getPage(req.params.slug);
    success(res, page);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
