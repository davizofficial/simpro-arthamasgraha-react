import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { swaggerSpec } from './swagger.js';
import { createActivityHelpers } from './context.js';
import { createAuthenticate } from './security/auth.js';
import { createPolicyMiddleware } from './security/policy.js';
import { bindIdentity, validateBody } from './security/validation.js';

import registerSystem from './routes/system.js';
import registerAuth from './routes/auth.js';
import registerUsers from './routes/users.js';
import registerDashboard from './routes/dashboard.js';
import registerProjects from './routes/projects.js';
import registerClients from './routes/clients.js';
import registerSurveys from './routes/surveys.js';
import registerProgress from './routes/progress.js';
import registerMaterials from './routes/materials.js';
import registerMaterialRequests from './routes/materialRequests.js';
import registerEquipments from './routes/equipments.js';
import registerFinance from './routes/finance.js';
import registerDocuments from './routes/documents.js';
import registerReports from './routes/reports.js';
import registerActivity from './routes/activity.js';
import registerAi from './routes/ai.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function isOriginAllowed(origin, req) {
  if (!origin) return true;
  if (config.corsOrigins.includes(origin)) return true;
  const host = req?.headers?.['x-forwarded-host'] || req?.headers?.host;
  if (host && (origin === `https://${host}` || origin === `http://${host}`)) return true;
  if (process.env.VERCEL_URL && origin === `https://${process.env.VERCEL_URL}`) return true;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL && origin === `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) {
    return true;
  }
  return false;
}

const SWAGGER_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SIMPRO API Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: '/api-docs.json',
        dom_id: '#swagger-ui',
      });
    };
  </script>
</body>
</html>`;

export function createApp(db, options = {}) {
  const app = express();
  const helpers = createActivityHelpers(db);
  const deps = { db, ...helpers, ...(options.aiClient !== undefined ? { aiClient: options.aiClient } : {}) };

  app.disable('x-powered-by');
  app.use(compression());
  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );
  app.use((req, res, next) =>
    cors({
      origin: (origin, cb) => cb(null, isOriginAllowed(origin, req)),
      credentials: true,
    })(req, res, next)
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (!SAFE_METHODS.has(req.method) && !isOriginAllowed(origin, req)) {
      return res.status(403).json({ success: false, error: 'Origin tidak diizinkan' });
    }
    next();
  });

  if (config.simulatedLatencyMs > 0) {
    app.use((_req, _res, next) => setTimeout(next, config.simulatedLatencyMs));
  }

  app.use((req, res, next) => {
    const original = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 500 && body && body.error) {
        console.error(`[SIMPRO] ${req.method} ${req.originalUrl} -> ${body.error}`);
        return original({ success: false, error: 'Terjadi kesalahan pada server. Silakan coba lagi.' });
      }
      return original(body);
    };
    next();
  });

  app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));
  app.get(['/api-docs', '/api-docs/'], (_req, res) => res.type('html').send(SWAGGER_HTML));

  const authenticate = createAuthenticate(db, helpers.getUserPermissions);
  app.use('/api', createPolicyMiddleware(authenticate), validateBody, bindIdentity);

  [
    registerSystem,
    registerAuth,
    registerUsers,
    registerDashboard,
    registerProjects,
    registerClients,
    registerSurveys,
    registerProgress,
    registerMaterials,
    registerMaterialRequests,
    registerEquipments,
    registerFinance,
    registerDocuments,
    registerReports,
    registerActivity,
    registerAi,
  ].forEach((register) => register(app, deps));

  app.use('/api', (_req, res) => res.status(404).json({ success: false, error: 'Endpoint tidak ditemukan' }));

  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, error: 'Format JSON tidak valid' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ success: false, error: 'Payload terlalu besar' });
    }
    console.error('[SIMPRO] Galat tak tertangani:', err);
    res.status(500).json({ success: false, error: 'Terjadi kesalahan pada server. Silakan coba lagi.' });
  });

  return app;
}
