import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

const dist = fileURLToPath(new URL('./dist/', import.meta.url));
const port = Number(process.env.PORT ?? 4779);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const host = '127.0.0.1';
const origin = `http://${host}:${port}`;
const key = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const fixtures = new Set(['sample-admission.pdf', 'sample-profile.pdf']);
const sessions = new Map();

function json(res, code, data) {
  res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(data));
}
async function smallBody(req) {
  let total = 0;
  let buffers = [];
  for await (const chunk of req) {
    total += chunk.byteLength;
    if (total <= 1024) buffers.push(chunk);
    else buffers = [];
  }
  if (total > 1024) throw new Error('large body');
  return JSON.parse(Buffer.concat(buffers).toString('utf8'));
}
function getSession(id) {
  let sess = sessions.get(id);
  if (!sess) {
    if (sessions.size >= 300) sessions.delete(sessions.keys().next().value);
    sess = new Map();
    sessions.set(id, sess);
  }
  return sess;
}

const server = http.createServer({requestTimeout: 10_000}, async (req, res) => {
  const requestUrl = req.url ?? '';
  if (req.headers.host !== `${host}:${port}` || (req.headers.origin && req.headers.origin !== origin) || req.headers['sec-fetch-site'] === 'cross-site') return json(res,403,{error:'origin'});
  if (requestUrl.startsWith('/api/')) {
    if (req.method === 'POST' && requestUrl === '/api/uploads') {
      if (req.headers.origin !== origin) return json(res,403,{error:'origin'});
      if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) return json(res,415,{error:'json'});
      if (Number(req.headers['content-length'] ?? 0) > 1024) return json(res,413,{error:'too large'});
      try {
        const input = await smallBody(req);
        if (!input || typeof input !== 'object' || Array.isArray(input)) return json(res,400,{error:'payload'});
        const { sessionId, requestId, file, fault } = input;
        if (typeof sessionId !== 'string' || typeof requestId !== 'string' || !key.test(sessionId) || !key.test(requestId) || !fixtures.has(file) || !['none','before','after'].includes(fault) || Object.keys(input).length !== 4) return json(res,400,{error:'payload'});
        if (fault === 'before') return req.socket.destroy();
        const records = getSession(sessionId);
        let receipt = records.get(requestId);
        if (receipt && receipt.file !== file) return json(res,409,{error:'id/file conflict'});
        if (!receipt) {
          if (records.size >= 32) return json(res,429,{error:'session full'});
          receipt = {id:randomUUID(),file,created:new Date().toISOString()};
          records.set(requestId,receipt);
        }
        // The socket closes before any response headers; the Map write above has already happened.
        if (fault === 'after') return req.socket.destroy();
        return json(res,200,{receipt,count:records.size});
      } catch {
        if (!res.destroyed) return json(res,400,{error:'payload'});
      }
      return;
    }
    const match = /^\/api\/uploads\/([^/]+)\/([^/]+)$/.exec(requestUrl);
    if (req.method === 'GET' && match && key.test(match[1]) && key.test(match[2])) {
      const records = sessions.get(match[1]);
      return json(res,200,{receipt:records?.get(match[2]) ?? null,count:records?.size ?? 0});
    }
    return json(res,404,{error:'not found'});
  }
  const asset = /^\/assets\/([\w.-]+\.(?:js|css))$/.exec(requestUrl);
  const target = requestUrl === '/' ? 'index.html' : asset ? `assets/${asset[1]}` : null;
  if (req.method !== 'GET' || !target) return json(res,404,{error:'not found'});
  try {
    const file = await readFile(path.join(dist, target));
    res.writeHead(200, {
      'Content-Type': target.endsWith('.html') ? 'text/html; charset=utf-8' : target.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
      'Cache-Control': 'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
    });
    res.end(file);
  } catch { json(res,404,{error:'build first with npm run build'}); }
});
server.listen(port,host,() => console.log(`Upload Receipt Check: ${origin}`));
