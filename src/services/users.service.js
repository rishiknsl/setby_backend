'use strict';

const supabase = require('../config/database');
const { Errors } = require('../utils/errors');

const getMe = async (userId) => {
  const { data: user, error } = await supabase
    .from('users')
    .select('id, first_name, last_name, email, phone_e164, email_verified, phone_verified, created_at')
    .eq('id', userId)
    .single();

  if (error || !user) throw Errors.notFound('User');

  return user;
};

const updateMe = async (userId, data) => {
  const { data: user, error } = await supabase
    .from('users')
    .update(data)
    .eq('id', userId)
    .select('id, first_name, last_name, email, phone_e164, created_at, updated_at')
    .single();

  if (error || !user) throw Errors.notFound('User');

  return user;
};

module.exports = { getMe, updateMe };
