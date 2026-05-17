export const FREE_REQUEST_SUCCESS_MESSAGE =
  "მოთხოვნა წარმატებით გაიგზავნა. ადმინისტრატორი მალე განიხილავს.";
export const FREE_REQUEST_DUPLICATE_MESSAGE =
  "ამ პაკეტზე მოთხოვნა უკვე გაგზავნილია";
export const FREE_REQUEST_ERROR_MESSAGE = "მოთხოვნის გაგზავნა ვერ მოხერხდა";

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

export const createFreeSubscriptionRequest = async ({
  supabase,
  userId,
  requestedPlan,
  requestedDays = 30,
  userNote = "",
}) => {
  if (!userId) {
    throw new Error("Authenticated user id is required");
  }

  const plan = requestedPlan || "paid";

  const { data: existingRequest, error: duplicateError } = await supabase
    .from("subscription_requests")
    .select("id")
    .eq("user_id", userId)
    .eq("requested_plan", plan)
    .eq("status", "pending")
    .maybeSingle();

  if (duplicateError) throw duplicateError;

  if (existingRequest) {
    return { ok: false, duplicate: true };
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

  if (error) throw error;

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

