const DEFAULT_MAX_SIZE = 320;
const DEFAULT_QUALITY = 0.72;
const SMALL_DATA_URL_LIMIT = 140_000;

const getImageMime = (value) => {
  const match = String(value || "").match(/^data:(image\/[a-zA-Z0-9.+-]+);/);
  return match?.[1] || "";
};

export const getPdfImageType = (value) => {
  const mime = getImageMime(value).toLowerCase();
  return mime.includes("png") ? "PNG" : "JPEG";
};

export const optimizeImageForPdf = async (
  source,
  {
    maxWidth = DEFAULT_MAX_SIZE,
    maxHeight = DEFAULT_MAX_SIZE,
    quality = DEFAULT_QUALITY,
    force = false,
  } = {},
) => {
  if (!source || typeof document === "undefined") return source || "";
  const sourceText = String(source);

  if (!force && sourceText.startsWith("data:image/") && sourceText.length <= SMALL_DATA_URL_LIMIT) {
    return sourceText;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      try {
        const width = img.naturalWidth || img.width || maxWidth;
        const height = img.naturalHeight || img.height || maxHeight;
        const ratio = Math.min(1, maxWidth / width, maxHeight / height);
        const targetWidth = Math.max(1, Math.round(width * ratio));
        const targetHeight = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve(sourceText);
      }
    };

    img.onerror = () => resolve(sourceText);
    img.src = sourceText;
  });
};
