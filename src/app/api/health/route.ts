import { NextResponse } from "next/server";
import { env } from "../../../env";

const BACKEND_HEALTH_URL =
  (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8081") + "/api/health";

const TIMEOUT_MS = 2_000;

type DependencyStatus = "ok" | "error" | "unreachable";

interface DependencyReport {
  status: DependencyStatus;
  detail?: string;
}

/**
 * Checks that required configuration values are present without exposing
 * their values (or any secrets) in the response.
 */
function checkConfig(): DependencyReport {
  const missing: string[] = [];
  if (!env.NEXT_PUBLIC_API_URL) missing.push("NEXT_PUBLIC_API_URL");
  if (missing.length > 0) {
    return { status: "error", detail: `Missing config: ${missing.join(", ")}` };
  }
  return { status: "ok" };
}

type CheckStatus = "ok" | "fail";

interface DependencyCheck {
  status: CheckStatus;
  latencyMs: number;
  error?: string;

/**
 * GET /api/health
 *
 * Checks the backend health endpoint and reflects the result to the caller.
 * Returns 200 when the backend is reachable and healthy, 503 otherwise.
* The response body always includes `status`, `backend_status`,
 * `dependencies` (per-dependency status), a per-dependency `checks` object,
 * and, on failure, `error`.
 * Load balancers and Docker HEALTHCHECK use the HTTP status code.
 *
 * Contract: docs/on-call.md — the `/api/health` response is consumed by
 * on-call runbooks; keep the shape stable.
 */
export async function GET() {
  let backendStatus: DependencyStatus = "ok";
  let errorMessage: string | null = null;
  const startedAt = Date.now();
  let backendCheck: DependencyCheck;

  const configReport = checkConfig();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(BACKEND_HEALTH_URL, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
        // Bypass Next.js fetch cache — health checks must always be live.
        cache: "no-store",
      });
    } finally {
      clearTimeout(timer);
    }

    const latencyMs = Date.now() - startedAt;

    if (response.ok) {
      backendStatus = "ok";
const healthy = configReport.status === "ok";
      backendCheck = { status: "ok", latencyMs };
      return NextResponse.json(
        {
          status: healthy ? "ok" : "error",
          backend_status: backendStatus,
          dependencies: {
            backend: { status: backendStatus },
            config: configReport,
          },
          checks: { backend: backendCheck },
          ...(healthy ? {} : { error: configReport.detail ?? "Configuration error" }),
        },
        { status: healthy ? 200 : 503 },
      );
    }

    backendStatus = "error";
    errorMessage = `Backend responded with HTTP ${response.status}`;
    backendCheck = { status: "fail", latencyMs, error: errorMessage };
  } catch (err: unknown) {
    const latencyMs = Date.now() - startedAt;
    backendStatus = "unreachable";
    if (err instanceof Error) {
      errorMessage = err.name === "AbortError"
        ? `Backend health check timed out after ${TIMEOUT_MS} ms`
        : err.message;
    } else {
      errorMessage = "Unknown error reaching backend";
    }
    backendCheck = { status: "fail", latencyMs, error: errorMessage };
  }

  const checks: Record<string, DependencyCheck> = { backend: backendCheck };
  const overallStatus = Object.values(checks).every((c) => c.status === "ok")
    ? "ok"
    : "error";

  return NextResponse.json(
{
      status: overallStatus,
      backend_status: backendStatus,
      dependencies: {
        backend: { status: backendStatus, detail: errorMessage ?? undefined },
        config: configReport,
      },
      checks,
      error: errorMessage,
    },
    { status: 503 },
  );
}
