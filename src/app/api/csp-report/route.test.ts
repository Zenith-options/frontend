import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const { loggerWarnMock, loggerErrorMock, loggerInfoMock } = vi.hoisted(() => ({
  loggerWarnMock: vi.fn(),
  loggerErrorMock: vi.fn(),
  loggerInfoMock: vi.fn(),
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    warn: loggerWarnMock,
    error: loggerErrorMock,
    info: loggerInfoMock,
    debug: vi.fn(),
  },
}));

import { POST } from './route';

function makeRequest(body: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest('http://localhost/api/csp-report', {
    method: 'POST',
    headers: {
      'content-type': 'application/csp-report',
      ...headers,
    },
    body,
  });
}

describe('POST /api/csp-report', () => {
  beforeEach(() => {
    loggerWarnMock.mockClear();
    loggerErrorMock.mockClear();
    loggerInfoMock.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 204 for a valid CSP report', async () => {
    const validReport = JSON.stringify({
      'csp-report': {
        'document-uri': 'https://example.com/page',
        'violated-directive': 'script-src',
        'effective-directive': 'script-src',
        'original-policy': "default-src 'self'",
        'blocked-uri': 'https://evil.example.com/script.js',
        'source-file': 'https://example.com/page',
        'line-number': 10,
        'column-number': 5,
        'status-code': 200,
      },
    });

    const res = await POST(makeRequest(validReport));

    expect(res.status).toBe(204);
    expect(loggerWarnMock).not.toHaveBeenCalled();
  });

  it('returns 400 and logs a single warning when the body is not valid JSON', async () => {
    const rawBody = '{"csp-report": {"document-uri": "https://example.com/page"';
    const res = await POST(makeRequest(rawBody));

    expect(res.status).toBe(400);
    expect(loggerWarnMock).toHaveBeenCalledTimes(1);

    const warnArgs = loggerWarnMock.mock.calls[0];
    const serialized = JSON.stringify(warnArgs);

    // Warning must include a parse reason but must not leak the raw body or client IP.
    expect(serialized.toLowerCase()).toContain('json');
    expect(serialized).not.toContain('document-uri');
    expect(serialized).not.toContain('example.com');
    expect(serialized).not.toContain('127.0.0.1');
    expect(serialized).not.toContain('::1');
  });

  it('returns 400 and logs a single warning when the body does not match the CSP report shape', async () => {
    const wrongShape = JSON.stringify({ foo: 'bar' });
    const res = await POST(makeRequest(wrongShape));

    expect(res.status).toBe(400);
    expect(loggerWarnMock).toHaveBeenCalledTimes(1);

    const warnArgs = loggerWarnMock.mock.calls[0];
    const serialized = JSON.stringify(warnArgs);

    expect(serialized).not.toContain('foo');
    expect(serialized).not.toContain('bar');
    expect(serialized).not.toContain('127.0.0.1');
    expect(serialized).not.toContain('::1');
  });
});