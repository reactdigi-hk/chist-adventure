import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const root = process.cwd();
const port = Number(process.env.PORT || 3000);

const healthHandler = require(path.join(root, 'api/health.js'));
const progressHandler = require(path.join(root, 'api/progress.js'));
const ttsHandler = require(path.join(root, 'api/tts.js'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.sql': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg'
};

function wrapRes(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (obj) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
  };
  res.send = (buf) => {
    res.end(buf);
  };
  return res;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${port}`);
  req.query = Object.fromEntries(urlObj.searchParams.entries());
  wrapRes(res);

  if (urlObj.pathname === '/api/health') return healthHandler(req, res);
  if (urlObj.pathname === '/api/progress') return progressHandler(req, res);
  if (urlObj.pathname === '/api/tts') return ttsHandler(req, res);

  const relPath = urlObj.pathname === '/' ? '/index.html' : urlObj.pathname;
  const fullPath = path.join(root, path.normalize(relPath).replace(/^(\.\.[/\\])+/, ''));
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.statusCode = 404;
    res.end('Not Found');
    return;
  }
  const ext = path.extname(fullPath);
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(port, () => {
  console.log(`chist-adventure dev server running at http://localhost:${port}`);
});
