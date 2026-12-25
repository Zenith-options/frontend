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
    console.error("[sentry] edge error telemetry is OFF in production: SENTRY_DSN is not set (and the NEXT_PUBLIC_SENTRY_DSN fallback is empty).");
    logger.error("sentry edge telemetry disabled in production", fields);
  } else {
    console.warn("[sentry] Sentry DSN is not configured (SENTRY_DSN / NEXT_PUBLIC_SENTRY_DSN is unset); error telemetry is disabled.");
    logger.warn("sentry edge telemetry disabled", fields);
  }
}

if (dsn) {
  Sentry.init({
    dsn,
    release: process.env.SENTRY_RELEASE ?? process.env.VERCEL_GIT_COMMIT_SHA,
    environment: process.env.NEXT_PUBLIC_NETWORK ?? "testnet",
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    beforeSend: scrubEvent,
  });
}
