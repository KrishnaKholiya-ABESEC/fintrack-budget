/**
 * Zero-dependency local HTTP static file server for previewing FinTrack.
 * Usage: node scripts/serve.js [--port 4173]
 */

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
});

function parsePort(argv) {
  const portFlagIdx = argv.indexOf('--port');
  if (portFlagIdx !== -1 && argv[portFlagIdx + 1]) {
    const parsed = Number(argv[portFlagIdx + 1]);
    if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) return parsed;
  }
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort > 0 && envPort < 65536) return envPort;
  return 4173;
}

function resolveSafePath(requestUrl) {
  const urlPath = (requestUrl || '/').split('?')[0];
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }

  // Reject explicit traversal segments and hidden dotfiles (e.g., .git, .env)
  const rawSegments = decoded.split('/');
  if (rawSegments.some((seg) => seg === '..' || (seg.startsWith('.') && seg !== '.'))) {
    return null;
  }

  const normalized = path.posix.normalize(decoded);
  if (normalized.split('/').some((seg) => seg.startsWith('.') && seg !== '.')) {
    return null;
  }

  const relative = normalized === '/' ? 'index.html' : normalized.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT_DIR, relative);

  // Prevent path traversal outside the project root
  if (fullPath !== ROOT_DIR && !fullPath.startsWith(ROOT_DIR + path.sep)) {
    return null;
  }
  return fullPath;
}

const port = parsePort(process.argv.slice(2));

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const filePath = resolveSafePath(req.url);
  if (!filePath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const content = await fs.readFile(filePath);
    res.end(content);
  } catch (err) {
    const status = err && err.code === 'ENOENT' ? 404 : 500;
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(status === 404 ? 'Not Found' : 'Internal Server Error');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`FinTrack running at http://127.0.0.1:${port}`);
});

export default server;
