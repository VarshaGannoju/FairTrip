import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testEnvPath = path.resolve(__dirname, '../../.env.test');

if (fs.existsSync(testEnvPath)) {
  dotenv.config({ path: testEnvPath, override: true });
} else {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

export function assertSafeTestDatabaseUrl(
  dbUrl: string = process.env.DATABASE_URL ?? ''
): void {
  if (!dbUrl) {
    throw new Error(
      'API tests refused to run: DATABASE_URL is not set. Configure server/.env.test with a dedicated test PostgreSQL database.'
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(dbUrl);
  } catch {
    throw new Error('API tests refused to run: DATABASE_URL is not a valid URL.');
  }

  const dbName = parsed.pathname.replace(/^\//, '').toLowerCase();
  const host = parsed.hostname.toLowerCase();

  if (!dbName.includes('test') && !host.includes('test')) {
    throw new Error(
      `API tests refused to run: database "${dbName}" does not clearly indicate a test database (must contain "test" in database name or host) so demo/production data cannot be wiped.`
    );
  }
}

if (process.env.VITEST_POOL_ID !== undefined && !process.env.DATABASE_URL) {
  // Handled by assertSafeTestDatabaseUrl when API tests import helpers
}
