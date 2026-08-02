'use strict';

const adminService = require('../services/admin.service');
const analyticsService = require('../services/analytics.service');
const cmsService = require('../services/cms.service');
const { success, noContent, paginated } = require('../utils/response');
const supabase = require('../config/database');
const { Errors } = require('../utils/errors');

// ─── Auth ─────────────────────────────────────────────────────────────────────
const login    = async (req, res, next) => { try { success(res, await adminService.login(req.body)); } catch (e) { next(e); } };
const getMe    = async (req, res, next) => { try { success(res, await adminService.getMe(req.admin.id)); } catch (e) { next(e); } };
const logout   = (_req, res) => res.status(204).end();

// ─── Sub-admin management ─────────────────────────────────────────────────────
const listAdmins    = async (req, res, next) => { try { success(res, await adminService.listAdmins()); } catch (e) { next(e); } };
const createSubAdmin = async (req, res, next) => { try { success(res, await adminService.createSubAdmin(req.body, req.admin.id), 201); } catch (e) { next(e); } };
const updateSubAdmin = async (req, res, next) => { try { success(res, await adminService.updateSubAdmin(req.params.id, req.body)); } catch (e) { next(e); } };
const deleteSubAdmin = async (req, res, next) => { try { await adminService.deleteSubAdmin(req.params.id); noContent(res); } catch (e) { next(e); } };

// ─── User management ──────────────────────────────────────────────────────────
const listUsers = async (req, res, next) => {
  try {
    const { search = '', page = 1, pageSize = 20 } = req.query;
    let q = supabase
      .from('users')
      .select('id, first_name, last_name, email, phone_e164, phone_verified, email_verified, created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (search) q = q.or(`email.ilike.%${search}%,first_name.ilike.%${search}%,last_name.ilike.%${search}%`);
    const { data, count, error } = await q;
    if (error) throw error;
    paginated(res, data, { total: count, page: +page, pageSize: +pageSize, has_more: count > page * pageSize });
  } catch (e) { next(e); }
};

const getUser = async (req, res, next) => {
  try {
    const db = supabase;
    const [{ data: user }, { data: goals }] = await Promise.all([
      db.from('users').select('*').eq('id', req.params.id).single(),
      db.from('goals').select('id, name, type, status, target_amount_minor, saved_amount_minor, emi_frequency, start_date, end_date, created_at')
        .eq('user_id', req.params.id).is('deleted_at', null).order('created_at', { ascending: false }),
    ]);
    if (!user) return next(Errors.notFound('User'));
    success(res, { ...user, goals: goals || [] });
  } catch (e) { next(e); }
};

// ─── Goals ────────────────────────────────────────────────────────────────────
const listGoals = async (req, res, next) => {
  try {
    const { status, type, search = '', page = 1, pageSize = 20 } = req.query;
    let q = supabase
      .from('goals')
      .select('id, name, type, status, target_amount_minor, saved_amount_minor, emi_amount_minor, emi_frequency, start_date, end_date, duration_days, created_at, user_id, users(first_name, last_name, email)', { count: 'exact' })
      .is('deleted_at', null).order('created_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (status) q = q.eq('status', status);
    if (type)   q = q.eq('type', type);
    if (search) q = q.ilike('name', `%${search}%`);
    const { data, count, error } = await q;
    if (error) throw error;
    paginated(res, data, { total: count, page: +page, pageSize: +pageSize, has_more: count > page * pageSize });
  } catch (e) { next(e); }
};

const getGoal = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('goals')
      .select('*, users(first_name, last_name, email, phone_e164), emi_schedule(*)')
      .eq('id', req.params.id).single();
    if (error || !data) return next(Errors.notFound('Goal'));
    success(res, data);
  } catch (e) { next(e); }
};

// ─── Transactions ─────────────────────────────────────────────────────────────
const listTransactions = async (req, res, next) => {
  try {
    const { status, date_from, date_to, page = 1, pageSize = 50 } = req.query;
    const result = await analyticsService.getTransactions({ status, dateFrom: date_from, dateTo: date_to, page: +page, pageSize: +pageSize });
    paginated(res, result.data, { total: result.total, page: +page, pageSize: +pageSize, has_more: result.total > page * pageSize });
  } catch (e) { next(e); }
};

// ─── Analytics ────────────────────────────────────────────────────────────────
const overview    = async (req, res, next) => { try { success(res, await analyticsService.getOverview()); } catch (e) { next(e); } };
const userGrowth  = async (req, res, next) => { try { success(res, await analyticsService.getUserGrowth()); } catch (e) { next(e); } };
const goalStats   = async (req, res, next) => { try { success(res, await analyticsService.getGoalStats()); } catch (e) { next(e); } };
const emiStats    = async (req, res, next) => { try { success(res, await analyticsService.getEmiStats()); } catch (e) { next(e); } };

// ─── CMS ──────────────────────────────────────────────────────────────────────
const listPages   = async (req, res, next) => { try { success(res, await cmsService.listPages()); } catch (e) { next(e); } };
const getPage     = async (req, res, next) => { try { success(res, await cmsService.getPage(req.params.slug)); } catch (e) { next(e); } };
const upsertPage  = async (req, res, next) => { try { success(res, await cmsService.upsertPage(req.params.slug, req.body, req.admin.id)); } catch (e) { next(e); } };
const listFaqs    = async (req, res, next) => { try { success(res, await cmsService.listFaqs()); } catch (e) { next(e); } };
const createFaq   = async (req, res, next) => { try { success(res, await cmsService.createFaq(req.body, req.admin.id), 201); } catch (e) { next(e); } };
const updateFaq   = async (req, res, next) => { try { success(res, await cmsService.updateFaq(req.params.id, req.body)); } catch (e) { next(e); } };
const deleteFaq   = async (req, res, next) => { try { await cmsService.deleteFaq(req.params.id); noContent(res); } catch (e) { next(e); } };

module.exports = {
  login, getMe, logout,
  listAdmins, createSubAdmin, updateSubAdmin, deleteSubAdmin,
  listUsers, getUser,
  listGoals, getGoal,
  listTransactions,
  overview, userGrowth, goalStats, emiStats,
  listPages, getPage, upsertPage,
  listFaqs, createFaq, updateFaq, deleteFaq,
};
