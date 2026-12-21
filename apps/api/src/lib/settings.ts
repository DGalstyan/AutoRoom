import { SettingGroup } from '@prisma/client';
import { z } from 'zod';
import { prisma } from './prisma';
import { buildMessengerLinks, parseMessenger, type Messenger } from '../client/messengers';

/**
 * The settings registry — `references/admin.md` A3.
 *
 * Every setting is declared once here with its group, its zod schema and its
 * defaults. That single declaration is what makes the rest work: writes are
 * validated against the schema rather than trusted, reads merge the stored row
 * over the defaults so a partially-written row can never surface an `undefined`
 * where a boolean was expected, and the admin UI can render a form from the
 * same source the server enforces.
 *
 * `isPublic` marks what `GET /settings/public` may expose. It is opt-in per
 * key, not opt-out, so a setting added later is private until someone decides
 * otherwise — the failure mode of the other default is leaking configuration.
 */

const hexColour = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a 6-digit hex colour, e.g. #E4002B');

/** Empty strings from a form field mean "not set", not an invalid URL. */
const optionalUrl = z
  .union([z.string().url('Must be a full URL, e.g. https://example.com'), z.literal(''), z.null()])
  .transform((value) => (value === '' ? null : value))
  .nullable();

const optionalText = z
  .union([z.string().max(400), z.null()])
  .transform((value) => (value === '' ? null : value))
  .nullable();

const brandingIdentity = z.object({
  brandName: z.string().trim().min(1, 'Brand name is required').max(80),
  logoLightUrl: optionalUrl,
  logoDarkUrl: optionalUrl,
  faviconUrl: optionalUrl,
});

const brandingTheme = z.object({
  accent: hexColour,
  accentHover: hexColour,
  bg: hexColour,
  surface: hexColour,
  surfaceLight: hexColour,
  paper: hexColour,
  ink: hexColour,
  muted: hexColour,
  lineDark: hexColour,
  lineLight: hexColour,
  success: hexColour,
  warn: hexColour,
  info: hexColour,
});

const brandingTypography = z.object({
  display: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(80),
  /** Sora and Inter carry no Armenian glyphs; this is the fallback that does. */
  armenian: z.string().trim().min(1).max(80),
});

const contactsGeneral = z.object({
  phones: z.array(z.string().trim().min(1).max(40)).max(20),
  email: z
    .union([z.string().email(), z.literal(''), z.null()])
    .transform((v) => (v === '' ? null : v)),
  workingHours: optionalText,
  /** The dealers/B2B line behind «Խոսել մեր մասնագետի հետ» on /partners; blank hides that button. */
  b2bPhone: z
    .union([z.string().trim().min(5).max(40), z.literal(''), z.null()])
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .default(null),
});

/** One SEO field in each site language. Blank means the site's built-in text is used. */
const localizedSeoText = (max: number) => {
  const text = z
    .union([z.string().trim().max(max), z.null()])
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .default(null);
  return z.object({ hy: text, en: text, ru: text });
};

/** An extra `<meta name content>` tag, e.g. a search console verification code. */
const metaTag = z.object({
  name: z
    .string()
    .trim()
    .max(80)
    .regex(/^[A-Za-z][\w:.-]*$/, 'Letters, digits and - _ . : only')
    .refine((name) => !/^(title|description|keywords|viewport|og:.*|twitter:.*)$/i.test(name), {
      message: 'The site already sets this tag',
    }),
  content: z.string().trim().min(1, 'Value is required').max(500),
});

const seoSite = z.object({
  title: localizedSeoText(120),
  description: localizedSeoText(320),
  keywords: localizedSeoText(400),
  tags: z.array(metaTag).max(20).default([]),
});

const homeMapLocations = z.object({
  locations: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'Name is required').max(60),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      }),
    )
    .max(20),
});

/**
 * A social link must open AutoRoom's own page: the right site, and a path (a bare `instagram.com`
 * would send visitors to the site's home page, not to AutoRoom).
 */
const socialProfileUrl = (host: RegExp, site: string) =>
  optionalUrl.refine(
    (value) => {
      if (value === null) return true;
      const url = new URL(value);
      return host.test(url.hostname) && url.pathname.replace(/\/+$/, '') !== '';
    },
    {
      message: `Enter the link to AutoRoom's ${site} page, e.g. https://${site.toLowerCase()}.com/autoroom`,
    },
  );

const contactsSocial = z.object({
  facebook: socialProfileUrl(/(^|\.)(facebook|fb)\.com$/i, 'Facebook'),
  instagram: socialProfileUrl(/(^|\.)instagram\.com$/i, 'Instagram'),
  tiktok: socialProfileUrl(/(^|\.)tiktok\.com$/i, 'TikTok'),
  linkedin: socialProfileUrl(/(^|\.)linkedin\.com$/i, 'LinkedIn'),
  // Added after launch: rows saved earlier lack these keys, so a missing one reads as "not set".
  pinterest: socialProfileUrl(/(^|\.)pinterest\.[a-z.]+$/i, 'Pinterest').default(null),
  youtube: socialProfileUrl(/(^|\.)(youtube\.com|youtu\.be)$/i, 'YouTube').default(null),
});

/**
 * A messenger handle is parsed strictly and stored in canonical form (digits
 * for WhatsApp/Viber, a bare username for Telegram) so that only a handle that
 * can form a working deep link is ever saved — see `client/messengers.ts`.
 * Blank means "not set" and hides the link.
 */
const messengerHandle = (messenger: Messenger) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((value, ctx) => {
      if (value === null || value === undefined || value.trim() === '') return null;
      const parsed = parseMessenger(messenger, value);
      if (!parsed.ok) {
        ctx.addIssue({ code: 'custom', message: parsed.message });
        return z.NEVER;
      }
      return parsed.value;
    });

const contactsMessengers = z.object({
  whatsapp: messengerHandle('whatsapp'),
  viber: messengerHandle('viber'),
  telegram: messengerHandle('telegram'),
});

const financeCalculator = z.object({
  termMonths: z.number().int().min(1).max(120),
  nominalRate: z.number().min(0).max(100),
  effectiveRateMin: z.number().min(0).max(100),
  effectiveRateMax: z.number().min(0).max(100),
  minDownPaymentRatio: z.number().min(0).max(1),
  maxDownPaymentRatio: z.number().min(0).max(1),
  defaultDownPaymentRatio: z.number().min(0).max(1),
  usdToAmd: z.number().positive().max(100_000),
  disclaimer: optionalText,
  /** The small print in the other site languages; `disclaimer` itself is the Armenian text. */
  disclaimerTranslations: z.object({ en: optionalText, ru: optionalText }).optional(),
});

const percentOrNull = z.number().min(0).max(100).nullable();
const amountOrNull = z.number().min(0).max(1_000_000).nullable();

/**
 * Customs rates for the USA calculator. Left blank until staff enter them from the current
 * legal tariff: the site deliberately ships no duty figures of its own, because they are
 * legally binding and change. While a rate is blank the calculator shows what it can work out
 * and hands the rest to a specialist.
 */
const financeCustoms = z.object({
  /** Override of `finance.calculator.usdToAmd` just for customs (e.g. the customs authority's rate). */
  usdToAmd: z.number().positive().max(100_000).nullable(),
  /** Where the rate comes from, shown to visitors, e.g. "ՀՀ ԿԲ" / "State Revenue Committee". */
  rateSource: z.string().trim().max(120).nullable(),
  /** The day the rate applies, `YYYY-MM-DD`. */
  rateDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .nullable(),
  dutyPercent: percentOrNull,
  vatPercent: percentOrNull,
  /** Excise in AMD per cm³ of engine volume, by vehicle age band. */
  exciseAmdPerCm3: z.object({
    under3: amountOrNull,
    between3And5: amountOrNull,
    between5And10: amountOrNull,
    over10: amountOrNull,
  }),
  /** Electric vehicles pay no duty or excise (VAT still applies). */
  evExempt: z.boolean(),
});

const usdOrNull = z.number().min(0).max(1_000_000).nullable();
const vehicleTypeKey = z.enum(['sedan', 'suv', 'pickup', 'hatchback', 'minivan']);

/**
 * The fees on top of the car's price and customs, for the import calculator. Like the customs
 * rates, none are built in: a blank figure makes that line read "to be confirmed" on the site.
 */
const financeImportCosts = z.object({
  /** Auction fee by car price, in order: the first tier whose limit covers the price applies. */
  auctionFeeTiers: z
    .array(
      z.object({
        upToUsd: z.number().positive().max(10_000_000).nullable(),
        feeUsd: z.number().min(0).max(100_000),
      }),
    )
    .max(20),
  /** Delivery to the port of entry, by vehicle type. */
  transportUsd: z.object(
    Object.fromEntries(vehicleTypeKey.options.map((key) => [key, usdOrNull])) as Record<
      z.infer<typeof vehicleTypeKey>,
      typeof usdOrNull
    >,
  ),
  /** Percent of the car's price. */
  insurancePercent: z.number().min(0).max(100).nullable(),
  serviceFeeUsd: usdOrNull,
  brokerFeeUsd: usdOrNull,
  /** "When to pay what", shown under the result; blank text in a language falls back to Armenian. */
  paymentSteps: z
    .array(
      z.object({
        hy: z.string().trim().max(300),
        en: z.string().trim().max(300),
        ru: z.string().trim().max(300),
      }),
    )
    .max(6),
});

const auctionGuestAccess = z.object({
  /** How long a guest's View-Only access stays valid after it is issued. */
  ttlMinutes: z.number().int().min(5).max(1440),
});

const featureToggles = z.object({
  blog: z.boolean(),
  quiz: z.boolean(),
  registrationInviteOnly: z.boolean(),
  maintenanceMode: z.boolean(),
});

/** The site's full locale set — reused by anything that stores per-language
 * content (e.g. `Faq.question`/`answer`), not just this `LOCALIZATION` setting. */
export const SUPPORTED_LOCALES = ['hy', 'ru', 'en'] as const;

const localizationLocales = z
  .object({
    defaultLocale: z.enum(SUPPORTED_LOCALES),
    enabledLocales: z.array(z.enum(SUPPORTED_LOCALES)).min(1, 'Enable at least one language'),
  })
  // A default the site is not allowed to serve would render every page in a
  // language that is switched off.
  .refine((value) => value.enabledLocales.includes(value.defaultLocale), {
    message: 'The default language must be one of the enabled languages',
    path: ['defaultLocale'],
  });

interface Definition<T extends z.ZodTypeAny> {
  group: SettingGroup;
  schema: T;
  defaults: z.input<T>;
  isPublic: boolean;
  label: string;
}

function define<T extends z.ZodTypeAny>(definition: Definition<T>) {
  return definition;
}

export const SETTINGS = {
  'branding.identity': define({
    group: SettingGroup.BRANDING,
    schema: brandingIdentity,
    isPublic: true,
    label: 'Brand identity',
    defaults: { brandName: 'AutoRoom', logoLightUrl: null, logoDarkUrl: null, faviconUrl: null },
  }),
  // Values sourced from the AutoRoom Figma file's "Foundation" canvas (Color
  // section: Primary Palette, Neutrals, Semantics) — not the earlier
  // placeholder palette. See apps/web's Tailwind config for the same source.
  'branding.theme': define({
    group: SettingGroup.BRANDING,
    schema: brandingTheme,
    isPublic: true,
    label: 'Theme colours',
    defaults: {
      accent: '#C8A24A',
      accentHover: '#A4853D',
      bg: '#0D0D0D',
      surface: '#3D3D3D',
      surfaceLight: '#F5F5F6',
      paper: '#FFFFFF',
      ink: '#0D0D0D',
      muted: '#666E73',
      lineDark: '#262626',
      lineLight: '#E7E7E9',
      success: '#3A9D75',
      warn: '#FF9E6D',
      info: '#4B7BEC',
    },
  }),
  'branding.typography': define({
    group: SettingGroup.BRANDING,
    schema: brandingTypography,
    isPublic: true,
    label: 'Typography',
    defaults: { display: 'Sora', body: 'Inter', armenian: 'Noto Sans Armenian' },
  }),
  'seo.site': define({
    // Stored under BRANDING: the enum is a DB type and this needs no migration.
    group: SettingGroup.BRANDING,
    schema: seoSite,
    isPublic: true,
    label: 'Search and link previews',
    defaults: {
      title: { hy: null, en: null, ru: null },
      description: { hy: null, en: null, ru: null },
      keywords: { hy: null, en: null, ru: null },
      tags: [],
    },
  }),
  'contacts.general': define({
    group: SettingGroup.CONTACTS,
    schema: contactsGeneral,
    isPublic: true,
    label: 'Contact details',
    defaults: { phones: [], email: null, workingHours: '10:00–22:00', b2bPhone: null },
  }),
  'contacts.social': define({
    group: SettingGroup.CONTACTS,
    schema: contactsSocial,
    isPublic: true,
    label: 'Social networks',
    defaults: {
      facebook: null,
      instagram: null,
      tiktok: null,
      linkedin: null,
      pinterest: null,
      youtube: null,
    },
  }),
  'contacts.messengers': define({
    group: SettingGroup.CONTACTS,
    schema: contactsMessengers,
    isPublic: true,
    label: 'Messengers',
    defaults: { whatsapp: null, viber: null, telegram: null },
  }),
  'home.mapLocations': define({
    // Stored under FEATURES: the enum is a DB type and this needs no migration.
    group: SettingGroup.FEATURES,
    schema: homeMapLocations,
    isPublic: true,
    label: 'Homepage map: where cars come from',
    defaults: {
      locations: [
        { name: 'USA', lat: 39.8, lng: -98.6 },
        { name: 'Dubai', lat: 25.2, lng: 55.27 },
        { name: 'Russia', lat: 55.75, lng: 37.62 },
        { name: 'China', lat: 39.9, lng: 116.4 },
      ],
    },
  }),
  'finance.calculator': define({
    group: SettingGroup.FINANCE,
    schema: financeCalculator,
    isPublic: true,
    label: 'Loan calculator',
    defaults: {
      termMonths: 60,
      nominalRate: 15.9,
      effectiveRateMin: 17.11,
      effectiveRateMax: 17.19,
      minDownPaymentRatio: 0.1,
      maxDownPaymentRatio: 0.7,
      defaultDownPaymentRatio: 0.2,
      usdToAmd: 360,
      disclaimer: null,
    },
  }),
  'finance.customs': define({
    group: SettingGroup.FINANCE,
    schema: financeCustoms,
    isPublic: true,
    label: 'Customs calculator',
    defaults: {
      usdToAmd: null,
      rateSource: null,
      rateDate: null,
      dutyPercent: null,
      vatPercent: null,
      exciseAmdPerCm3: { under3: null, between3And5: null, between5And10: null, over10: null },
      evExempt: false,
    },
  }),
  'finance.importCosts': define({
    group: SettingGroup.FINANCE,
    schema: financeImportCosts,
    isPublic: true,
    label: 'Import cost calculator',
    defaults: {
      auctionFeeTiers: [],
      transportUsd: { sedan: null, suv: null, pickup: null, hatchback: null, minivan: null },
      insurancePercent: null,
      serviceFeeUsd: null,
      brokerFeeUsd: null,
      paymentSteps: [],
    },
  }),
  'auction.guestAccess': define({
    // Stored under FEATURES (the enum is a DB type; a new group would need a migration).
    group: SettingGroup.FEATURES,
    schema: auctionGuestAccess,
    // Public: harmless, and the car page tells the visitor how long their access lasts.
    isPublic: true,
    label: 'Auction guest access',
    defaults: { ttlMinutes: 60 },
  }),
  'features.toggles': define({
    group: SettingGroup.FEATURES,
    schema: featureToggles,
    // Public: the site needs to know whether the quiz popup exists at all.
    isPublic: true,
    label: 'Feature toggles',
    defaults: {
      blog: true,
      quiz: true,
      registrationInviteOnly: false,
      maintenanceMode: false,
    },
  }),
  'localization.locales': define({
    group: SettingGroup.LOCALIZATION,
    schema: localizationLocales,
    isPublic: true,
    label: 'Languages',
    defaults: { defaultLocale: 'hy' as const, enabledLocales: ['hy' as const] },
  }),
};

export type SettingKey = keyof typeof SETTINGS;
export type SettingValue<K extends SettingKey> = z.output<(typeof SETTINGS)[K]['schema']>;

export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

export function isSettingKey(key: string): key is SettingKey {
  return Object.prototype.hasOwnProperty.call(SETTINGS, key);
}

/**
 * Read one setting, defaults filling any gap.
 *
 * A stored row that no longer parses — schema tightened, row hand-edited — is
 * not fatal: the defaults are returned instead, because a settings row should
 * never be able to take the API down. It is logged so the drift is visible.
 */
export async function getSetting<K extends SettingKey>(key: K): Promise<SettingValue<K>> {
  const definition = SETTINGS[key];
  const row = await prisma.setting.findUnique({ where: { key } });

  const merged =
    row && typeof row.valueJson === 'object' && row.valueJson !== null
      ? { ...(definition.defaults as object), ...(row.valueJson as object) }
      : definition.defaults;

  const parsed = definition.schema.safeParse(merged);
  if (!parsed.success) {
    console.warn(`[settings] stored value for "${key}" is invalid; falling back to defaults`);
    return definition.schema.parse(definition.defaults) as SettingValue<K>;
  }
  return parsed.data as SettingValue<K>;
}

export interface SettingRecord {
  key: SettingKey;
  group: SettingGroup;
  label: string;
  isPublic: boolean;
  value: unknown;
  updatedAt: string | null;
  updatedBy: { id: string; name: string } | null;
}

/** Every setting, in registry order, for the admin's settings screens. */
export async function getAllSettings(): Promise<SettingRecord[]> {
  const rows = await prisma.setting.findMany({
    include: { updatedBy: { select: { id: true, name: true } } },
  });
  const byKey = new Map(rows.map((row) => [row.key, row]));

  return SETTING_KEYS.map((key) => {
    const definition = SETTINGS[key];
    const row = byKey.get(key);
    const merged =
      row && typeof row.valueJson === 'object' && row.valueJson !== null
        ? { ...(definition.defaults as object), ...(row.valueJson as object) }
        : definition.defaults;
    const parsed = definition.schema.safeParse(merged);

    return {
      key,
      group: definition.group,
      label: definition.label,
      isPublic: definition.isPublic,
      value: parsed.success ? parsed.data : definition.schema.parse(definition.defaults),
      updatedAt: row?.updatedAt.toISOString() ?? null,
      updatedBy: row?.updatedBy ?? null,
    };
  });
}

/**
 * Validate and persist one setting, recording who changed it and what moved.
 *
 * Throws `z.ZodError` on invalid input — the route turns that into a 400 with
 * per-field messages, so the form can point at the field that is wrong.
 */
export async function writeSetting(key: SettingKey, value: unknown, actorId?: string) {
  const definition = SETTINGS[key];
  const parsed = definition.schema.parse(value);
  const previous = await getSetting(key);

  await prisma.setting.upsert({
    where: { key },
    update: { valueJson: parsed as never, updatedById: actorId ?? null },
    create: {
      key,
      group: definition.group,
      valueJson: parsed as never,
      updatedById: actorId ?? null,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: actorId ?? null,
      action: 'setting.update',
      resource: 'settings',
      resourceId: key,
      dataJson: { key, from: previous as never, to: parsed as never },
    },
  });

  invalidatePublicSettings();
  return parsed;
}

/* ------------------------------ public payload ------------------------------ */

export type PublicSettings = Record<string, unknown>;

/**
 * Cached because every page of the public site reads it, and it changes only
 * when someone saves in the admin. The write path clears it, so the TTL is a
 * backstop for changes made outside this process (a second instance, a manual
 * database edit) rather than the primary mechanism.
 */
const PUBLIC_TTL_MS = 60_000;
let publicCache: { value: PublicSettings; expiresAt: number } | null = null;

export function invalidatePublicSettings() {
  publicCache = null;
}

export async function getPublicSettings(): Promise<PublicSettings> {
  if (publicCache && publicCache.expiresAt > Date.now()) return publicCache.value;

  const entries = await Promise.all(
    SETTING_KEYS.filter((key) => SETTINGS[key].isPublic).map(
      async (key) => [key, await getSetting(key)] as const,
    ),
  );

  const value: Record<string, unknown> = Object.fromEntries(entries);
  // Visitors get ready-to-use deep links, built here from the validated
  // handles, rather than rebuilding them (and drifting) in every client.
  const messengers = value['contacts.messengers'] as
    { whatsapp: string | null; viber: string | null; telegram: string | null } | undefined;
  if (messengers) {
    value['contacts.messengers'] = { ...messengers, links: buildMessengerLinks(messengers) };
  }
  publicCache = { value, expiresAt: Date.now() + PUBLIC_TTL_MS };
  return value;
}

/* -------------------------------- convenience ------------------------------- */

export type FeatureToggles = SettingValue<'features.toggles'>;

/** Used by `/auth/register` to decide whether open sign-up is allowed. */
export function getFeatureToggles(): Promise<FeatureToggles> {
  return getSetting('features.toggles');
}
