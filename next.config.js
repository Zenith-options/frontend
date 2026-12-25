// next-intl (#116): points the plugin at the per-request i18n config.
const createNextIntlPlugin = require("next-intl/plugin");
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// @next/mdx: allow .md/.mdx pages alongside the standard extensions.
const withMDX = require("@next/mdx")({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: [],
    rehypePlugins: [],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  swcMinify: true,

  // Support MDX/Markdown pages in addition to the default extensions.
  pageExtensions: ["js", "jsx", "ts", "tsx", "md", "mdx"],

  // Don't advertise the framework.
  poweredByHeader: false,

  // Lint and type-checking run as dedicated CI jobs (lint + typecheck in
  // ci.yml) so we disable them during `next build` to avoid double-running
  // them — and to prevent ESLint from blocking the build artifact from being
  // produced when lint errors exist (the lint job is the gate, not the build).
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },

  // Next.js 15: fetch is no longer cached by default (changed from force-cache
  // to no-store). The app uses the client-side fetch wrapper in
  // src/lib/api/client.ts which always runs in the browser, so this doesn't
  // affect existing behaviour — but new server components should opt-in to
  // caching explicitly rather than relying on defaults.
  //
  // Reference: https://nextjs.org/docs/app/building-your-application/caching

  // Expose a small set of build-time defaults that can be overridden at
  // runtime via /api/runtime-config.  Any NEXT_PUBLIC_* var baked in here
  // is just a fallback; the client SDK always fetches the live values first.
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8081",
    NEXT_PUBLIC_ENVIRONMENT: process.env.NEXT_PUBLIC_ENVIRONMENT || 'production',
    NEXT_PUBLIC_IS_PREVIEW: process.env.NEXT_PUBLIC_IS_PREVIEW || 'false',
    NEXT_PUBLIC_PR_NUMBER: process.env.NEXT_PUBLIC_PR_NUMBER || '',
    NEXT_PUBLIC_COMMIT_SHA: process.env.NEXT_PUBLIC_COMMIT_SHA || '',
  },

  // Tell webpack/Next to tree-shake named exports instead of pulling in
  // the whole package barrel for these dependencies.
  experimental: {
    optimizePackageImports: ["@stellar/freighter-api"],
  },

  // CSP and the per-request security headers are set in src/middleware.ts
  // (#117). Hashed static assets skip the middleware, so they get the
  // static subset here.
  async headers() {
    const headers = [
      {
        source: "/_next/static/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ],
      },
    ];

    // Add noindex robots header for preview deployments
    if (process.env.NEXT_PUBLIC_IS_PREVIEW === 'true') {
      headers.push({
        source: '/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow',
          },
        ],
      });
    }

    return headers;
  },

  // Redirects configuration
  async redirects() {
    return [];
  },

  // Rewrites configuration
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: [],
    };
  },

  webpack: (config, { isServer }) => {
    // @stellar/stellar-sdk pulls in sodium-native (a Node.js native addon)
    // for Ed25519 signing in server environments. It's not needed in the
    // browser — the SDK falls back to WebCrypto/TweetNaCl automatically.
    if (isServer) {
      config.externals = [...(config.externals ?? []), "sodium-native"];
    } else {
      config.resolve = config.resolve ?? {};
      config.resolve.fallback = {
        ...(config.resolve.fallback ?? {}),
        "sodium-native": false,
      };
      // Disable webpack's worker chunk loading in client builds.
      config.output = {
        ...(config.output ?? {}),
        workerChunkLoading: false,
      };
    }
    return config;
  },
};

// Dev-only backend reachability probe (#622): warn once at startup when the
// configured backend is unreachable so newcomers see a clear hint instead of
// an opaque BFF error on the first data fetch. Never runs in production.
if (process.env.NODE_ENV !== "production") {
  const backendUrl =
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8081";
  let port = "8081";
  try {
    const parsed = new URL(backendUrl);
    port = parsed.port || (parsed.protocol === "https:" ? "443" : "80");
  } catch {
    // Malformed URL — fall back to the default port in the message.
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  fetch(backendUrl, { method: "HEAD", signal: controller.signal })
    .catch(() => {
      console.warn(
        `[dev] Backend not reachable at ${backendUrl} — start the backend on port ${port}`
      );
    })
    .finally(() => clearTimeout(timer));
}

// Sentry is optional: wrap only when the SDK is installed.
let exported = withMDX(withNextIntl(nextConfig));
try {
  const { withSentryConfig } = require("@sentry/nextjs");
  exported = withSentryConfig(exported, {
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    authToken: process.env.SENTRY_AUTH_TOKEN,
    silent: true,
    hideSourceMaps: true,
    disableLogger: true,
    // Same-origin tunnel keeps Sentry inside connect-src 'self'.
    tunnelRoute: "/api/sentry-tunnel",
    autoInstrumentServerFunctions: false,
    autoInstrumentMiddleware: false,
  });
} catch {
  // @sentry/nextjs not installed.
}

module.exports = exported;
