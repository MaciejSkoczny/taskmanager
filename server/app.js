import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import routes from './routes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Static site: only these files, never server/, specs/ or node_modules/.
  app.get(['/', '/index.html'], (req, res) => res.sendFile(path.join(root, 'index.html')));
  app.get('/docs/api.html', (req, res) => res.sendFile(path.join(root, 'docs', 'api.html')));
  app.use('/css', express.static(path.join(root, 'css')));
  app.use('/js', express.static(path.join(root, 'js')));

  app.get('/api/openapi.yaml', (req, res) => {
    res.type('application/yaml').sendFile(path.join(root, 'server', 'openapi.yaml'));
  });
  app.use('/api', express.json({ limit: '100kb' }), routes);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
    if (err.status && err.status < 500) {
      return res.status(err.status).json({ error: err.message, ...(err.errors ? { errors: err.errors } : {}) });
    }
    if (err.status === 503) return res.status(503).json({ error: 'Database unavailable' });
    console.error(err);
    res.status(500).json({ error: 'Internal error' });
  });
  return app;
}
