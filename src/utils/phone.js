export const normalizeOptionalPhone = (value = "") =>
  typeof value === "string" ? value.trim() : "";

export const isValidOptionalPhone = (value = "") => {
  const phone = normalizeOptionalPhone(value);
  if (!phone) return true;

  const digitCount = (phone.match(/\d/g) || []).length;
  return /^[\d\s()+-]+$/.test(phone) && digitCount >= 7 && digitCount <= 20;
};
