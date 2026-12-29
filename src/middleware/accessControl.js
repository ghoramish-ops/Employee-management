'use strict';

const crypto = require('node:crypto');
const config = require('../config');

function matches(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function accessControl(req, res, next) {
  if (!config.accessPassword) return next();
  const match = /^Basic\s+(.+)$/i.exec(String(req.headers.authorization || ''));
  if (match) {
    let decoded = '';
    try { decoded = Buffer.from(match[1], 'base64').toString('utf8'); } catch (_) {}
    const separator = decoded.indexOf(':');
    if (separator >= 0 && matches(decoded.slice(0, separator), config.accessUsername)
      && matches(decoded.slice(separator + 1), config.accessPassword)) return next();
  }
  res.setHeader('WWW-Authenticate', 'Basic realm="Horalo workspace", charset="UTF-8"');
  return res.status(401).type('text/plain').send('Authentication required.');
}

module.exports = { accessControl };
