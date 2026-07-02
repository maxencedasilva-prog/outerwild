const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml',
  '.mp4':  'video/mp4',
  '.wav':  'audio/wav',
  '.mp3':  'audio/mpeg',
};

http.createServer((req, res) => {
  const decodedUrl = decodeURIComponent(req.url);
  const urlPath = decodedUrl === '/' ? '/index.html' : decodedUrl;
  const filePath = path.join(__dirname, urlPath);
  const ext = path.extname(filePath).toLowerCase();

  // Support range requests for media files (mp4, wav, mp3)
  const range = req.headers.range;
  const isMedia = ext === '.mp4' || ext === '.wav' || ext === '.mp3';
  if (range && isMedia) {
    fs.stat(filePath, (err, stats) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found: ' + urlPath);
        return;
      }
      const total = stats.size;
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      const chunksize = (end - start) + 1;

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': MIME[ext] || 'application/octet-stream'
      });

      const stream = fs.createReadStream(filePath, { start, end });
      stream.pipe(res);
    });
    return;
  }

  // Fallback to normal file reading for other requests
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found: ' + urlPath);
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => {
  console.log(`\n  Outer Wilds  →  http://localhost:${PORT}\n`);
});
