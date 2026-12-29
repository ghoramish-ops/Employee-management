'use strict';

const express = require('express');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');

const app = express();
const gatewayPort = Number(process.env.GATEWAY_PORT);
const gatewayHost = process.env.GATEWAY_HOST || '0.0.0.0';
const employeeHost = process.env.EMPLOYEE_HOST || '127.0.0.1';
const employeePort = Number(process.env.EMPLOYEE_PORT);
const inventoryHost = process.env.INVENTORY_HOST || '127.0.0.1';
const inventoryPort = Number(process.env.INVENTORY_PORT);
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.resolve(rootDir, process.env.DATA_DIR || 'data');
function canonicalPath(value) {
  const resolved = path.resolve(value);
  try { return fs.realpathSync.native(resolved); } catch (_) { return resolved; }
}
function comparablePath(value) {
  const canonical = canonicalPath(value);
  return process.platform === 'win32' ? canonical.toLowerCase() : canonical;
}
const employeeDb = path.resolve(process.env.EMPLOYEE_DB_PATH || path.join(dataDir, 'employee.db'));
const inventoryDb = path.resolve(process.env.INVENTORY_DB_PATH || path.join(dataDir, 'inventory.db'));

if (comparablePath(employeeDb) === comparablePath(inventoryDb)) {
  throw new Error('Employee and inventory DB_PATH values resolve to the same file.');
}
if ([gatewayPort, employeePort, inventoryPort].some((port) => !Number.isInteger(port) || port < 1 || port > 65535)
  || new Set([gatewayPort, employeePort, inventoryPort]).size !== 3) {
  throw new Error('Gateway, employee, and inventory ports must be valid and distinct.');
}

app.disable('x-powered-by');

function probe(host, port, pathname, authorization) {
  return new Promise((resolve) => {
    const headers = {};
    if (authorization) headers.authorization = authorization;
    const request = http.get({ hostname: host, port, path: pathname, headers, timeout: 5000 }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        let payload = null;
        try { payload = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (_) {}
        resolve({ ok: response.statusCode >= 200 && response.statusCode < 300, status: response.statusCode, payload });
      });
    });
    request.on('timeout', () => request.destroy(new Error('Health probe timed out.')));
    request.on('error', (error) => resolve({ ok: false, status: 0, error: error.message }));
  });
}

app.get('/gateway/health', async (req, res) => {
  const [employee, inventory] = await Promise.all([
    probe(employeeHost, employeePort, '/api/health', req.headers.authorization),
    probe(inventoryHost, inventoryPort, '/api/health')
  ]);
  const ok = employee.ok && inventory.ok;
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    employee,
    inventory
  });
});

function rewriteText(body, prefix, contentType) {
  const mount = '/' + prefix;
  let output = body;

  if (/text\/html/i.test(contentType)) {
    output = output.replace(/(\b(?:href|src|action)\s*=\s*["'])\/(?!\/|employee\/|inventory\/|gateway\/)([^"']*)/gi,
      (_match, attribute, target) => attribute + mount + '/' + target);
  }

  if (/javascript|ecmascript/i.test(contentType)) {
    output = output.replace(/(['"`])\/(api|css|js|images|assets|fonts)\//g,
      (_match, quote, resource) => quote + mount + '/' + resource + '/');
    output = output.replace(/window\.history\.pushState\(\{\},\s*(['"])\1,\s*(target|normalized)\)/g,
      (_match, _quote, routeVariable) => `window.history.pushState({}, '', '${mount}' + ${routeVariable})`);
    output = output.replaceAll('window.location.pathname',
      `(window.location.pathname.replace(/^\\/${prefix}/, '') || '/')`);
  }

  if (/text\/css/i.test(contentType)) {
    output = output.replace(/url\(\s*(["']?)\/(?!\/)([^)'"]+)\1\s*\)/gi,
      (_match, quote, target) => `url(${quote}${mount}/${target}${quote})`);
    output = output.replace(/(@import\s+["'])\/(?!\/)([^"']+)(["'])/gi,
      (_match, before, target, after) => before + mount + '/' + target + after);
  }

  return output;
}

function rewriteCookies(value, prefix) {
  const cookies = Array.isArray(value) ? value : value ? [value] : [];
  return cookies.map((cookie) => {
    if (/;\s*path=/i.test(cookie)) {
      return cookie.replace(/;\s*path=\/(?![^;])/i, '; Path=/' + prefix);
    }
    return cookie + '; Path=/' + prefix;
  });
}

function proxyTo(host, port, prefix) {
  return (req, res) => {
    const upstreamPath = req.url || '/';
    const headers = { ...req.headers, host: host + ':' + port };
    delete headers.connection;
    const upstream = http.request({
      hostname: host,
      port,
      method: req.method,
      path: upstreamPath,
      headers
    }, (upstreamResponse) => {
      const responseHeaders = { ...upstreamResponse.headers };
      if (responseHeaders['set-cookie']) responseHeaders['set-cookie'] = rewriteCookies(responseHeaders['set-cookie'], prefix);
      if (responseHeaders.location && responseHeaders.location.startsWith('/')) {
        responseHeaders.location = '/' + prefix + responseHeaders.location;
      }

      const contentType = String(responseHeaders['content-type'] || '');
      const canRewrite = /text\/html|javascript|ecmascript|text\/css/i.test(contentType)
        && !responseHeaders['content-encoding'];
      if (!canRewrite) {
        res.writeHead(upstreamResponse.statusCode || 502, responseHeaders);
        upstreamResponse.pipe(res);
        return;
      }

      const chunks = [];
      upstreamResponse.on('data', (chunk) => chunks.push(chunk));
      upstreamResponse.on('end', () => {
        const body = rewriteText(Buffer.concat(chunks).toString('utf8'), prefix, contentType);
        delete responseHeaders['content-length'];
        delete responseHeaders['transfer-encoding'];
        delete responseHeaders.etag;
        res.writeHead(upstreamResponse.statusCode || 502, responseHeaders);
        res.end(body);
      });
    });

    upstream.on('error', (error) => {
      if (!res.headersSent) res.status(502).json({ error: 'Upstream application unavailable.', service: prefix });
      else res.destroy(error);
    });
    req.pipe(upstream);
  };
}

app.use('/employee', proxyTo(employeeHost, employeePort, 'employee'));
app.use('/inventory', proxyTo(inventoryHost, inventoryPort, 'inventory'));

app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }));
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

if (require.main === module) {
  app.listen(gatewayPort, gatewayHost, () => {
    console.log(`Unified gateway listening on http://${gatewayHost}:${gatewayPort}`);
    console.log(`Employee upstream: http://${employeeHost}:${employeePort}`);
    console.log(`Inventory upstream: http://${inventoryHost}:${inventoryPort}`);
  });
}

module.exports = app;
