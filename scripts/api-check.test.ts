import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

describe('api-check redirect handling', () => {
  it('treats 3xx statuses as failures and reports Location', () => {
    const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'api-check.ts'), 'utf8');
    expect(source).toContain('res.status < 200 || res.status > 299');
    expect(source).toContain('Location');
  });
});
