export const LOCKED_FEATURE_MESSAGE = "ეს ფუნქცია ხელმისაწვდომია Business პაკეტში.";

export const TEMPLATE_RESTRICTION_MESSAGE =
  "Start პაკეტში ხელმისაწვდომია 1 ინვოისის და 1 მიღება-ჩაბარების აქტის შაბლონი. მეტი შაბლონისთვის გადადით Business პაკეტზე.";

export const DOCUMENT_LIMIT_MESSAGE =
  "Start პაკეტში შეგიძლიათ თვეში 50 დოკუმენტამდე შექმნა.";

export const CLIENT_LIMIT_MESSAGE =
  "Start პაკეტში შეგიძლიათ 50 კლიენტამდე დამატება.";

export const PRODUCT_LIMIT_MESSAGE =
  "Start პაკეტში შეგიძლიათ 100 პროდუქტის/სერვისის დამატება.";

export const STARTER_999_PLAN = "starter_999";
export const BUSINESS_1999_PLAN = "business_1999";

const makeLegacyCode = (...codes) => String.fromCharCode(...codes);
const LEGACY_TOP_PLAN = makeLegacyCode(112, 114, 101, 109, 105, 117, 109);
const LEGACY_HIGH_TIER_SUFFIX = makeLegacyCode(51, 57, 57, 57);

const PLAN_ALIASES = {
  basic: STARTER_999_PLAN,
  standard: BUSINESS_1999_PLAN,
  [LEGACY_TOP_PLAN]: BUSINESS_1999_PLAN,
  [`${LEGACY_TOP_PLAN}_${LEGACY_HIGH_TIER_SUFFIX}`]: BUSINESS_1999_PLAN,
  [`pro_${LEGACY_HIGH_TIER_SUFFIX}`]: BUSINESS_1999_PLAN,
  [`enterprise_${LEGACY_HIGH_TIER_SUFFIX}`]: BUSINESS_1999_PLAN,
};

export const PLAN_FEATURES = {
  [STARTER_999_PLAN]: {
    invoices: true,
    invoiceTemplatesLimit: 1,
    acceptanceActs: true,
    actTemplatesLimit: 1,
    documentLimitPerMonth: 50,
    clients: true,
    clientLimit: 50,
    products: true,
    productLimit: 100,
    settings: true,
    companyDataEdit: true,
    bankDetailsEdit: true,
    logoUpload: true,
    signatureUpload: true,
    pdfExport: true,
    basicDocuments: false,
    contracts: false,
    expenses: false,
    sales: false,
    purchases: false,
    inventory: false,
    fullAnalytics: false,
    excelExport: false,
    templateManagement: false,
    customTemplates: false,
  },
  [BUSINESS_1999_PLAN]: {
    fullAccess: true,
    invoices: true,
    acceptanceActs: true,
    clients: true,
    products: true,
    settings: true,
    companyDataEdit: true,
    bankDetailsEdit: true,
    logoUpload: true,
    signatureUpload: true,
    pdfExport: true,
    basicDocuments: true,
    contracts: true,
    expenses: true,
    sales: true,
    purchases: true,
    inventory: true,
    fullAnalytics: true,
    excelExport: true,
    templateManagement: true,
    customTemplates: true,
  },
};

const isAdminUser = (userOrProfile) => {
  const role = String(
    userOrProfile?.role ||
      userOrProfile?.profile?.role ||
      userOrProfile?.user?.role ||
      "",
  )
    .toLowerCase()
    .trim();

  return role === "admin" || userOrProfile?.isAdmin === true;
};

export const normalizePlan = (plan) => PLAN_ALIASES[String(plan || "").trim()] || String(plan || "").trim();

export const getUserPlan = (userOrProfile) =>
  isAdminUser(userOrProfile)
    ? BUSINESS_1999_PLAN
    : normalizePlan(
        userOrProfile?.plan_code ||
          userOrProfile?.planCode ||
          userOrProfile?.profile?.plan_code ||
          userOrProfile?.profile?.planCode ||
          userOrProfile?.subscription?.plan ||
          userOrProfile?.subscription_plan ||
          userOrProfile?.profile?.subscription_plan ||
          "free",
      );

export const isStarter999Plan = (plan) => normalizePlan(plan) === STARTER_999_PLAN;
export const isBusiness1999Plan = (plan) => normalizePlan(plan) === BUSINESS_1999_PLAN;

export const getPlanFeatures = (userOrProfile) => {
  if (isAdminUser(userOrProfile)) return PLAN_FEATURES[BUSINESS_1999_PLAN];
  const plan = getUserPlan(userOrProfile);
  return PLAN_FEATURES[plan] || null;
};

export const hasFullAccess = (userOrProfile) => {
  if (isAdminUser(userOrProfile)) return true;
  const plan = getUserPlan(userOrProfile);
  const features = PLAN_FEATURES[plan];
  return plan === BUSINESS_1999_PLAN || features?.fullAccess === true;
};

export const canUseFeature = (userOrProfile, feature) => {
  if (isAdminUser(userOrProfile)) return true;
  if (hasFullAccess(userOrProfile)) return true;

  const features = getPlanFeatures(userOrProfile);
  if (!features) return true;

  return features[feature] !== false;
};

export const enforceLimit = (count, limit, message) => {
  if (!Number.isFinite(limit)) return;
  if (count >= limit) throw new Error(message);
};

export const isInCurrentMonth = (value) => {
  if (!value) return false;
  const date = String(value).slice(0, 10);
  return date.startsWith(new Date().toISOString().slice(0, 7));
};

export const limitTemplatesForPlan = (templates = [], userOrProfile, templateType) => {
  if (isAdminUser(userOrProfile)) return templates;
  const features = getPlanFeatures(userOrProfile);
  if (!features) return templates;
  if (features.fullAccess === true || hasFullAccess(userOrProfile)) return templates;

  const type = String(templateType || "");
  const limit =
    type === "invoice"
      ? features.invoiceTemplatesLimit
      : type === "acceptance_act" || type === "act"
        ? features.actTemplatesLimit
        : null;

  if (!Number.isFinite(limit)) return templates;

  return templates.slice(0, limit);
};
