'use strict';

const crypto = require('crypto');
const supabase = require('../config/database');
const logger = require('../config/logger');
const env = require('../config/env');
const paymentService = require('../services/payment.service');

const sendgrid = async (req, res, next) => {
  try {
    const events = Array.isArray(req.body) ? req.body : [req.body];
    for (const event of events) {
      const msgId = event.sg_message_id?.split('.')[0];
      if (!msgId) continue;
      const status = ['delivered', 'open', 'click'].includes(event.event) ? 'delivered'
        : ['bounce', 'dropped', 'spamreport'].includes(event.event) ? 'failed' : null;
      if (status) {
        await supabase.from('notifications').update({ status, ...(status === 'failed' ? { error: event.event } : {}) }).eq('provider_msg_id', msgId);
      }
    }
    res.status(200).json({ received: true });
  } catch (err) {
    logger.error('SendGrid webhook error', { error: err.message });
    next(err);
  }
};

const msg91 = async (req, res, next) => {
  try {
    const { msgid, status } = req.body;
    if (msgid) {
      await supabase.from('notifications').update({ status: status === 'DELIVRD' ? 'delivered' : 'failed' }).eq('provider_msg_id', msgid);
    }
    res.status(200).json({ received: true });
  } catch (err) {
    logger.error('MSG91 webhook error', { error: err.message });
    next(err);
  }
};

const expoPush = async (req, res, next) => {
  try {
    const receipts = req.body?.data || {};
    for (const [id, receipt] of Object.entries(receipts)) {
      await supabase.from('notifications').update({
        status: receipt.status === 'ok' ? 'delivered' : 'failed',
        ...(receipt.status !== 'ok' ? { error: receipt.message } : {}),
      }).eq('provider_msg_id', id);
    }
    res.status(200).json({ received: true });
  } catch (err) {
    logger.error('Expo push webhook error', { error: err.message });
    next(err);
  }
};

const razorpay = async (req, res, next) => {
  try {
    const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET;
    if (webhookSecret) {
      const signature = req.headers['x-razorpay-signature'];
      const expectedSig = crypto
        .createHmac('sha256', webhookSecret)
        .update(JSON.stringify(req.body))
        .digest('hex');

      if (signature !== expectedSig) {
        logger.warn('Razorpay webhook signature mismatch');
        return res.status(400).json({ received: false, error: 'Invalid signature' });
      }
    }

    const { event, ...payload } = req.body;
    await paymentService.handleWebhook(event, { event, ...payload });
    res.status(200).json({ received: true });
  } catch (err) {
    logger.error('Razorpay webhook error', { error: err.message });
    next(err);
  }
};

module.exports = { sendgrid, msg91, expoPush, razorpay };
