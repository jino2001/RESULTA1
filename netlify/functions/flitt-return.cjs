const DEFAULT_SITE_URL = "https://geodocument.netlify.app";

function parseBody(event) {
  const query = event.queryStringParameters || {};
  const rawBody = event.body || "";
  const headers = event.headers || {};
  const contentType = headers["content-type"] || headers["Content-Type"] || "";

  let body = {};

  if (rawBody) {
    try {
      if (contentType.includes("application/json")) {
        body = JSON.parse(rawBody);
      } else {
        const params = new URLSearchParams(rawBody);
        body = Object.fromEntries(params.entries());
      }
    } catch {
      body = {};
    }
  }

  return {
    ...query,
    ...body,
  };
}

exports.handler = async function (event) {
  try {
    const payload = parseBody(event);

    const orderId = payload.order_id || "";
    const orderStatus = payload.order_status || "";
    const responseStatus = payload.response_status || "";
    const paymentId = payload.payment_id || "";

    console.log("Flitt browser return received", {
      order_id: orderId,
      order_status: orderStatus,
      response_status: responseStatus,
      payment_id: paymentId,
      method: event.httpMethod,
    });

    const siteUrl = process.env.SITE_URL || DEFAULT_SITE_URL;
    const redirectUrl = new URL("/payment/result", siteUrl);

    if (orderId) {
      redirectUrl.searchParams.set("order_id", orderId);
    }

    if (orderStatus) {
      redirectUrl.searchParams.set("order_status", orderStatus);
    }

    if (responseStatus) {
      redirectUrl.searchParams.set("response_status", responseStatus);
    }

    if (paymentId) {
      redirectUrl.searchParams.set("payment_id", paymentId);
    }

    return {
      statusCode: 303,
      headers: {
        Location: redirectUrl.toString(),
        "Cache-Control": "no-store",
      },
      body: "",
    };
  } catch (error) {
    console.error("Flitt return handler error:", error);

    const siteUrl = process.env.SITE_URL || DEFAULT_SITE_URL;

    return {
      statusCode: 303,
      headers: {
        Location: `${siteUrl}/payment/result?status=return_error`,
        "Cache-Control": "no-store",
      },
      body: "",
    };
  }
};
