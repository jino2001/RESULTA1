const crypto = require("crypto");
const FlittPay = require("@flittpayments/flitt-node-js-sdk");
const { createClient } = require("@supabase/supabase-js");

const PLAN_PRICES = {
  starter_999: {
    label: "Start",
    amount: 999,
    displayPrice: "9.99₾",
  },
  basic: {
    label: "Basic",
    amount: 999,
    displayPrice: "9.99₾",
  },
  standard: {
    label: "Standard",
    amount: 1999,
    displayPrice: "19.99₾",
  },
  premium: {
    label: "Premium",
    amount: 3999,
    displayPrice: "39.99₾",
  },
};

const DEFAULT_SANDBOX_MERCHANT_ID = "1549901";

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const parseBody = (body) => {
  if (!body) return {};
  return JSON.parse(body);
};

function createSupabaseAdmin() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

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

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed" });
  }

  let payload;
  try {
    payload = parseBody(event.body);
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  const { plan, userId, email } = payload;
  const selectedPlan = PLAN_PRICES[plan];

  if (!selectedPlan) {
    return json(400, { error: "Invalid plan" });
  }

  if (!process.env.FLITT_SECRET_KEY) {
    return json(500, { error: "Missing FLITT_SECRET_KEY" });
  }

  if (!process.env.SITE_URL) {
    return json(500, { error: "Missing SITE_URL" });
  }

  const orderId = `resulta_${plan}_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const siteUrl = process.env.SITE_URL.replace(/\/$/, "");
  const merchantId = Number(
    process.env.FLITT_MERCHANT_ID || DEFAULT_SANDBOX_MERCHANT_ID,
  );

  const supabaseAdmin = createSupabaseAdmin();

  if (supabaseAdmin) {
    const { error: pendingPaymentError } = await supabaseAdmin
      .from("payment_logs")
      .upsert(
        {
          user_id: userId || null,
          order_id: orderId,
          provider: "flitt",
          plan,
          amount: selectedPlan.amount,
          currency: "GEL",
          status: "created",
          raw_payload: {
            source: "checkout_created",
            email: email || null,
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "order_id" },
      );

    if (pendingPaymentError) {
      console.error("Failed to create pending payment log", pendingPaymentError);
    }
  } else {
    console.warn("Skipping pending payment log because Supabase admin env is missing");
  }

  const requestData = {
    order_id: orderId,
    order_desc: `Resulta ${selectedPlan.label} subscription`,
    currency: "GEL",
    amount: String(selectedPlan.amount),
    response_url: `${siteUrl}/.netlify/functions/flitt-return`,
    server_callback_url: `${siteUrl}/.netlify/functions/flitt-callback`,
    merchant_data: JSON.stringify({
      plan,
      userId,
      email,
      source: "resulta",
    }),
  };

  try {
    const flitt = new FlittPay({
      merchantId,
      secretKey: process.env.FLITT_SECRET_KEY.trim(),
    });

    const data = await flitt.Checkout(requestData);
    const checkoutUrl = data?.checkout_url || data?.response?.checkout_url;
    const paymentId = data?.payment_id || data?.response?.payment_id;

    if (!checkoutUrl) {
      return json(502, {
        error: "Flitt checkout URL was not created",
        details: data,
      });
    }

    return json(200, {
      order_id: orderId,
      checkout_url: checkoutUrl,
      payment_id: paymentId,
      plan,
      amount: selectedPlan.amount,
      displayPrice: selectedPlan.displayPrice,
    });
  } catch (error) {
    console.error("Flitt SDK error", {
      message: error?.message,
      status: error?.status,
      code: error?.code,
    });

    return json(502, { error: "Flitt SDK error" });
  }
};
