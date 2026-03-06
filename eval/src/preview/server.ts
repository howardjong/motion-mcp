import { createServer } from 'http';
import { readFileSync } from 'fs';
import { join, resolve, extname } from 'path';
import { generateGalleryHtml } from './gallery.ts';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.json': 'application/json',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.png': 'image/png',
};

export function startServer(options: { port: number; outputDir: string; open: boolean }) {
  const { port, outputDir, open } = options;
  const absOutputDir = resolve(outputDir);
  const galleryHtml = generateGalleryHtml();

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://localhost:${port}`);
    const pathname = url.pathname;

    // Gallery page
    if (pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(galleryHtml);
      return;
    }

    // Results API
    if (pathname === '/api/results') {
      try {
        const data = readFileSync(join(absOutputDir, 'reports', 'results.json'), 'utf-8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(data);
      } catch {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'results.json not found. Run eval first.' }));
      }
      return;
    }

    // Serve generated HTML files: /generations/{filename}
    if (pathname.startsWith('/generations/')) {
      const relative = pathname.slice('/generations/'.length);
      const filePath = resolve(join(absOutputDir, 'generations', relative));

      // Path traversal protection
      if (!filePath.startsWith(resolve(join(absOutputDir, 'generations')))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      try {
        const content = readFileSync(filePath);
        const mime = MIME_TYPES[extname(filePath)] ?? 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime });
        res.end(content);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });

  server.listen(port, () => {
    const url = `http://localhost:${port}`;
    console.log(`Preview server running at ${url}`);

    if (open) {
      import('child_process').then(({ exec }) => {
        exec(`open ${url}`);
      });
    }
  });
}
