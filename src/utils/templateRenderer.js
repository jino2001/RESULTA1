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
  const currency = options.currency ?? "₾";
  const includeUnit = Boolean(options.includeUnit);
  const emptyValue = options.emptyValue ?? "";
  const labels = {
    index: "N",
    description: "დასახელება",
    quantity: "რაოდენობა",
    unit: "ერთეული",
    unitPrice: "ერთ. ფასი",
    total: "ჯამი",
    ...options.labels,
  };
  const displayValue = (value) =>
    value === null || value === undefined || String(value).trim() === ""
      ? emptyValue
      : value;
  const moneyWithCurrency = (value) => {
    const formatted = formatMoney(value);
    if (!formatted) return emptyValue;
    return currency ? `${formatted} ${currency}` : formatted;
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
            item.totalPrice ??
            item.total ??
            (hasNumericAmount ? Number(quantity) * Number(unitPrice) : "");

          return `
            <tr>
              <td>${index + 1}</td>
              <td>${escapeHtml(displayValue(item.description || item.name || item.title || ""))}</td>
              <td>${escapeHtml(displayValue(quantity))}</td>
              ${includeUnit ? `<td>${escapeHtml(displayValue(item.unit ?? item.unitName ?? ""))}</td>` : ""}
              <td>${escapeHtml(moneyWithCurrency(unitPrice))}</td>
              <td>${escapeHtml(moneyWithCurrency(total))}</td>
            </tr>
          `;
        })
        .join("")
    : `
        <tr>
          <td colspan="${includeUnit ? 6 : 5}">ჩანაწერები არ არის</td>
        </tr>
      `;

  return `
    <table class="items-table">
      <thead>
        <tr>
          <th>${escapeHtml(labels.index)}</th>
          <th>${escapeHtml(labels.description)}</th>
          <th>${escapeHtml(labels.quantity)}</th>
          ${includeUnit ? `<th>${escapeHtml(labels.unit)}</th>` : ""}
          <th>${escapeHtml(labels.unitPrice)}</th>
          <th>${escapeHtml(labels.total)}</th>
        </tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
  `;
};

export const renderClausesHtml = (clauses = []) => {
  const articles = Array.isArray(clauses) ? clauses : [];
  if (!articles.length) return "";

  return `
    <section class="contract-clauses">
      ${articles
        .map((article, articleIndex) => {
          const articleNo = articleIndex + 1;
          const subClauses = article.clauses || article.subclauses || article.subClauses || [];

          return `
            <article class="contract-clause">
              <h3>მუხლი ${articleNo}. ${escapeHtml(article.title || "დამატებითი პირობა")}</h3>
              <div class="contract-subclauses">
                ${subClauses
                  .map((clause, clauseIndex) => {
                    const text = clause.text || clause.content || "";
                    return `
                      <p class="contract-subclause">
                        <strong>${articleNo}.${clauseIndex + 1}</strong>
                        <span>${escapeHtml(text)}</span>
                      </p>
                    `;
                  })
                  .join("")}
              </div>
            </article>
          `;
        })
        .join("")}
    </section>
  `;
};

const appendClausesToRenderedHtml = (renderedHtml, clausesHtml) => {
  if (!clausesHtml) return renderedHtml;
  if (/<\/main\s*>/i.test(renderedHtml)) {
    return renderedHtml.replace(/<\/main\s*>/i, `${clausesHtml}</main>`);
  }
  return `${renderedHtml}${clausesHtml}`;
};

export const renderTemplate = (html = "", data = {}) =>
  {
    const source = String(html || "");
    const clausesHtml = renderClausesHtml(data.clauses || data.contractClauses || []);
    const hasClausesPlaceholder = /\{\{\s*clauses\s*\}\}/.test(source);
    const placeholderFallback = Object.prototype.hasOwnProperty.call(data, "placeholderFallback")
      ? data.placeholderFallback
      : "";
    const rendered = source.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (match, path) => {
      if (path === "items") return renderItemsTable(data.items, data.itemsOptions || {});
      if (path === "items_table") {
        return renderItemsTable(data.items, {
          includeUnit: true,
          currency: "",
          emptyValue: placeholderFallback,
          labels: {
            index: "№",
            description: "დასახელება",
            quantity: "რაოდენობა",
            unit: "ერთეული",
            unitPrice: "ერთეულის ფასი",
            total: "ჯამი",
          },
          ...(data.itemsTableOptions || {}),
        });
      }
      if (path === "clauses") return clausesHtml;

      const value = getValueByPath(data, path);
      const normalizedValue =
        value === null || value === undefined || String(value).trim() === ""
          ? placeholderFallback
          : value;
      return escapeHtml(normalizedValue);
    });

    return hasClausesPlaceholder ? rendered : appendClausesToRenderedHtml(rendered, clausesHtml);
  };

export const buildDocumentHtml = ({ html = "", css = "", data = {} } = {}) => `<!doctype html>
<html lang="ka">
<head>
  <meta charset="UTF-8" />
  <style>${String(css || "")}</style>
</head>
<body>${renderTemplate(html, data)}</body>
</html>`;
