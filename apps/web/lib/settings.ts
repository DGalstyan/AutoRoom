/**
 * Server-only fetch of the public subset of admin-managed settings
 * (`apps/api`'s `GET /settings/public`) — currently `finance.calculator`
 * (drives the real-time `LoanCalculator` on car detail pages: term, rates,
 * down-payment bounds, USD→AMD rate), `localization.locales` (which
 * languages the site offers and which one it opens in — `lib/i18n.ts`'s
 * `getLocale()`), and `features.toggles`'s `maintenanceMode` (the site-wide
 * notice `RootLayout` swaps in). Mirrors `lib/cars.ts`'s never-throws contract: an
 * unreachable API falls back to the same defaults the backend registry ships
 * (`apps/api/src/lib/settings.ts`), so every consumer always gets something
 * reasonable rather than nothing. Next.js dedupes identical `fetch` calls
 * within one request, so both getters hitting the same URL costs one request.
 */

import { cookies } from 'next/headers';
import type { FinanceCalculator } from '@/lib/types/car';
import type { Locale } from '@/lib/i18n';
import type { CustomsRates } from '@/lib/customs';
import type { ImportCostSettings } from '@/lib/importCosts';
import { MAINTENANCE_PREVIEW_COOKIE } from '@/lib/maintenancePreviewCookie';
import { apiBase } from '@/lib/env';

const FINANCE_CALCULATOR_DEFAULTS: FinanceCalculator = {
  termMonths: 60,
  nominalRate: 15.9,
  effectiveRateMin: 17.11,
  effectiveRateMax: 17.19,
  minDownPaymentRatio: 0.1,
  maxDownPaymentRatio: 0.7,
  defaultDownPaymentRatio: 0.2,
  usdToAmd: 360,
  disclaimer: null,
};

export interface LocalizationSettings {
  defaultLocale: Locale;
  enabledLocales: Locale[];
}

const LOCALIZATION_DEFAULTS: LocalizationSettings = {
  defaultLocale: 'hy',
  enabledLocales: ['hy'],
};

interface PublicSettingsResponse {
  'finance.calculator'?: FinanceCalculator;
  'finance.customs'?: CustomsRates;
  'finance.importCosts'?: ImportCostSettings;
  'localization.locales'?: LocalizationSettings;
  'features.toggles'?: { maintenanceMode: boolean };
}

async function fetchPublicSettings(
  options: { fresh?: boolean } = {},
): Promise<PublicSettingsResponse | null> {
  const base = apiBase();

  try {
    // `fresh` skips the Data Cache entirely: a `revalidate` window, even a
    // short one, is stale-while-revalidate — the *first* request after it
    // elapses can still serve the old value, so a visitor could hit the site
    // right after the toggle and still see maintenance (or its absence) for
    // one more load. The Settings screen's own copy promises "Changes apply
    // on the next page load," which only `no-store` actually keeps. This
    // would normally cost static/ISR caching for every page through this
    // layout, but `RootLayout` already calls `cookies()` (via `getLocale()`)
    // on every request, which forces full dynamic rendering site-wide
    // regardless — confirmed by `next build`'s output marking every route
    // `ƒ` (Dynamic) already. So there's no caching left here to lose.
    const res = await fetch(`${base}/settings/public`, {
      ...(options.fresh ? { cache: 'no-store' as const } : { next: { revalidate: 300 } }),
    });
    if (!res.ok) return null;
    return (await res.json()) as PublicSettingsResponse;
  } catch {
    return null;
  }
}

export async function getFinanceCalculatorSettings(): Promise<FinanceCalculator> {
  const data = await fetchPublicSettings();
  return data?.['finance.calculator'] ?? FINANCE_CALCULATOR_DEFAULTS;
}

/** Blank until admin enters them: the site ships no customs figures of its own (see `lib/customs.ts`). */
const CUSTOMS_DEFAULTS: CustomsRates = {
  usdToAmd: null,
  rateSource: null,
  rateDate: null,
  dutyPercent: null,
  vatPercent: null,
  exciseAmdPerCm3: { under3: null, between3And5: null, between5And10: null, over10: null },
  evExempt: false,
};

export async function getCustomsRates(): Promise<{
  rates: CustomsRates;
  fallbackUsdToAmd: number;
}> {
  const data = await fetchPublicSettings();
  return {
    rates: data?.['finance.customs'] ?? CUSTOMS_DEFAULTS,
    fallbackUsdToAmd: (data?.['finance.calculator'] ?? FINANCE_CALCULATOR_DEFAULTS).usdToAmd,
  };
}

/** Blank until admin enters them: the site ships no fee figures of its own (see `lib/importCosts.ts`). */
const IMPORT_COSTS_DEFAULTS: ImportCostSettings = {
  auctionFeeTiers: [],
  transportUsd: { sedan: null, suv: null, pickup: null, hatchback: null, minivan: null },
  insurancePercent: null,
  serviceFeeUsd: null,
  brokerFeeUsd: null,
  paymentSteps: [],
};

export async function getImportCosts(): Promise<ImportCostSettings> {
  const data = await fetchPublicSettings();
  const stored = data?.['finance.importCosts'];
  return stored
    ? {
        ...IMPORT_COSTS_DEFAULTS,
        ...stored,
        transportUsd: { ...IMPORT_COSTS_DEFAULTS.transportUsd, ...stored.transportUsd },
      }
    : IMPORT_COSTS_DEFAULTS;
}

export async function getLocalizationSettings(): Promise<LocalizationSettings> {
  const data = await fetchPublicSettings();
  return data?.['localization.locales'] ?? LOCALIZATION_DEFAULTS;
}

/** Drives `RootLayout`'s site-wide maintenance notice — see its own comment. */
export async function isMaintenanceMode(): Promise<boolean> {
  const data = await fetchPublicSettings({ fresh: true });
  return data?.['features.toggles']?.maintenanceMode ?? false;
}

/** Set by `MaintenanceNotice`'s double-click escape hatch (`MAINTENANCE_PREVIEW_COOKIE`)
 * — a session cookie, not a real access control, so whoever knows the trick
 * can preview the site while `maintenanceMode` stays on for every other visitor. */
export async function hasMaintenancePreview(): Promise<boolean> {
  const store = await cookies();
  return store.get(MAINTENANCE_PREVIEW_COOKIE)?.value === '1';
}
