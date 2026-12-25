import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { isLocale, locales, routing } from "../../i18n/routing";
import { Fraunces, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import "../globals.css";
import { PwaShell } from "../../components/PwaShell";
import { StoreHydrator } from "../../components/StoreHydrator";
import { BackendDataProvider } from "../../lib/context/BackendDataContext";
import { SessionBanner } from "../../components/SessionBanner";
import { Toaster } from "../../components/toast/Toaster";
import { ContractErrorOverlay } from "../../components/ContractErrorOverlay";
import { QueryProvider } from "../../components/QueryProvider";
import { SpotFeedProvider } from "../../lib/context/SpotFeedContext";
import { NetworkMismatchBanner } from "../../components/NetworkMismatchBanner";
import { SorobanEventBridge } from "../../components/SorobanEventBridge";
import { CommandLayer } from "../../components/command/CommandLayer";
import { TransactionTracker } from "../../components/TransactionTracker";
import { FlagsProvider, resolveAllFlags } from "../../lib/flags";
import { fetchRemoteConfig } from "../../lib/flags/fetchRemoteConfig";
import { A11yRoot } from "../../components/a11y/A11yRoot";
import { THEME_INIT_SCRIPT } from "../../lib/theme";

const fraunces = Fraunces({
  subsets: ["latin"], weight: ["400","500","600","700"],
  variable: "--font-fraunces", display: "swap",
});
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"], weight: ["400","500","600","700"],
  variable: "--font-plex-sans", display: "swap",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"], weight: ["400","500","600","700"],
  variable: "--font-jetbrains-mono", display: "swap",
});

type LayoutParams = { params: Promise<{ locale: string }> };

const localePath = (locale: string) => (locale === routing.defaultLocale ? "/" : `/${locale}`);

// Deep-merge the active locale catalogue over the English one so any key
// missing from the active locale falls back to English instead of rendering
// the raw key. Merged once per locale and cached, not per render.
const mergedMessagesCache = new Map<string, Record<string, unknown>>();

function mergeMessages(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const baseValue = result[key];
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      baseValue &&
      typeof baseValue === "object" &&
      !Array.isArray(baseValue)
    ) {
      result[key] = mergeMessages(
        baseValue as Record<string, unknown>,
        value as Record<string, unknown>,
      );
    } else {
      result[key] = value;
    }
  }
  return result;
}

async function getMergedMessages(locale: string): Promise<Record<string, unknown>> {
  const cached = mergedMessagesCache.get(locale);
  if (cached) return cached;

  const active = (await getMessages()) as Record<string, unknown>;
  let merged = active;
  if (locale !== routing.defaultLocale) {
    const english = (await getMessages({ locale: routing.defaultLocale })) as Record<string, unknown>;
    merged = mergeMessages(english, active);
  }
  mergedMessagesCache.set(locale, merged);
  return merged;
}

export async function generateMetadata({ params }: LayoutParams): Promise<Metadata> {
  const { locale } = await params;
  // generateMetadata runs before the layout body, so it must reject unknown locales too.
  if (!isLocale(locale)) notFound();
  const t = await getTranslations({ locale, namespace: "metadata" });
  return {
    title: t("title"),
    description: t("description"),
    manifest: "/manifest.webmanifest",
    keywords: ["options", "calls", "puts", "derivatives", "stellar", "soroban", "defi", "black-scholes"],
    // hreflang for the locale roots. Every page also gets per-URL
    // `Link: <…>; rel="alternate"; hreflang=…` headers from the next-intl
    // middleware (routing.alternateLinks).
    alternates: {
      canonical: localePath(locale),
      languages: {
        ...Object.fromEntries(locales.map((l) => [l, localePath(l)])),
        "x-default": "/",
      },
    },
    openGraph: { locale },
  };
}

// viewportFit: "cover" is what makes env(safe-area-inset-*) non-zero on iOS —
// required for the bottom sheet / bottom status bar to clear the home
// indicator. Pinch-zoom is deliberately left enabled (accessibility).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#14130F",
};

export default async function LocaleLayout({ children, params }: { children: React.ReactNode } & LayoutParams) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  // All namespaces go to the client provider for now. Per-route splitting
  // (pick() per layout) is noted as a follow-up in docs/i18n.md.
  const messages = await getMergedMessages(locale);

  // Per-request CSP nonce from src/middleware.ts (#117). Next applies it to
  // its own scripts automatically. Pass `nonce` to any <Script> added here.
  // Reading headers() is what opts every page into dynamic rendering, which
  // a nonce needs: a prerendered page would carry a stale nonce and its
  // scripts would be blocked (see docs/security-headers.md).
  const nonce = (await headers()).get("x-nonce");
  if (!nonce && process.env.NODE_ENV === "production") {
    console.warn("[csp] no x-nonce request header — is src/middleware.ts running for this route?");
  }

  // Flags are resolved here so SSR and the first client render agree; the
  // provider swaps to live resolution after hydration.
  const remoteConfig = await fetchRemoteConfig();
  const initialFlags = resolveAllFlags({ remoteConfig, allowQueryOverride: false });

  return (
    // suppressHydrationWarning: the theme script below sets data-theme on <html>
    // before React hydrates, so the attribute differs from the server markup.
    <html lang={locale} className={`${fraunces.variable} ${plexSans.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body>
        <script nonce={nonce ?? undefined} dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-black focus:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        >
          Skip to main content
        </a>
        <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
          <FlagsProvider initialFlags={initialFlags} initialRemoteConfig={remoteConfig}>
            <A11yRoot />
            <StoreHydrator />
            <Toaster />
            <SessionBanner />
            <ContractErrorOverlay />
            <QueryProvider>
              <SpotFeedProvider>
                <BackendDataProvider>
                  <NetworkMismatchBanner />
                  <SorobanEventBridge>
                    <CommandLayer>
                      <main id="main-content" role="main" tabIndex={-1}>
                        {children}
                      </main>
                    </CommandLayer>
                  </SorobanEventBridge>
                </BackendDataProvider>
                <PwaShell />
              </SpotFeedProvider>
            </QueryProvider>
            <TransactionTracker />
          </FlagsProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
