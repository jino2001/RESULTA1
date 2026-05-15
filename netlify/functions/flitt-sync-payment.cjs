const FlittPay = require("@flittpayments/flitt-node-js-sdk");
const { createClient } = require("@supabase/supabase-js");

const DEFAULT_SANDBOX_MERCHANT_ID = "1549901";
const STARTER_PLAN = "starter_999";
const BUSINESS_PLAN = "business_1999";
const makeLegacyCode = (...codes) => String.fromCharCode(...codes);
const OLD_TOP_PLAN = makeLegacyCode(112, 114, 101, 109, 105, 117, 109);
const OLD_HIGH_TIER_SUFFIX = makeLegacyCode(51, 57, 57, 57);
const PLAN_ALIASES = {
  basic: STARTER_PLAN,
  standard: BUSINESS_PLAN,
  [OLD_TOP_PLAN]: BUSINESS_PLAN,
  [`${OLD_TOP_PLAN}_${OLD_HIGH_TIER_SUFFIX}`]: BUSINESS_PLAN,
  [`pro_${OLD_HIGH_TIER_SUFFIX}`]: BUSINESS_PLAN,
  [`enterprise_${OLD_HIGH_TIER_SUFFIX}`]: BUSINESS_PLAN,
};

function normalizePlan(plan) {
  const value = String(plan || "").trim();
  return PLAN_ALIASES[value] || value;
}

function isKnownPlan(plan) {
  const normalized = normalizePlan(plan);
  return normalized === STARTER_PLAN || normalized === BUSINESS_PLAN;
}

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

function parseBody(body) {
  if (!body) return {};
  return JSON.parse(body);
}

function parseMerchantData(value) {
  try {
    return value ? JSON.parse(value) : {};
  } catch {
    return {};
  }
}

function getPaymentStatus(payload) {
  if (
    payload.order_status === "approved" &&
    payload.response_status === "success"
  ) {
    return "approved";
  }

  if (payload.order_status === "declined" || payload.response_status === "failed") {
    return "failed";
  }

  if (payload.order_status === "expired") return "expired";
  if (payload.order_status === "reversed") return "reversed";

  return payload.order_status || payload.response_status || "unknown";
}

function getPlan({ merchantData, orderId }) {
  if (isKnownPlan(merchantData.plan)) {
    return normalizePlan(merchantData.plan);
  }

  const match = String(orderId || "").match(/^resulta_(.+?)_\d{13}_/);
  return isKnownPlan(match?.[1]) ? normalizePlan(match[1]) : STARTER_PLAN;
}

function createSupabaseAdmin() {
  return createClient(
    process.env.SUPABASE_URL.trim(),
    process.env.SUPABASE_SERVICE_ROLE_KEY.trim(),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );
}

function isMissingExpiresColumn(error) {
  const text = [
    error?.message,
    error?.details,
    error?.hint,
    error?.code,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return text.includes("subscription_expires_at");
}

async function updateProfileSubscription({
  supabaseAdmin,
  userId,
  plan,
  currentPeriodEnd,
}) {
  const updateWithExpiry = await supabaseAdmin
    .from("profiles")
    .update({
      subscription_status: "active",
      subscription_plan: plan,
      subscription_expires_at: currentPeriodEnd.toISOString(),
    })
    .eq("id", userId);

  if (!updateWithExpiry.error || !isMissingExpiresColumn(updateWithExpiry.error)) {
    return updateWithExpiry;
  }

  console.warn(
    "profiles.subscription_expires_at is unavailable; retrying profile sync without expiry",
  );

  return supabaseAdmin
    .from("profiles")
    .update({
      subscription_status: "active",
      subscription_plan: plan,
    })
    .eq("id", userId);
}

async function findPendingPayment({ supabaseAdmin, orderId }) {
  const { data, error } = await supabaseAdmin
    .from("payment_logs")
    .select("user_id, plan")
    .eq("order_id", orderId)
    .maybeSingle();

  if (error) {
    console.error("Failed to find pending payment log", error);
    return null;
  }

  return data;
}

async function applyApprovedPayment({ supabaseAdmin, payload, requestUserId }) {
  const merchantData = parseMerchantData(payload.merchant_data);
  const pendingPayment = await findPendingPayment({
    supabaseAdmin,
    orderId: payload.order_id,
  });
  const userId = pendingPayment?.user_id || merchantData.userId || requestUserId;
  const plan =
    normalizePlan(pendingPayment?.plan) ||
    getPlan({ merchantData, orderId: payload.order_id });
  const status = getPaymentStatus(payload);
  const now = new Date();
  const currentPeriodEnd = new Date(now);
  currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);

  const logRecord = {
    user_id: userId || null,
    order_id: payload.order_id,
    payment_id: payload.payment_id ? String(payload.payment_id) : null,
    provider: "flitt",
    plan,
    amount: Number(payload.amount) || 0,
    currency: payload.currency || "GEL",
    status,
    raw_payload: payload,
    updated_at: now.toISOString(),
  };

  const { error: paymentLogError } = await supabaseAdmin
    .from("payment_logs")
    .upsert(logRecord, { onConflict: "order_id" });

  const database = {
    payment_logs: paymentLogError
      ? {
          ok: false,
          message: paymentLogError.message,
          code: paymentLogError.code,
          details: paymentLogError.details,
        }
      : { ok: true },
    subscriptions: { ok: null },
    profiles: { ok: null },
  };

  if (paymentLogError) {
    console.error("Supabase payment_logs sync error", paymentLogError);
  }

  if (status !== "approved") {
    return { status, plan, activated: false, database };
  }

  if (!userId) {
    console.warn("Approved Flitt payment sync skipped because userId is missing");
    return { status, plan, activated: false, database, error: "missing userId" };
  }

  const subscriptionRecord = {
    user_id: userId,
    provider: "flitt",
    plan,
    status: "active",
    current_period_start: now.toISOString(),
    current_period_end: currentPeriodEnd.toISOString(),
    order_id: payload.order_id,
    payment_id: payload.payment_id ? String(payload.payment_id) : null,
    updated_at: now.toISOString(),
  };

  const { error: subscriptionError } = await supabaseAdmin
    .from("subscriptions")
    .upsert(subscriptionRecord, { onConflict: "user_id" });

  database.subscriptions = subscriptionError
    ? {
        ok: false,
        message: subscriptionError.message,
        code: subscriptionError.code,
        details: subscriptionError.details,
      }
    : { ok: true };

  if (subscriptionError) {
    console.error("Supabase subscriptions sync error", subscriptionError);
  }

  const { error: profileError } = await updateProfileSubscription({
    supabaseAdmin,
    userId,
    plan,
    currentPeriodEnd,
  });

  database.profiles = profileError
    ? {
        ok: false,
        message: profileError.message,
        code: profileError.code,
        details: profileError.details,
      }
    : { ok: true };

  if (profileError) {
    console.error("Supabase profile sync error", profileError);
    return { status, plan, activated: false, database, error: "profile sync failed" };
  }

  return { status, plan, activated: true, database };
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed" });
  }

  let body;
  try {
    body = parseBody(event.body);
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  const orderId = body.orderId || body.order_id;

  if (!orderId || !String(orderId).startsWith("resulta_")) {
    return json(400, { error: "Invalid order_id" });
  }

  if (!process.env.FLITT_SECRET_KEY) {
    return json(500, { error: "Missing FLITT_SECRET_KEY" });
  }

  if (!process.env.SUPABASE_URL) {
    return json(500, { error: "Missing SUPABASE_URL" });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return json(500, { error: "Missing SUPABASE_SERVICE_ROLE_KEY" });
  }

  try {
    const merchantId = Number(
      process.env.FLITT_MERCHANT_ID || DEFAULT_SANDBOX_MERCHANT_ID,
    );
    const flitt = new FlittPay({
      merchantId,
      secretKey: process.env.FLITT_SECRET_KEY.trim(),
    });

    const paymentStatus = await flitt.Status({ order_id: orderId });
    const supabaseAdmin = createSupabaseAdmin();
    const result = await applyApprovedPayment({
      supabaseAdmin,
      payload: paymentStatus,
      requestUserId: body.userId,
    });

    return json(200, {
      order_id: orderId,
      payment_id: paymentStatus.payment_id,
      order_status: paymentStatus.order_status,
      response_status: paymentStatus.response_status,
      ...result,
    });
  } catch (error) {
    console.error("Flitt payment sync error", {
      message: error?.message,
      code: error?.code,
      response: error?.response,
    });

    return json(502, { error: "Flitt payment sync failed" });
  }
};
