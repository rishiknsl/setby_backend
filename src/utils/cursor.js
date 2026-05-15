'use strict';

const encode = (payload) =>
  Buffer.from(JSON.stringify(payload)).toString('base64url');

const decode = (cursor) => {
  try {
    return JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
};

// Build Prisma cursor clause from opaque cursor string.
// cursorField: the field used for cursor (default 'id')
const parseCursor = (cursorStr, cursorField = 'id') => {
  if (!cursorStr) return {};
  const decoded = decode(cursorStr);
  if (!decoded || !decoded[cursorField]) return {};
  return { cursor: { [cursorField]: decoded[cursorField] }, skip: 1 };
};

const buildCursor = (items, cursorField = 'id') => {
  if (!items.length) return null;
  const last = items[items.length - 1];
  return encode({ [cursorField]: last[cursorField] });
};

module.exports = { encode, decode, parseCursor, buildCursor };
