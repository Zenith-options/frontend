import * as Sentry from "@sentry/nextjs";
import { scrubEvent } from "./src/lib/scrubber";

const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;

if (!dsn) {
  console.warn(
    "[sentry] Sentry DSN is not configured (SENTRY_DSN / NEXT_PUBLIC_SENTRY_DSN is unset); error telemetry is disabled.",
  );
}

Sentry.init({
  dsn,
  release: process.env.SENTRY_RELEASE ?? process.env.VERCEL_GIT_COMMIT_SHA,
  environment: process.env.NEXT_PUBLIC_NETWORK ?? "testnet",
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  beforeSend: scrubEvent,
});