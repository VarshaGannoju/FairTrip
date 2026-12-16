import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');
const nodeEnv = process.env.NODE_ENV ?? 'development';

if (nodeEnv === 'test') {
  const testEnvPath = path.join(serverRoot, '.env.test');
  if (fs.existsSync(testEnvPath)) {
    dotenv.config({ path: testEnvPath, override: true });
  }
}

dotenv.config({ path: path.join(serverRoot, '.env') });

const jwtSecret =
  process.env.JWT_SECRET ??
  (nodeEnv === 'production' ? '' : 'dev-tripsplit-jwt-secret-key-at-least-32-chars');

if (!jwtSecret || jwtSecret.length < 16) {
  throw new Error('JWT_SECRET must be configured with at least 16 characters');
}

const databaseUrl = process.env.DATABASE_URL ?? '';
if (!databaseUrl && nodeEnv === 'production') {
  throw new Error('DATABASE_URL must be configured');
}

export const env = {
  nodeEnv,
  port: Number(process.env.PORT ?? 4000),
  databaseUrl,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  clientUrls: (process.env.CLIENT_URL ?? 'http://localhost:5173')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean),
  cookieSecure:
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === 'true'
      : nodeEnv === 'production',
  cookieSameSite: (process.env.COOKIE_SAME_SITE ??
    (nodeEnv === 'production' ? 'none' : 'lax')) as 'lax' | 'strict' | 'none'
};
