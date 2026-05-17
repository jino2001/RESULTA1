export const FREE_REQUEST_SUCCESS_MESSAGE =
  "მოთხოვნა წარმატებით გაიგზავნა. ადმინისტრატორი მალე განიხილავს.";
export const FREE_REQUEST_DUPLICATE_MESSAGE =
  "ამ პაკეტზე მოთხოვნა უკვე გაგზავნილია";
export const FREE_REQUEST_USED_MESSAGE = "უფასო პაკეტი უკვე გამოყენებული გაქვთ";
export const FREE_REQUEST_DUPLICATE_OR_USED_MESSAGE =
  "ამ პაკეტზე მოთხოვნა უკვე გაგზავნილია ან უკვე გამოყენებული გაქვთ";
export const FREE_REQUEST_ERROR_MESSAGE = "მოთხოვნის გაგზავნა ვერ მოხერხდა";
export const FREE_REQUEST_PLAN_ID = "business_1999";

export const logSupabaseError = (message, error) => {
  console.error(message, {
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
    code: error?.code,
  });
};

const missingColumnFromError = (error, allowedColumns) => {
  const haystack = [error?.message, error?.details, error?.hint]
    .filter(Boolean)
    .join(" ");

  return allowedColumns.find((column) => haystack.includes(column)) || "";
};

export const isDuplicateRequestError = (error) =>
  error?.code === "23505" || /duplicate key/i.test(error?.message || "");

export const getFreeRequestProfileState = (profile) => {
  if (!profile) return null;

  if (
    profile.subscription_source === "admin_free_request" ||
    Boolean(profile.trial_started_at)
  ) {
    return "used";
  }

  return null;
};

export const getFreeRequestAvailability = async ({
  supabase,
  userId,
  profile,
  requestedPlan = FREE_REQUEST_PLAN_ID,
}) => {
  if (!userId) {
    throw new Error("Authenticated user id is required");
  }

  if (requestedPlan !== FREE_REQUEST_PLAN_ID) {
    return { available: false, state: "unavailable", message: "" };
  }

  const profileState = getFreeRequestProfileState(profile);

  const { data, error } = await supabase
    .from("subscription_requests")
    .select("*")
    .eq("user_id", userId)
    .eq("requested_plan", requestedPlan)
    .eq("request_type", "free_trial")
    .in("status", ["pending", "approved"])
    .order("created_at", { ascending: false });

  if (error) throw error;

  const requests = data || [];

  if (requests.some((request) => request.status === "approved") || profileState === "used") {
    return {
      available: false,
      state: "used",
      message: FREE_REQUEST_USED_MESSAGE,
      request: requests.find((request) => request.status === "approved") || null,
    };
  }

  const pendingRequest = requests.find((request) => request.status === "pending");

  if (pendingRequest) {
    return {
      available: false,
      state: "pending",
      message: FREE_REQUEST_DUPLICATE_MESSAGE,
      request: pendingRequest,
    };
  }

  return { available: true, state: "available", message: "" };
};

export const createFreeSubscriptionRequest = async ({
  supabase,
  userId,
  requestedPlan,
  requestedDays = 30,
  userNote = "",
  profile = null,
}) => {
  if (!userId) {
    throw new Error("Authenticated user id is required");
  }

  const plan = requestedPlan || "paid";

  if (plan !== FREE_REQUEST_PLAN_ID) {
    return { ok: false, unavailable: true };
  }

  const availability = await getFreeRequestAvailability({
    supabase,
    userId,
    profile,
    requestedPlan: plan,
  });

  if (!availability.available) {
    return {
      ok: false,
      duplicate: availability.state === "pending",
      used: availability.state === "used",
      availability,
    };
  }

  const { data, error } = await supabase
    .from("subscription_requests")
    .insert({
      user_id: userId,
      profile_id: userId,
      requested_plan: plan,
      requested_days: requestedDays,
      request_type: "free_trial",
      status: "pending",
      user_note: userNote || null,
    })
    .select("*")
    .single();

  if (error) {
    if (isDuplicateRequestError(error)) {
      return { ok: false, duplicateOrUsed: true };
    }

    throw error;
  }

  return { ok: true, request: data };
};

export const updateProfileWithOptionalColumns = async ({
  supabase,
  profileId,
  updates,
  optionalColumns,
}) => {
  let nextUpdates = { ...updates };
  const optional = [...optionalColumns];

  for (let attempt = 0; attempt <= optionalColumns.length; attempt += 1) {
    const { error } = await supabase
      .from("profiles")
      .update(nextUpdates)
      .eq("id", profileId);

    if (!error) return;

    const missingColumn = missingColumnFromError(error, optional);

    if (!missingColumn) throw error;

    console.warn(`Skipping missing optional profiles column: ${missingColumn}`, {
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
      code: error?.code,
    });

    nextUpdates = Object.fromEntries(
      Object.entries(nextUpdates).filter(([key]) => key !== missingColumn),
    );
    optional.splice(optional.indexOf(missingColumn), 1);
  }
};
