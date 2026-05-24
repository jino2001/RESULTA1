export const profileSubscriptionSelect =
  "id, role, contact_phone, subscription_status, subscription_plan, subscription_expires_at";

export const hasProfileAccess = (profile) => {
  if (!profile) return false;

  if (String(profile.role || "").toLowerCase().trim() === "admin") return true;

  if (profile.subscription_status !== "active") return false;

  if (!profile.subscription_expires_at) return true;

  const expiresAt = new Date(profile.subscription_expires_at).getTime();
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
};

export const hasSubscriptionAccess = (subscription) => {
  if (!subscription || subscription.status !== "active") return false;

  if (!subscription.current_period_end) return true;

  const expiresAt = new Date(subscription.current_period_end).getTime();
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
};
