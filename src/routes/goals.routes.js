'use strict';

const router = require('express').Router();
const controller = require('../controllers/goals.controller');
const auth = require('../middleware/auth');
const idempotency = require('../middleware/idempotency');
const { validate, validateQuery } = require('../middleware/validate');
const {
  createGoalSchema,
  updateGoalSchema,
  pauseGoalSchema,
  listGoalsQuerySchema,
  markEmiSchema,
  confirmFirstPaymentSchema,
} = require('../validators/goals.validator');

// Goal CRUD
router.get('/',     auth, validateQuery(listGoalsQuerySchema), controller.list);
router.post('/',    auth, idempotency, validate(createGoalSchema), controller.create);
router.get('/:id',  auth, controller.getOne);
router.patch('/:id', auth, validate(updateGoalSchema), controller.update);
router.delete('/:id', auth, controller.remove);

// Goal state transitions
router.post('/:id/first-payment', auth, validate(confirmFirstPaymentSchema), controller.confirmFirstPayment);
router.post('/:id/pause',  auth, validate(pauseGoalSchema), controller.pause);
router.post('/:id/resume', auth, controller.resume);

// EMI
router.post('/:id/emis/:emi_id/complete', auth, idempotency, validate(markEmiSchema), controller.markEmi);

module.exports = router;
