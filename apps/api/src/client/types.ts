/**
 * Wire types shared between the API and its consumers (the Next.js site and the
 * admin SPA).
 *
 * These are hand-written rather than generated from Prisma on purpose: the
 * database row and the JSON response are allowed to diverge — `passwordHash`
 * must never appear here, and A3's public settings endpoint exposes a deliberate
 * subset. Endpoints added in A1+ append their request/response pairs here, and
 * the client below stays the only place that knows the URLs.
 */

/**
 * Shortest password the API will accept. Lives here so the admin's forms
 * validate against the same number the server enforces instead of a copy that
 * drifts — the two disagreeing shows up as a form that submits happily and
 * comes back 400.
 *
 * A length floor, not a complexity rule — no forced digit or symbol.
 */
export const MIN_PASSWORD_LENGTH = 6;

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL'
  | 'SERVICE_UNAVAILABLE';

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown;
  };
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  uptimeSeconds: number;
  /** ISO 8601. */
  timestamp: string;
  database: { status: 'up'; latencyMs: number } | { status: 'down' };
}

/* ---------------------------------- auth ---------------------------------- */

export type UserStatus = 'PENDING' | 'ACTIVE' | 'DISABLED';
export type PermissionAction = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'PUBLISH';

export interface RoleRef {
  key: string;
  name: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  status: UserStatus;
  /** Null until an admin approves the account and assigns a role. */
  role: RoleRef | null;
}

export interface Session {
  accessToken: string;
  /** Seconds until the access token expires — schedule a refresh before this. */
  expiresIn: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export type LoginResponse = Session & { user: PublicUser };

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

/**
 * The first-ever registration becomes an active super_admin and is signed in
 * immediately (201). Everyone else is created pending and gets 202 with no
 * session — discriminate on `status`.
 */
export type RegisterResponse =
  ({ status: 'active'; user: PublicUser } & Session) | { status: 'pending'; message: string };

/** `GET /auth/me` — the identity every guarded screen renders from. */
export interface AuthContext {
  userId: string;
  email: string;
  name: string;
  role: RoleRef;
  /** `resource:action`, e.g. `cars:UPDATE`. Hide UI the role cannot use. */
  permissions: string[];
  /** True on a system-issued password — the client gates the panel behind `/auth/change-password`. */
  mustChangePassword: boolean;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/* ------------------------------ roles & users ------------------------------ */

export interface PermissionPair {
  resource: string;
  action: PermissionAction;
}

export interface RoleSummary extends RoleRef {
  description: string | null;
  isSystem: boolean;
  permissionCount: number;
  userCount: number;
}

export interface RoleDetail extends RoleRef {
  description: string | null;
  isSystem: boolean;
  permissions: PermissionPair[];
}

export interface PermissionCatalogue {
  /** Every resource and the actions that are meaningful for it. */
  resources: Record<string, PermissionAction[]>;
  permissions: (PermissionPair & { id: string })[];
}

export interface AdminUser extends PublicUser {
  lastLoginAt: string | null;
  createdAt: string;
}

export interface UserListResponse {
  items: AdminUser[];
  total: number;
  take: number;
  skip: number;
}

/**
 * Accounts are created complete — active, with a role and a password the
 * administrator hands over directly. There is no invite email, so nothing in
 * this flow depends on SMTP.
 */
export interface CreateUserRequest {
  email: string;
  name: string;
  password: string;
  roleKey: string;
}

/** At least one field must be present. */
export interface UpdateUserRequest {
  email?: string;
  name?: string;
}

/* --------------------------------- catalogue -------------------------------- */

export type CarOrigin = 'CHINA' | 'USA';
export type CarCondition = 'IN_STOCK' | 'ON_ORDER' | 'ON_ROAD' | 'AUCTION';
export type CarStatusBadge = 'NA_NAVUM' | 'POTI' | 'CUSTOMS';
export type Powertrain = 'EV' | 'HYBRID' | 'BENZIN';
/** Which auction house an `AUCTION` car's listing is on — drives the USA
 * "best auctions" filter tabs. */
export type AuctionPlatform = 'COPART' | 'IAAI' | 'MANHEIM';

export type ImageAlbum =
  'EXTERIOR' | 'INTERIOR' | 'DETAILS' | 'VIDEO' | 'AUCTION' | 'RECEIPT' | 'HANDOVER';

export interface CarImage {
  id: string;
  carId: string;
  album: ImageAlbum;
  url: string;
  /** A smaller, dimension-only-resized variant of `url` for card/grid
   * contexts — null on a row that predates this field, or has no thumbnail
   * (e.g. a video). */
  thumbnailUrl: string | null;
  position: number;
}

/** Order-only: an in-stock car is one specific car in one specific colour. */
export interface CarColour {
  name: string;
  hex: string;
  imageUrl?: string | null;
}

/** One of the four chips breaking down how the price is reached. `label` and
 * `note` are per-locale, the same `LocalizedText` shape `Faq.question`/
 * `Faq.answer` already use — an admin writes hy/ru/en, the public site picks
 * the visitor's own locale and falls back to Armenian. */
export interface PriceChip {
  label: LocalizedText;
  amount: number;
  note?: LocalizedText | null;
}

export interface Car {
  id: string;
  slug: string;
  origin: CarOrigin;
  make: string;
  model: string;
  year: number;
  trim: string | null;

  powertrain: Powertrain;
  range: number | null;
  battery: string | null;
  engine: string | null;
  drivetrain: string | null;
  transmission: string | null;
  seats: number | null;
  warranty: string | null;

  vin: string | null;
  lotNumber: string | null;
  mileage: number | null;
  /** Link to the car's live listing on the auction house's own site. Set
   * alongside `auctionPlatform` for an `AUCTION` car. */
  auctionViewUrl: string | null;
  /** Public responses withhold `auctionViewUrl` and say only whether a guest link exists. */
  hasGuestAccess?: boolean;
  /** Which auction house an `AUCTION` car's listing is on. */
  auctionPlatform: AuctionPlatform | null;
  /** When the auction lot closes (ISO) — drives the card countdown. */
  auctionEndsAt: string | null;

  /** Whole currency units — the site never renders cents. */
  price: number;
  oldPrice: number | null;
  estFinalPriceAM: number | null;
  /** Set alongside `oldPrice` to run this car as a time-limited "Ակցիա" on /offers. */
  promoDeadline: string | null;

  condition: CarCondition;
  statusBadge: CarStatusBadge | null;
  deliveryEtaDays: number | null;
  location: string | null;
  damageHistory: string | null;
  financingAvailable: boolean;
  featured: boolean;

  /** The partner this car is assigned to, if any. */
  partnerId: string | null;
  /**
   * The assigned partner, on admin responses only — the public routes do not
   * select it. Absent means "this response carries no partner information";
   * null means "no partner is assigned".
   */
  partner?: { id: string; name: string; company: string | null } | null;

  colors: CarColour[];
  /** Exactly four chips, or none. */
  priceJourney: PriceChip[];
  /** Promotion conditions / who can take part, one point per line per language; null = default wording. */
  promoTerms: { hy?: string; ru?: string; en?: string } | null;
  promoEligibility: { hy?: string; ru?: string; en?: string } | null;

  /**
   * Admin-curated "Նմանատիպ առաջարկներ" pick list, in display order. Always
   * present (never `undefined`) but only ever populated on a single-car
   * response (`GET /cars/:id`, create/update, `GET /public/cars/:slug`) —
   * list routes (`GET /cars`, `GET /public/cars`) leave it `[]` on every row
   * rather than fetching a full nested car per row per row for a grid of up
   * to 100. The public detail route silently drops any pick that's since
   * been unpublished.
   */
  similarCars: CarSummary[];

  /** Null means draft — the public API does not return it. */
  publishedAt: string | null;
  images: CarImage[];
  createdAt: string;
  updatedAt: string;
}

/**
 * One similar-cars pick, as embedded in `Car.similarCars` — everything a
 * `Car` has except its own nested `similarCars` (the API never recurses into
 * a similar car's own similar cars).
 */
export type CarSummary = Omit<Car, 'similarCars'>;

/**
 * The writable fields. Images and publish state have their own endpoints;
 * `similarCarIds` (an ordered list of car ids, ≤8) replaces `similarCars`
 * (the read shape) as the write shape — the server resolves ids into the
 * full `CarSummary[]` it hands back.
 */
export type CarInput = Omit<
  Car,
  'id' | 'publishedAt' | 'images' | 'createdAt' | 'updatedAt' | 'similarCars'
> & {
  similarCarIds: string[];
};

export interface CarListQuery {
  origin?: CarOrigin;
  condition?: CarCondition;
  /** A partner's id, or the literal `'none'` for cars assigned to nobody. */
  partnerId?: string;
  featured?: boolean;
  published?: boolean;
  search?: string;
  /** Exact-match facets for the China/USA listing filters. */
  make?: string;
  model?: string;
  priceMin?: number;
  priceMax?: number;
  /** USA "best auctions" platform tabs (Copart/IAAI/Manheim). */
  auctionPlatform?: AuctionPlatform;
  sort?: 'createdAt' | 'price' | 'year' | 'make';
  direction?: 'asc' | 'desc';
  take?: number;
  skip?: number;
}

export interface CarListResponse {
  items: Car[];
  total: number;
  take: number;
  skip: number;
}

/* --------------------------------- partners --------------------------------- */

export type BookingStatus = 'REQUESTED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface Partner {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  active: boolean;
  /** The portal login, once one has been issued. */
  account: { id: string; email: string; status: UserStatus } | null;
  carCount: number;
  bookingCount: number;
  createdAt: string;
}

export type PartnerInput = Pick<
  Partner,
  'name' | 'company' | 'phone' | 'email' | 'notes' | 'active'
>;

export interface PartnerAccountRequest {
  email: string;
  name?: string;
}

/** The temporary password is present exactly once, in this response. */
export type PartnerAccountResponse = Partner & { temporaryPassword: string };

export interface Booking {
  id: string;
  partnerId: string;
  partner: { id: string; name: string };
  carId: string | null;
  car: { id: string; slug: string; make: string; model: string; year: number } | null;
  /** The diary slot this appointment holds, when it was booked from one. */
  slotId: string | null;
  slot: {
    id: string;
    startsAt: string;
    endsAt: string;
    capacity: number;
    branch: BranchRef | null;
  } | null;
  customerName: string | null;
  customerPhone: string | null;
  /** ISO 8601. Bound to the slot's `startsAt` whenever a slot is held. */
  scheduledAt: string;
  status: BookingStatus;
  notes: string | null;
  createdAt: string;
}

/**
 * Give a `slotId` or a `scheduledAt`, not neither. With a slot the server sets
 * the time from it, so anything sent in `scheduledAt` is ignored.
 */
export interface BookingInput {
  partnerId: string;
  carId?: string | null;
  slotId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  scheduledAt?: string;
  status: BookingStatus;
  notes?: string | null;
}

/* --------------------------------- orders ------------------------------------ */

export type OrderStageName = 'CREATED' | 'LOADING' | 'IN_TRANSIT' | 'ARRIVED' | 'DELIVERED';
export type DocumentKind = 'INVOICE' | 'CUSTOMS' | 'TITLE' | 'BILL_OF_SALE' | 'OTHER';
export type PaymentStatus = 'PENDING' | 'PARTIAL' | 'PAID';
export type InspectionStatus = 'PENDING' | 'CONFIRMED';

export interface OrderStageEntry {
  id: string;
  stage: OrderStageName;
  /** ISO 8601 — when this stage actually happened, set by staff. */
  occurredAt: string;
  note: string | null;
  createdAt: string;
}

export interface OrderDocument {
  id: string;
  kind: DocumentKind;
  name: string;
  url: string;
  createdAt: string;
}

export interface OrderPayment {
  id: string;
  /** Whole currency units, matching `Car.price`'s convention. */
  amount: number;
  method: string | null;
  paidAt: string;
  createdAt: string;
}

/** One shipment of one specific car — `references/admin.md` C4. */
export interface Order {
  id: string;
  orderNumber: string;
  carId: string;
  car: {
    id: string;
    slug: string;
    make: string;
    model: string;
    year: number;
    vin: string | null;
    lotNumber: string | null;
    origin: CarOrigin;
    location: string | null;
    price: number;
    powertrain: 'EV' | 'HYBRID' | 'BENZIN';
  };
  partnerId: string | null;
  partner: { id: string; name: string } | null;
  stage: OrderStageName;
  stageSetAt: string;
  containerNumber: string | null;
  /** The vessel's own name. */
  shipName: string | null;
  trackingUrl: string | null;
  /** This specific physical unit's color, once known. */
  color: string | null;
  saleOrigin: string | null;
  purchaseDate: string | null;
  paidDate: string | null;
  seller: string | null;
  deliveryBranch: string | null;
  truckingRequired: boolean;
  exporter: string | null;
  consignee: string | null;
  receivingAgent: string | null;
  consolidate: boolean;
  finalDestination: string | null;
  shippingLine: string | null;
  buyerCode: string | null;
  gatePassId: string | null;
  oceanCargoType: string | null;
  inspectionStatus: InspectionStatus;
  hasKeys: boolean;
  /** Derived from `car.powertrain` — not a separate stored field. */
  electric: boolean;
  insured: boolean;
  /** Whether a `TITLE`/`BILL_OF_SALE` document has been uploaded. */
  hasTitleDocument: boolean;
  hasBillOfSaleDocument: boolean;
  /** The car's own images, grouped by album (`AUCTION`/`RECEIPT`/`HANDOVER`). */
  photos: { pickUp: string[]; received: string[]; handover: string[] };
  /** Computed, not stored — see `serializeOrder`'s own comment on the
   * rules. Codes (`MISSING_TITLE`, `TRUCKING_NO_BRANCH`, `NO_TRACKING_URL`,
   * `NOT_INSURED`), not prose — each caller translates them into its own
   * locale's copy. */
  blockers: string[];
  warnings: string[];
  /** Full history behind `stage`, oldest first. */
  stages: OrderStageEntry[];
  documents: OrderDocument[];
  payments: OrderPayment[];
  /** Derived from `payments` vs. `car.price` — not stored. */
  amountPaid: number;
  amountDue: number;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OrderInput {
  carId: string;
  orderNumber: string;
  /** Omit to default to the car's own assigned partner; explicit `null` leaves it unassigned. */
  partnerId?: string | null;
  containerNumber?: string | null;
  shipName?: string | null;
  trackingUrl?: string | null;
}

export interface OrderLogisticsInput {
  color?: string | null;
  saleOrigin?: string | null;
  purchaseDate?: string | null;
  paidDate?: string | null;
  seller?: string | null;
  deliveryBranch?: string | null;
  truckingRequired?: boolean;
  exporter?: string | null;
  consignee?: string | null;
  receivingAgent?: string | null;
  consolidate?: boolean;
  finalDestination?: string | null;
  shippingLine?: string | null;
  buyerCode?: string | null;
  gatePassId?: string | null;
  oceanCargoType?: string | null;
  inspectionStatus?: InspectionStatus;
  hasKeys?: boolean;
  insured?: boolean;
}

export type OrderUpdateInput = Omit<OrderInput, 'carId'> & OrderLogisticsInput;

export interface OrderStageAdvanceInput {
  stage: OrderStageName;
  occurredAt: string;
  note?: string | null;
}

export interface DocumentInput {
  kind: DocumentKind;
  name: string;
  url: string;
}

export interface PaymentInput {
  amount: number;
  method?: string | null;
  paidAt: string;
}

/* ------------------------------- availability ------------------------------- */

export interface BranchRef {
  id: string;
  name: string;
  city: string;
}

export interface BranchText {
  name?: string;
  city?: string;
  address?: string;
  hours?: string;
}

export type BranchTranslations = Partial<Record<'ru' | 'en', BranchText>>;

/** A branch — a pin on the homepage map and everything its popup shows. */
export interface Branch extends BranchRef {
  address: string;
  phone: string;
  hours: string;
  /** Places the pin. Null until someone fills it in. */
  lat: number | null;
  lng: number | null;
  /** Backs the `Ուղղություն` link out to Google Maps. */
  mapUrl: string | null;
  photoUrl: string | null;
  /** Russian / English wording of name, city, address and hours; blank fields fall back to Armenian. */
  translations: BranchTranslations | null;
  position: number;
}

export type BranchInput = Omit<Branch, 'id'>;

/* ----------------------------------- banks ----------------------------------- */

/**
 * A partner bank in the China/USA financing grid. `inHouse` marks AutoRoom's
 * own pre-arrival offer — it has no `loanUrl` (nothing to open a new tab to)
 * and the page opens the financing detail popup for it instead.
 */
export interface Bank {
  id: string;
  name: string;
  logoUrl: string | null;
  loanUrl: string | null;
  inHouse: boolean;
  position: number;
}

export type BankInput = Omit<Bank, 'id'>;

export interface TeamMember {
  id: string;
  name: string;
  title: string;
  photoUrl: string | null;
  /** A smaller, dimension-only-resized variant of `photoUrl` for the team
   * grid card. */
  photoThumbnailUrl: string | null;
  linkedinUrl: string | null;
  /** English / Russian name and title; blank fields fall back to Armenian. */
  translations: Partial<Record<'ru' | 'en', { name?: string; title?: string }>> | null;
  position: number;
}

export type TeamMemberInput = Omit<TeamMember, 'id'>;

export interface GalleryImage {
  id: string;
  imageUrl: string;
  /** A smaller, dimension-only-resized variant of `imageUrl` for the
   * collage tile. */
  thumbnailUrl: string | null;
  position: number;
}

export type GalleryImageInput = Omit<GalleryImage, 'id'>;

/* ----------------------------------- leads ---------------------------------- */

export type LeadStatus = 'NEW' | 'CONTACTED' | 'CLOSED';

/**
 * How a booked meeting happens: a video call, at one of our offices, or at an
 * address the visitor gives. Only the dealer form sets this.
 */
export type MeetingFormat = 'ONLINE' | 'OFFICE' | 'OTHER';

/** Where a dealer meeting request stands; staff move it from `PENDING`. */
export type MeetingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

/**
 * A submission from any of the public site's lead-capture entry points
 * (Universal popup, Quiz popup, the Contact page's static form, or the
 * "Become a dealer" meeting-booking form). Every field but name/phone/the
 * hidden-context ones is optional since each widget asks its own subset of
 * questions.
 */
export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  topic: string | null;
  interest: string | null;
  budget: string | null;
  financing: string | null;
  timing: string | null;
  channel: string | null;
  color: string | null;
  comment: string | null;
  carName: string | null;
  carVin: string | null;
  /** `Car.id` and auction lot number of the vehicle the lead came from. */
  carId: string | null;
  carLot: string | null;
  /** `YYYY-MM-DD` — expected arrival of the on-the-road car this lead reserves. */
  carArrivalDate: string | null;
  /** ISO 8601 — the visitor's own clock when the form was sent. */
  submittedAt: string | null;
  /** Auction lot number or a pasted listing link — the USA contact popup's own
   * field, distinct from `carVin`. */
  carLink: string | null;
  /* --- the dealer form's own fields; null for every other widget's leads --- */
  company: string | null;
  /** The `Գործունեության ոլորտ` option the visitor picked, as its own label. */
  activityType: string | null;
  meetingFormat: MeetingFormat | null;
  /** ISO 8601. Bound to the slot's `startsAt` whenever a slot was picked. */
  meetingAt: string | null;
  /** The published window this asked for. It does *not* hold the window: only a
   * `Booking` consumes a slot's capacity, and a manager creates that. */
  meetingSlotId: string | null;
  /** Set for `OFFICE` only. */
  meetingBranchId: string | null;
  /** Set for `OTHER` only. */
  meetingAddress: string | null;
  /** Staff-managed state of the requested meeting; null when none was asked for. */
  meetingStatus: MeetingStatus | null;
  /** The line staff attached to the last change (also texted to the dealer). */
  meetingNote: string | null;
  meetingConfirmedAt: string | null;
  /** Where the meeting was before it was last rescheduled. */
  meetingPreviousAt: string | null;
  /** The visitor proved they hold `phone` by entering the SMS code. */
  phoneVerifiedAt: string | null;
  sourcePage: string;
  sourceCta: string;
  locale: string;
  device: string;
  quizAnswers: Record<string, string> | null;
  status: LeadStatus;
  notes: string | null;
  /** Set once this lead was converted into a real `Partner`
   * (`POST /leads/:id/convert-to-partner`). */
  convertedPartnerId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `POST /leads` body — every site visitor's submission, keyed the same way
 * `apps/web`'s `LeadPayload` (answers + hidden context) already is. */
export interface LeadInput {
  name: string;
  phone: string;
  email?: string;
  topic?: string;
  interest?: string;
  budget?: string;
  financing?: string;
  timing?: string;
  channel?: string;
  color?: string;
  comment?: string;
  carName?: string;
  carVin?: string;
  carId?: string;
  carLot?: string;
  carArrivalDate?: string;
  /** ISO 8601 — the visitor's own clock when the form was sent. */
  timestamp?: string;
  carLink?: string;

  /* The dealer form's own fields. `meetingFormat` and a time come together or
   * not at all, and each format allows exactly one place:
   * `ONLINE` → neither; `OFFICE` → `meetingBranchId`; `OTHER` →
   * `meetingAddress`. Anything else is a 400. */
  company?: string;
  activityType?: string;
  meetingFormat?: MeetingFormat;
  /** Ignored when `meetingSlotId` is sent — the slot's own start time wins. */
  meetingAt?: string;
  /** 409s if the window filled up between the form loading and submitting. */
  meetingSlotId?: string;
  meetingBranchId?: string;
  meetingAddress?: string;
  /** Proof from `POST /phone-verifications/confirm` — required for a meeting request while the API runs with `PHONE_VERIFICATION=required`. */
  phoneVerificationToken?: string;

  sourcePage: string;
  sourceCta: string;
  locale: string;
  device: string;
  quizAnswers?: Record<string, string>;
}

/** `PATCH /leads/:id` — a manager working the inbox: advance status, jot a note. */
export interface LeadUpdateInput {
  status?: LeadStatus;
  notes?: string;
}

/** `POST /leads/:id/convert-to-partner` — same shape as `PartnerAccountRequest`,
 * since it creates exactly that kind of account, just pre-filled from the lead. */
/** `PATCH /leads/:id/meeting` — staff acting on a dealer meeting request. */
export interface LeadMeetingActionInput {
  action: 'confirm' | 'reschedule' | 'cancel' | 'complete';
  /** Required for `reschedule`: the new time (ISO 8601). */
  meetingAt?: string;
  /** A line for the dealer, texted to them and kept on the lead. */
  note?: string;
  /** Text the dealer about the change (default true). */
  notify?: boolean;
}

export interface LeadMeetingActionResponse {
  lead: Lead;
  /** Whether the dealer was texted: `failed` means the change was saved but the SMS was not. */
  notified: 'sent' | 'failed' | 'skipped';
}

export interface LeadConvertToPartnerRequest {
  email: string;
  name?: string;
}

/** The temporary password is present exactly once, in this response. */
export type LeadConvertToPartnerResponse = Partner & { temporaryPassword: string };

/* ------------------------------------ faq ----------------------------------- */

/**
 * `GENERAL` covers the answered set that belongs to neither country page — how
 * payment is staged, how the contract is signed, where the branches are.
 */
export type FaqTopic = 'CHINA' | 'USA' | 'GENERAL';

/**
 * A question or answer, keyed by locale. `hy` (Armenian) is the one language
 * every question must carry — it's the site's default and only
 * guaranteed-enabled locale (see `LocalizationLocales`); `ru`/`en` fill in as
 * translations are written.
 */
export type LocalizedText = Partial<Record<Locale, string>>;

export interface Faq {
  id: string;
  topic: FaqTopic;
  question: LocalizedText;
  /** Null while the Armenian answer is still to be written. Such a row cannot publish. */
  answer: LocalizedText | null;
  position: number;
  /** Null means draft — the public endpoint does not return it. */
  publishedAt: string | null;
  createdAt: string;
}

export interface FaqInput {
  topic: FaqTopic;
  question: LocalizedText;
  answer?: LocalizedText | null;
  position: number;
  published: boolean;
}

/* ----------------------------------- blog ----------------------------------- */

export interface BlogPost {
  id: string;
  /** The URL segment: `/blog/<slug>`. */
  slug: string;
  title: LocalizedText;
  excerpt: LocalizedText | null;
  /** Plain text — paragraphs separated by a blank line; a line starting `## ` is a section heading. */
  body: LocalizedText;
  coverUrl: string | null;
  category: LocalizedText | null;
  authorName: string | null;
  /** Null means draft — the public endpoints do not return it. */
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BlogPostInput {
  slug: string;
  title: LocalizedText;
  excerpt?: LocalizedText | null;
  body: LocalizedText;
  coverUrl?: string | null;
  category?: LocalizedText | null;
  authorName?: string | null;
  published: boolean;
}

/* ----------------------------------- media ---------------------------------- */

export type MediaKind = 'FOUNDER' | 'CUSTOMER_STORY' | 'GUIDE_REEL';

/**
 * A video the site plays. `CUSTOMER_STORY` rows are the homepage Story Wall,
 * and only those carry the customer fields.
 */
export interface Media {
  id: string;
  kind: MediaKind;
  title: string;
  videoUrl: string;
  /** Still frame shown before play. Without one the wall is a grid of black. */
  posterUrl: string | null;

  customerName: string | null;
  /** Free text — the story outlives the listing it was about. */
  carLabel: string | null;
  origin: CarOrigin | null;
  whyChosen: string | null;
  experience: string | null;

  position: number;
  /** Null means draft — the public endpoint does not return it. */
  publishedAt: string | null;
  createdAt: string;
}

export interface MediaInput {
  kind: MediaKind;
  title: string;
  videoUrl: string;
  posterUrl?: string | null;
  customerName?: string | null;
  carLabel?: string | null;
  origin?: CarOrigin | null;
  whyChosen?: string | null;
  experience?: string | null;
  position: number;
  published: boolean;
}

/** A bookable window. `open` is derived from `bookedCount` against `capacity`. */
export interface AvailabilitySlot {
  id: string;
  branchId: string | null;
  branch: BranchRef | null;
  /** ISO 8601. */
  startsAt: string;
  endsAt: string;
  capacity: number;
  note: string | null;
  bookedCount: number;
  open: boolean;
  createdAt: string;
}

export interface AvailabilitySlotInput {
  branchId?: string | null;
  startsAt: string;
  endsAt: string;
  capacity: number;
  note?: string | null;
}

/** Bulk fill for a date range. Times are local wall-clock at `offsetMinutes`. */
export interface AvailabilityGenerateRequest {
  branchId?: string | null;
  /** `YYYY-MM-DD`, inclusive. */
  from: string;
  to: string;
  /** Sunday = 0. Empty means every day in the range. */
  weekdays?: number[];
  /** `HH:mm` local. */
  startTime: string;
  endTime: string;
  slotMinutes: number;
  capacity?: number;
  /** `-new Date().getTimezoneOffset()`; Yerevan is 240. Defaults to UTC. */
  offsetMinutes?: number;
}

export interface AvailabilityGenerateResponse {
  created: number;
  /** Start times that already had a slot at this branch, left untouched. */
  skipped: number;
  items: AvailabilitySlot[];
}

export interface AvailabilityListQuery {
  /** ISO 8601. Defaults to now → 30 days out. */
  from?: string;
  to?: string;
  branchId?: string;
  onlyOpen?: boolean;
  take?: number;
  skip?: number;
}

/**
 * What the public "Become a dealer" form sees of a window. No `capacity` or
 * `bookedCount`: how busy a branch is, is nobody's business but ours. Taken
 * windows are still listed with `open: false` so the form can disable them.
 */
export interface PublicAvailabilitySlot {
  id: string;
  branchId: string | null;
  branch: BranchRef | null;
  /** ISO 8601. */
  startsAt: string;
  endsAt: string;
  open: boolean;
}

/** Future windows only; the server caps the range at 60 days whatever `to` says. */
export interface PublicAvailabilityQuery {
  from?: string;
  to?: string;
  branchId?: string;
  onlyOpen?: boolean;
}

/* ---------------------------------- portal ---------------------------------- */

/** What a signed-in partner sees about themselves. */
export interface PortalIdentity {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  counts: {
    cars: number;
    publishedCars: number;
    bookings: number;
    upcomingBookings: number;
  };
  orderStats: {
    stageCounts: {
      active: number;
      loading: number;
      inTransit: number;
      arrived: number;
      delivered: number;
    };
    paymentSummary: { pending: number; partial: number; paid: number };
  };
}

/**
 * The portal's narrower view of a car — internal fields such as damage history
 * and notes are absent from the response, not merely hidden by the UI.
 */
export interface PortalCar {
  id: string;
  slug: string;
  origin: CarOrigin;
  make: string;
  model: string;
  year: number;
  trim: string | null;
  powertrain: Powertrain;
  price: number;
  estFinalPriceAM: number | null;
  condition: CarCondition;
  statusBadge: CarStatusBadge | null;
  deliveryEtaDays: number | null;
  location: string | null;
  mileage: number | null;
  vin: string | null;
  publishedAt: string | null;
  images: {
    id: string;
    album: ImageAlbum;
    url: string;
    thumbnailUrl: string | null;
    position: number;
  }[];
}

export interface UploadResponse {
  url: string;
  filename: string;
  size: number;
  mimeType: string;
}

/* --------------------------------- settings --------------------------------- */

export type SettingGroup = 'BRANDING' | 'CONTACTS' | 'FINANCE' | 'FEATURES' | 'LOCALIZATION';

export type Locale = 'hy' | 'ru' | 'en';

export interface BrandingIdentity {
  brandName: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
}

/** Every value is a 6-digit hex colour. These override the compiled theme. */
export interface BrandingTheme {
  accent: string;
  accentHover: string;
  bg: string;
  surface: string;
  surfaceLight: string;
  paper: string;
  ink: string;
  muted: string;
  lineDark: string;
  lineLight: string;
  success: string;
  warn: string;
  info: string;
}

export interface BrandingTypography {
  display: string;
  body: string;
  /** Sora and Inter carry no Armenian glyphs; this is the fallback that does. */
  armenian: string;
}

export interface ContactsGeneral {
  phones: string[];
  email: string | null;
  workingHours: string | null;
  /** Dealers/B2B line for the Partners page call button; null hides it. */
  b2bPhone: string | null;
}

export interface HomeMapLocations {
  locations: { name: string; lat: number; lng: number }[];
}

export interface ContactsSocial {
  facebook: string | null;
  instagram: string | null;
  tiktok: string | null;
  linkedin: string | null;
  pinterest: string | null;
  youtube: string | null;
}

export interface ContactsMessengers {
  /** Canonical handles: digits (international) for WhatsApp/Viber, a bare username for Telegram. */
  whatsapp: string | null;
  viber: string | null;
  telegram: string | null;
}

/** `/settings/public`'s `contacts.messengers`: the handles plus ready-made deep links. */
export interface PublicContactsMessengers extends ContactsMessengers {
  links: ContactsMessengers;
}

/** `apps/api/src/lib/settings.ts`'s `finance.calculator` — drives the public `LoanCalculator`. */
export interface FinanceCalculator {
  termMonths: number;
  /** Percent, e.g. `15.9`. */
  nominalRate: number;
  effectiveRateMin: number;
  effectiveRateMax: number;
  /** Fraction of car price, e.g. `0.1` for 10%. */
  minDownPaymentRatio: number;
  maxDownPaymentRatio: number;
  defaultDownPaymentRatio: number;
  usdToAmd: number;
  disclaimer: string | null;
  disclaimerTranslations?: { en: string | null; ru: string | null };
}

export interface FinanceCustoms {
  usdToAmd: number | null;
  rateSource: string | null;
  /** `YYYY-MM-DD`. */
  rateDate: string | null;
  dutyPercent: number | null;
  vatPercent: number | null;
  exciseAmdPerCm3: {
    under3: number | null;
    between3And5: number | null;
    between5And10: number | null;
    over10: number | null;
  };
  evExempt: boolean;
}

export interface FinanceImportCosts {
  /** The first tier whose `upToUsd` covers the price applies; `null` means no upper limit. */
  auctionFeeTiers: { upToUsd: number | null; feeUsd: number }[];
  transportUsd: Record<'sedan' | 'suv' | 'pickup' | 'hatchback' | 'minivan', number | null>;
  insurancePercent: number | null;
  serviceFeeUsd: number | null;
  brokerFeeUsd: number | null;
  paymentSteps: { hy: string; en: string; ru: string }[];
}

export interface AuctionGuestAccess {
  ttlMinutes: number;
}

export interface FeatureToggles {
  blog: boolean;
  quiz: boolean;
  registrationInviteOnly: boolean;
  maintenanceMode: boolean;
}

export interface LocalizationLocales {
  defaultLocale: Locale;
  enabledLocales: Locale[];
}

type LocalizedSeoText = Record<'hy' | 'en' | 'ru', string | null>;

export interface SeoSite {
  title: LocalizedSeoText;
  description: LocalizedSeoText;
  keywords: LocalizedSeoText;
  tags: { name: string; content: string }[];
}

/** Maps each setting key to the shape stored under it. */
export interface SettingValues {
  'seo.site': SeoSite;
  'branding.identity': BrandingIdentity;
  'branding.theme': BrandingTheme;
  'branding.typography': BrandingTypography;
  'contacts.general': ContactsGeneral;
  'contacts.social': ContactsSocial;
  'contacts.messengers': ContactsMessengers;
  'home.mapLocations': HomeMapLocations;
  'finance.calculator': FinanceCalculator;
  'finance.customs': FinanceCustoms;
  'finance.importCosts': FinanceImportCosts;
  'auction.guestAccess': AuctionGuestAccess;
  'features.toggles': FeatureToggles;
  'localization.locales': LocalizationLocales;
}

export type SettingKey = keyof SettingValues;

export interface SettingRecord<K extends SettingKey = SettingKey> {
  key: K;
  group: SettingGroup;
  /** Human label from the registry, so the UI need not hardcode one. */
  label: string;
  /** Whether `GET /settings/public` exposes this key. */
  isPublic: boolean;
  value: SettingValues[K];
  updatedAt: string | null;
  updatedBy: { id: string; name: string } | null;
}

/** `GET /settings/public` — the subset the website may read, unauthenticated. */
export type PublicSettings = Partial<SettingValues>;

/**
 * `400` bodies from a settings write carry per-field messages so a form can
 * mark the offending input.
 */
export interface SettingValidationDetails {
  fields: { path: string; message: string }[];
}
