import 'dotenv/config'; // must be first: other modules read process.env at import time
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import dotenv from 'dotenv';
import sequelize from './config/database.js';
import apiRoutes from './routes/api.js';
import { addMissingColumns } from './config/migrate.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// The frontend can live on a different domain from this API. Allowed frontend origins come from
// CLIENT_URL (comma-separated). A leading "*." in the host allows any subdomain, e.g.
//   CLIENT_URL=https://shikhar360.com,https://www.shikhar360.com,https://*.shikhar360.com
const isProd = process.env.NODE_ENV === 'production';
const originRules = (process.env.CLIENT_URL || (isProd ? '' : 'http://localhost:5173,http://127.0.0.1:5173'))
  .split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);

const originAllowed = (origin) => {
  const clean = origin.replace(/\/+$/, '');
  return originRules.some((rule) => {
    if (!rule.includes('*')) return rule === clean;
    // "https://*.example.com" -> ^https://[^.]+(\.[^.]+)*\.example\.com$
    const escaped = rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace('*', '[a-z0-9-]+(?:\\.[a-z0-9-]+)*');
    return new RegExp(`^${escaped}$`, 'i').test(clean);
  });
};

if (isProd && originRules.length === 0) {
  console.warn('⚠️  CLIENT_URL is not set: browsers on other domains will be blocked by CORS.');
}

// Behind a hosting proxy / load balancer the real client IP is in X-Forwarded-For.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
else if (isProd) app.set('trust proxy', 1);

// Request log (set LOG_REQUESTS=false to silence)
if (process.env.LOG_REQUESTS !== 'false') {
  app.use((req, res, next) => {
    console.log(`📡 ${req.method} ${req.path} (Origin: ${req.headers.origin || 'none'})`);
    next();
  });
}

app.use(cors({
  origin: (origin, callback) => callback(null, !origin || originAllowed(origin)),
  credentials: true
}));

// Document uploads arrive as base64 JSON (max file 5MB -> ~7MB encoded). Only that route gets the larger
// body limit; the parser marks the request as parsed so the default 100kb parser below skips it.
app.use('/api/applications/:id/documents', express.json({ limit: '8mb' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan('dev'));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), platform: 'Shikhar360 Backend' });
});

// API routes
app.use('/api', apiRoutes);

// Error handler
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    ...(process.env.NODE_ENV === 'production' ? {} : { error: err.message })
  });
});

const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connected successfully.');
    // Sync models — plain sync only creates missing tables, it never alters
    // existing ones. `alter: true` on SQLite recreates/copies tables on every
    // restart and has been observed to silently drop rows in join tables
    // (e.g. UserRoles), which breaks role-based login after a restart.
    await sequelize.sync();
    await addMissingColumns(sequelize);
    console.log('✅ Database tables synchronized.');

    app.listen(PORT, () => {
      console.log(`🚀 Shikhar360 Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('❌ Database connection failure:', error);
  }
};

startServer();
