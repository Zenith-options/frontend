import * as Sentry from "@sentry/nextjs";
import { scrubEvent } from "./src/lib/scrubber";
import { logger } from "./src/lib/logger";

const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;

if (!dsn) {
  const fields = {
    missingVars: "SENTRY_DSN, NEXT_PUBLIC_SENTRY_DSN",
    environment: process.env.NODE_ENV,
    telemetry: "disabled",
  };
  if (process.env.NODE_ENV === "production") {
    // Production with no DSN is a deployment misconfiguration: server errors
    // vanish with no monitoring. Surface it at error level (structured log +
    // stderr) so deploy checks and log-based alerts can catch it (#675).
    const msg = "[sentry] server error telemetry is OFF in production: SENTRY_DSN is not set (and the NEXT_PUBLIC_SENTRY_DSN fallback is empty)";
    console.error(msg);
    logger.error("sentry server telemetry disabled in production", fields);
  } else {
    console.warn("[sentry] SENTRY_DSN is not set (and NEXT_PUBLIC_SENTRY_DSN fallback is empty); server error telemetry is disabled.");
    logger.warn("sentry server telemetry disabled", fields);
  }
}

if (dsn) {
  Sentry.init({
    dsn,

    release: process.env.SENTRY_RELEASE ?? process.env.VERCEL_GIT_COMMIT_SHA,
    environment: process.env.NEXT_PUBLIC_NETWORK ?? "testnet",

    // Lower trace rate on the server — API routes are called frequently.
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,

    beforeSend: scrubEvent,
    beforeSendTransaction: (event) => scrubEvent(event as Parameters<typeof scrubEvent>[0]),
  });
}
