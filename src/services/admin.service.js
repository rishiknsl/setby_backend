'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const supabase = require('../config/database');
const env = require('../config/env');
const { Errors } = require('../utils/errors');

// ─── Token ────────────────────────────────────────────────────────────────────

const _signAdminToken = (admin) =>
  jwt.sign(
    { sub: admin.id, email: admin.email, role: admin.role, type: 'admin' },
    env.JWT_SECRET,
    { expiresIn: '8h' }
  );

const _safe = (a) => ({
  id: a.id, first_name: a.first_name, last_name: a.last_name,
  email: a.email, role: a.role, is_active: a.is_active, created_at: a.created_at,
});

// ─── Auth ─────────────────────────────────────────────────────────────────────

const login = async ({ email, password }) => {
  const { data: admin } = await supabase
    .from('admins')
    .select('*')
    .eq('email', email)
    .eq('is_active', true)
    .maybeSingle();

  if (!admin) throw Errors.invalidCredentials();

  const match = await bcrypt.compare(password, admin.password_hash);
  if (!match) throw Errors.invalidCredentials();

  return { token: _signAdminToken(admin), admin: _safe(admin) };
};

const getMe = async (adminId) => {
  const { data, error } = await supabase
    .from('admins').select('id, first_name, last_name, email, role, is_active, created_at')
    .eq('id', adminId).single();
  if (error || !data) throw Errors.notFound('Admin');
  return data;
};

// ─── Sub-admin CRUD ───────────────────────────────────────────────────────────

const listAdmins = async () => {
  const { data, error } = await supabase
    .from('admins')
    .select('id, first_name, last_name, email, role, is_active, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
};

const createSubAdmin = async (body, createdBy) => {
  const { data: existing } = await supabase
    .from('admins').select('id').eq('email', body.email).maybeSingle();
  if (existing) throw Errors.conflict('Email already registered.');

  const password_hash = await bcrypt.hash(body.password, env.BCRYPT_ROUNDS);
  const { data, error } = await supabase
    .from('admins')
    .insert({
      first_name: body.first_name, last_name: body.last_name,
      email: body.email, password_hash, role: 'sub_admin', created_by: createdBy,
    })
    .select('id, first_name, last_name, email, role, is_active, created_at')
    .single();
  if (error) throw error;
  return data;
};

const updateSubAdmin = async (id, body) => {
  const updates = {};
  if (body.first_name) updates.first_name = body.first_name;
  if (body.last_name)  updates.last_name  = body.last_name;
  if (body.is_active !== undefined) updates.is_active = body.is_active;
  if (body.password) updates.password_hash = await bcrypt.hash(body.password, env.BCRYPT_ROUNDS);

  const { data, error } = await supabase
    .from('admins').update(updates).eq('id', id)
    .select('id, first_name, last_name, email, role, is_active, created_at').single();
  if (error || !data) throw Errors.notFound('Admin');
  return data;
};

const deleteSubAdmin = async (id) => {
  const { data } = await supabase.from('admins').select('role').eq('id', id).single();
  if (!data) throw Errors.notFound('Admin');
  if (data.role === 'super_admin') throw Errors.forbidden();
  await supabase.from('admins').delete().eq('id', id);
};

// ─── Seed super admin (first boot) ───────────────────────────────────────────

const seedSuperAdmin = async () => {
  const { count } = await supabase
    .from('admins').select('id', { count: 'exact', head: true });
  if (count > 0) return;

  const password_hash = await bcrypt.hash(env.SUPER_ADMIN_PASSWORD, env.BCRYPT_ROUNDS);
  await supabase.from('admins').insert({
    first_name: 'Super', last_name: 'Admin',
    email: env.SUPER_ADMIN_EMAIL, password_hash, role: 'super_admin',
  });
  require('../config/logger').info(`Super admin seeded: ${env.SUPER_ADMIN_EMAIL}`);
};

module.exports = { login, getMe, listAdmins, createSubAdmin, updateSubAdmin, deleteSubAdmin, seedSuperAdmin };
