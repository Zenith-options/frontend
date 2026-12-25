#!/usr/bin/env node
// Preflight check for `npm run dev`: warns (never blocks) when the backend
// expected by the BFF proxy is unreachable.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DEFAULT_BACKEND_URL = 'http://localhost:8081';

function loadEnvFile(file) {
  if (!existsSync(file)) return {};
  const out = {};
  for (const rawLine of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const root = process.cwd();
const fileEnv = {
  ...loadEnvFile(resolve(root, '.env')),
  ...loadEnvFile(resolve(root, '.env.local')),
};

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  fileEnv.NEXT_PUBLIC_BACKEND_URL ||
  fileEnv.NEXT_PUBLIC_API_URL ||
  DEFAULT_BACKEND_URL;

const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 1500);

try {
  const res = await fetch(backendUrl, { signal: controller.signal });
  // Any HTTP response means something is listening; only network errors warn.
  void res;
} catch {
  console.warn(
    `[dev] Backend not reachable at ${backendUrl} — start the backend (default port 8081) or the BFF proxy will fail.`
  );
} finally {
  clearTimeout(timeout);
}
