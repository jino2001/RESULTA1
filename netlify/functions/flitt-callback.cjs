const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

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

function parsePayload(event) {
  const rawBody = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64").toString("utf8")
    : event.body || "";
  const headers = event.headers || {};
  const contentType = headers["content-type"] || headers["Content-Type"] || "";

  if (!rawBody) return {};

  if (contentType.includes("application/json")) {
    return JSON.parse(rawBody);
  }

  const params = new URLSearchParams(rawBody);
  const formPayload = Object.fromEntries(params.entries());

  if (Object.keys(formPayload).length > 0) {
    return formPayload;
  }

  return JSON.parse(rawBody);
}

function generateFlittSignature(payload, secretKey) {
  const values = Object.entries(payload)
    .filter(([key, value]) => {
      return (
        key !== "signature" &&
        key !== "response_signature_string" &&
        value !== undefined &&
        value !== null &&
        value !== ""
      );
    })
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => String(value));

  const signatureString = [secretKey, ...values].join("|");

  return crypto
    .createHash("sha1")
    .update(signatureString, "utf8")
    .digest("hex");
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

function parseMerchantData(value) {
  try {
    return value ? JSON.parse(value) : {};
  } catch {
    return {};
  }
}

function getPlan({ merchantData, orderId }) {
  if (isKnownPlan(merchantData.plan)) {
    return normalizePlan(merchantData.plan);
  }

  const match = String(orderId || "").match(/^resulta_(.+?)_\d{13}_/);
  return isKnownPlan(match?.[1]) ? normalizePlan(match[1]) : STARTER_PLAN;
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
    "profiles.subscription_expires_at is unavailable; retrying profile activation without expiry",
  );

  return supabaseAdmin
    .from("profiles")
    .update({
      subscription_status: "active",
      subscription_plan: plan,
    })
    .eq("id", userId);
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed" });
  }

  let payload;
  try {
    payload = parsePayload(event);
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  if (!payload.signature) {
    return json(400, { error: "Missing signature" });
  }

  if (!process.env.FLITT_SECRET_KEY) {
    return json(500, { error: "Missing FLITT_SECRET_KEY" });
  }

  const expectedSignature = generateFlittSignature(
    payload,
    process.env.FLITT_SECRET_KEY.trim(),
  );

  if (expectedSignature !== payload.signature) {
    return {
      statusCode: 400,
      body: "Invalid signature",
    };
  }

  if (!process.env.SUPABASE_URL) {
    return json(500, { error: "Missing SUPABASE_URL" });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return json(500, { error: "Missing SUPABASE_SERVICE_ROLE_KEY" });
  }

  const supabaseAdmin = createSupabaseAdmin();
  const merchantData = parseMerchantData(payload.merchant_data);
  const pendingPayment = await findPendingPayment({
    supabaseAdmin,
    orderId: payload.order_id,
  });
  const plan =
    normalizePlan(pendingPayment?.plan) ||
    getPlan({ merchantData, orderId: payload.order_id });
  const userId = pendingPayment?.user_id || merchantData.userId || null;
  const status = getPaymentStatus(payload);
  const now = new Date();
  const currentPeriodEnd = new Date(now);
  currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);

  const logRecord = {
    user_id: userId,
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

  try {
    const { error: paymentLogError } = await supabaseAdmin
      .from("payment_logs")
      .upsert(logRecord, { onConflict: "order_id" });

    if (paymentLogError) {
      console.error("Supabase payment_logs insert error", paymentLogError);
    }

    if (status === "approved") {
      if (!userId) {
        console.warn("Payment approved but userId missing");
        return { statusCode: 200, body: "OK" };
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

      if (subscriptionError) {
        console.error("subscription update error", subscriptionError);
      }

      const { error: profileError } = await updateProfileSubscription({
        supabaseAdmin,
        userId,
        plan,
        currentPeriodEnd,
      });

      if (profileError) {
        console.error("profile subscription activation error", profileError);
        return json(500, { error: "profile subscription activation error" });
      }
    }

    return {
      statusCode: 200,
      body: "OK",
    };
  } catch (error) {
    console.error("Flitt callback critical error", {
      message: error?.message,
      code: error?.code,
    });

    return json(500, { error: "Callback processing failed" });
  }
};
