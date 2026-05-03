export const escapeHtml = (value) => {
  if (value === null || value === undefined) return "";

  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

export const getValueByPath = (object, path) => {
  if (!object || !path) return "";

  return String(path)
    .split(".")
    .reduce((value, key) => {
      if (value === null || value === undefined) return "";
      return value[key];
    }, object);
};

const formatMoney = (value) => {
  if (value === null || value === undefined || value === "") return "";

  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  return number.toFixed(2);
};

export const renderItemsTable = (items = [], options = {}) => {
  const rows = Array.isArray(items) ? items : [];
  const currency = options.currency || "₾";
  const labels = {
    index: "N",
    description: "დასახელება",
    quantity: "რაოდენობა",
    unitPrice: "ერთ. ფასი",
    total: "ჯამი",
    ...options.labels,
  };

  const bodyRows = rows.length
    ? rows
        .map((item, index) => {
          const quantity = item.quantity ?? item.qty ?? "";
          const unitPrice = item.unitPrice ?? item.price ?? "";
          const hasNumericAmount =
            quantity !== "" &&
            unitPrice !== "" &&
            Number.isFinite(Number(quantity)) &&
            Number.isFinite(Number(unitPrice));
          const total =
            item.total ??
            (hasNumericAmount ? Number(quantity) * Number(unitPrice) : "");

          return `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeHtml(item.description || item.name || item.title || "")}</td>
              <td>${escapeHtml(quantity)}</td>
              <td>${escapeHtml(formatMoney(unitPrice))} ${escapeHtml(currency)}</td>
              <td>${escapeHtml(formatMoney(total))} ${escapeHtml(currency)}</td>
            </tr>
          `;
        })
        .join("")
    : `
        <tr>
          <td colspan="5">ჩანაწერები არ არის</td>
        </tr>
      `;

  return `
    <table class="items-table">
      <thead>
        <tr>
          <th>${escapeHtml(labels.index)}</th>
          <th>${escapeHtml(labels.description)}</th>
          <th>${escapeHtml(labels.quantity)}</th>
          <th>${escapeHtml(labels.unitPrice)}</th>
          <th>${escapeHtml(labels.total)}</th>
        </tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
  `;
};

export const renderTemplate = (html = "", data = {}) =>
  String(html || "").replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (match, path) => {
    if (path === "items") return renderItemsTable(data.items, data.itemsOptions || {});

    const value = getValueByPath(data, path);
    return escapeHtml(value ?? "");
  });

export const buildDocumentHtml = ({ html = "", css = "", data = {} } = {}) => `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>${String(css || "")}</style>
</head>
<body>${renderTemplate(html, data)}</body>
</html>`;
