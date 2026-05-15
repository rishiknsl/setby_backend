'use strict';

const auditService = require('../services/audit.service');
const { buildCursor } = require('../utils/cursor');
const { paginated } = require('../utils/response');

const list = async (req, res, next) => {
  try {
    const { action, since, limit, cursor } = req.query;

    const { items, hasMore } = await auditService.list({
      userId: req.user.id,
      action,
      since,
      limit: Number(limit) || 50,
      cursor,
    });

    paginated(res, items, {
      cursor: buildCursor(items),
      has_more: hasMore,
      count: items.length,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { list };
