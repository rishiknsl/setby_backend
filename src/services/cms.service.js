'use strict';

const db = require('../config/database');
const { Errors } = require('../utils/errors');

// ─── CMS pages ────────────────────────────────────────────────────────────────

const listPages = async () => {
  const { data, error } = await db.from('cms_pages').select('*').order('slug');
  if (error) throw error;
  return data || [];
};

const getPage = async (slug) => {
  const { data, error } = await db.from('cms_pages').select('*').eq('slug', slug).maybeSingle();
  if (error) throw error;
  if (!data) throw Errors.notFound('Page');
  return data;
};

const upsertPage = async (slug, body, adminId) => {
  const { data, error } = await db
    .from('cms_pages')
    .upsert({ slug, title: body.title, content: body.content, updated_by: adminId }, { onConflict: 'slug' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
};

// ─── FAQs ─────────────────────────────────────────────────────────────────────

const listFaqs = async () => {
  const { data, error } = await db
    .from('faqs').select('*').eq('is_active', true)
    .order('sort_order').order('created_at');
  if (error) throw error;
  return data || [];
};

const createFaq = async (body, adminId) => {
  const { data, error } = await db
    .from('faqs')
    .insert({ ...body, created_by: adminId })
    .select('*').single();
  if (error) throw error;
  return data;
};

const updateFaq = async (id, body) => {
  const { data, error } = await db
    .from('faqs').update(body).eq('id', id).select('*').single();
  if (error || !data) throw Errors.notFound('FAQ');
  return data;
};

const deleteFaq = async (id) => {
  const { data } = await db.from('faqs').select('id').eq('id', id).maybeSingle();
  if (!data) throw Errors.notFound('FAQ');
  await db.from('faqs').delete().eq('id', id);
};

module.exports = { listPages, getPage, upsertPage, listFaqs, createFaq, updateFaq, deleteFaq };
