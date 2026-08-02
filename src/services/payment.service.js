'use strict';

const crypto = require('crypto');
const Razorpay = require('razorpay');
const supabase = require('../config/database');
const env = require('../config/env');
const logger = require('../config/logger');
const { Errors } = require('../utils/errors');

const razorpay = new Razorpay({
  key_id: env.RAZORPAY_KEY_ID,
  key_secret: env.RAZORPAY_KEY_SECRET,
});

// Create a Razorpay order and persist it locally
const createOrder = async (userId, { amount_minor, currency = 'INR', goal_id, emi_id, notes }) => {
  // Validate goal belongs to user when provided
  if (goal_id) {
    const { data: goal, error } = await supabase
      .from('goals')
      .select('id')
      .eq('id', goal_id)
      .eq('user_id', userId)
      .single();
    if (error || !goal) throw Errors.notFound('Goal');
  }

  const rzpOrder = await razorpay.orders.create({
    amount: amount_minor,
    currency,
    notes: notes ?? {},
  });

  const { data, error } = await supabase
    .from('payment_orders')
    .insert({
      user_id: userId,
      goal_id: goal_id ?? null,
      emi_id: emi_id ?? null,
      razorpay_order_id: rzpOrder.id,
      amount_minor,
      currency,
      status: 'created',
      notes: notes ?? null,
    })
    .select()
    .single();

  if (error) {
    logger.error('Failed to persist payment order', { error: error.message });
    throw Errors.internal();
  }

  return {
    order_id: data.id,
    razorpay_order_id: rzpOrder.id,
    amount_minor: data.amount_minor,
    currency: data.currency,
    key_id: env.RAZORPAY_KEY_ID,
  };
};

// Verify HMAC signature and record the captured payment
const verifyPayment = async (userId, { razorpay_order_id, razorpay_payment_id, razorpay_signature }) => {
  // 1. Verify HMAC-SHA256 signature
  const expectedSig = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expectedSig !== razorpay_signature) {
    throw Errors.unprocessable('Payment signature verification failed.');
  }

  // 2. Find the local order
  const { data: order, error: orderErr } = await supabase
    .from('payment_orders')
    .select('*')
    .eq('razorpay_order_id', razorpay_order_id)
    .eq('user_id', userId)
    .single();

  if (orderErr || !order) throw Errors.notFound('Payment order');
  if (order.status === 'paid') throw Errors.conflict('Payment already verified.');

  // 3. Fetch payment details from Razorpay
  const rzpPayment = await razorpay.payments.fetch(razorpay_payment_id);

  // 4. Record the payment
  const { data: payment, error: payErr } = await supabase
    .from('payments')
    .insert({
      user_id: userId,
      order_id: order.id,
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      amount_minor: rzpPayment.amount,
      currency: rzpPayment.currency,
      status: 'captured',
      method: rzpPayment.method ?? null,
      email: rzpPayment.email ?? null,
      contact: rzpPayment.contact ?? null,
    })
    .select()
    .single();

  if (payErr) {
    logger.error('Failed to persist payment', { error: payErr.message });
    throw Errors.internal();
  }

  // 5. Mark the order as paid
  await supabase
    .from('payment_orders')
    .update({ status: 'paid' })
    .eq('id', order.id);

  return payment;
};

// List payments for a user (cursor-based pagination)
const list = async (userId, { limit = 20, cursor } = {}) => {
  let query = supabase
    .from('payments')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit + 1);

  if (cursor) {
    const decoded = Buffer.from(cursor, 'base64').toString('utf8');
    query = query.lt('created_at', decoded);
  }

  const { data, error } = await query;
  if (error) throw Errors.internal();

  const hasMore = data.length > limit;
  const items = hasMore ? data.slice(0, limit) : data;
  const nextCursor = hasMore
    ? Buffer.from(items[items.length - 1].created_at).toString('base64')
    : null;

  return { data: items, meta: { limit, next_cursor: nextCursor, has_more: hasMore } };
};

// Get a single payment by id
const getOne = async (userId, paymentId) => {
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('id', paymentId)
    .eq('user_id', userId)
    .single();

  if (error || !data) throw Errors.notFound('Payment');
  return data;
};

// Handle Razorpay webhook events (HMAC-verified upstream in controller)
const handleWebhook = async (event, payload) => {
  const entity = payload?.payload?.payment?.entity;
  if (!entity) return;

  const { order_id: rzpOrderId, id: rzpPaymentId, status } = entity;

  if (event === 'payment.failed') {
    await supabase
      .from('payment_orders')
      .update({ status: 'failed' })
      .eq('razorpay_order_id', rzpOrderId);

    logger.warn('Razorpay payment failed', { rzpOrderId, rzpPaymentId });
  }

  if (event === 'payment.captured') {
    // Mark as paid if somehow not yet recorded (edge case)
    await supabase
      .from('payment_orders')
      .update({ status: 'paid' })
      .eq('razorpay_order_id', rzpOrderId)
      .eq('status', 'created');

    logger.info('Razorpay payment captured via webhook', { rzpOrderId, rzpPaymentId });
  }
};

module.exports = { createOrder, verifyPayment, list, getOne, handleWebhook };
