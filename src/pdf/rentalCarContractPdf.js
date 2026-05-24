// ===================== rentalCarContractPdf.js =====================
import jsPDF from "jspdf";
import { loadGeorgianFont } from "../utils/pdfFontLoader";
import { getPdfImageType, optimizeImageForPdf } from "../utils/pdfImageOptimizer";
import { getPDFTheme } from "./pdfDesigns";

const rentPricePeriodLabel = (period) => (period === "daily" ? "დღიურად" : "თვიურად");

/**
 * @param {Object} data - form data
 * @param {Array} clauses - dynamic clauses [{ title, content, subClauses }]
 * @param {Object} settings - company settings
 */
export async function generateRentalCarPDF(data, clauses = [], settings, variant = "modern") {
  const doc = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });

  const margin = 20;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const theme = getPDFTheme(variant);
  const isMinimal = variant === "minimal_indigo";
  const headerH = isMinimal ? 46 : 44;
  const headerPrimary = isMinimal ? theme.text : [255, 255, 255];
  const headerMuted = isMinimal ? theme.muted : [220, 226, 235];
  const headerValue = isMinimal ? theme.accent : [255, 255, 255];

  await loadGeorgianFont(doc);
  doc.setFont("NotoGeo", "normal");
  const pdfLogo = await optimizeImageForPdf(settings?.logo);

  const {
    landlordName,
    landlordId,
    landlordAddress,
    tenantName,
    tenantId,
    tenantAddress,
    carInfo,
    startDate,
    duration,
    price,
    pricePeriod,
  } = data;

  // ==========================================================
  // HEADER
  // ==========================================================
  doc.setFillColor(...theme.header);
  doc.rect(0, 0, pageWidth, headerH, "F");
  doc.setFillColor(...theme.accent);
  doc.rect(0, headerH - 2.2, pageWidth, 2.2, "F");

  if (pdfLogo) {
    try {
      const type = getPdfImageType(pdfLogo);
      const logoBox = { x: margin, y: 5, w: 12, h: 12 };
      const props = doc.getImageProperties(pdfLogo);
      const scale = Math.min(logoBox.w / props.width, logoBox.h / props.height);
      const logoW = props.width * scale;
      const logoH = props.height * scale;
      const logoX = logoBox.x;
      const logoY = logoBox.y + (logoBox.h - logoH) / 2;
      doc.addImage(pdfLogo, type, logoX, logoY, logoW, logoH);
    } catch {}

    doc.setFont("NotoGeo", "normal");
    doc.setFontSize(5.8);
    doc.setTextColor(...headerMuted);
    const companyLines = doc.splitTextToSize(settings?.companyName || "", 34).slice(0, 2);
    if (companyLines.length) {
      doc.text(companyLines, margin + 6, 20.5, {
        align: "center",
        lineHeightFactor: 1.15,
      });
    }
  }

  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...headerPrimary);
  doc.text("მანქანის ქირავნობის ხელშეკრულება", pageWidth / 2, 14.5, {
    align: "center",
  });

  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(6.6);
  doc.setTextColor(...headerMuted);
  doc.text("დოკუმენტის No.", margin, 28);
  doc.text("თარიღი", pageWidth - margin, 28, { align: "right" });
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...headerValue);
  doc.text(String(Date.now()), margin, 34);
  doc.text(new Date().toLocaleDateString("ka-GE"), pageWidth - margin, 34, {
    align: "right",
  });

  doc.setFillColor(...theme.header);
  doc.rect(0, 0, pageWidth, 38, "F");
  doc.setFillColor(...theme.accent);
  doc.rect(0, 38, pageWidth, 2.2, "F");
  if (pdfLogo) {
    try {
      const type = getPdfImageType(pdfLogo);
      doc.addImage(pdfLogo, type, margin, 14, 22, 22);
    } catch {}
  }
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("მანქანის ქირავნობის ხელშეკრულება", pageWidth / 2, 25, {
    align: "center",
  });
  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(12);
  doc.setTextColor(...theme.muted);
  doc.text(`No. ${Date.now()}`, margin, 48);
  doc.text(new Date().toLocaleDateString("ka-GE"), pageWidth - margin, 48, {
    align: "right",
  });

  doc.setFillColor(...theme.header);
  doc.rect(0, 0, pageWidth, headerH, "F");
  doc.setFillColor(...theme.accent);
  doc.rect(0, headerH - 2.2, pageWidth, 2.2, "F");
  if (pdfLogo) {
    try {
      const type = getPdfImageType(pdfLogo);
      const logoBox = { x: margin, y: 5, w: 12, h: 12 };
      const props = doc.getImageProperties(pdfLogo);
      const scale = Math.min(logoBox.w / props.width, logoBox.h / props.height);
      doc.addImage(pdfLogo, type, logoBox.x, logoBox.y + (logoBox.h - props.height * scale) / 2, props.width * scale, props.height * scale);
    } catch {}
    doc.setFont("NotoGeo", "normal");
    doc.setFontSize(5.8);
    doc.setTextColor(...headerMuted);
    const companyLines = doc.splitTextToSize(settings?.companyName || "", 34).slice(0, 2);
    if (companyLines.length) {
      doc.text(companyLines, margin + 6, 20.5, { align: "center", lineHeightFactor: 1.15 });
    }
  }
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...headerPrimary);
  doc.text("მანქანის ქირავნობის ხელშეკრულება", pageWidth / 2, 14.5, { align: "center" });
  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(6.6);
  doc.setTextColor(...headerMuted);
  doc.text("დოკუმენტის No.", margin, 28);
  doc.text("თარიღი", pageWidth - margin, 28, { align: "right" });
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...headerValue);
  doc.text(String(Date.now()), margin, 34);
  doc.text(new Date().toLocaleDateString("ka-GE"), pageWidth - margin, 34, { align: "right" });
  doc.setFillColor(...theme.bg);
  doc.rect(0, headerH, pageWidth, 54 - headerH, "F");

  // ==========================================================
  // HELPERS - TEXT / PAGE BREAK
  // ==========================================================
  let y = 54;

  function ensurePageSpace(extra = 30) {
    if (y > pageHeight - extra) {
      doc.addPage();
      y = margin;
      doc.setFont("NotoGeo", "normal");
    }
  }

  function addParagraph(text, fontSize = 10.5, lineHeight = 5) {
    doc.setFontSize(fontSize);
    doc.setTextColor(...theme.text);
    const lines = doc.splitTextToSize(text.trim(), pageWidth - margin * 2);

    for (const line of lines) {
      ensurePageSpace();
      doc.text(line, margin, y);
      y += lineHeight;
    }
    y += 3;
  }

  function addSectionTitle(title, number = null) {
    ensurePageSpace(18);
    y += y > 58 ? 2 : 0;
    const cleanTitle = String(title || "").trim() || "დამატებითი პირობა";
    const label = number ? `მუხლი ${number}. ${cleanTitle}` : cleanTitle;
    doc.setFont("NotoGeo", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...theme.text);
    doc.text(label, margin, y);
    y += 2.8;
    doc.setDrawColor(...theme.accent);
    doc.setLineWidth(0.45);
    doc.line(margin, y, margin + 42, y);
    y += 6.5;
    doc.setFont("NotoGeo", "normal");
  }

  function splitSubClauses(content) {
    const text = String(content || "").trim();
    if (!text) return ["-"];
    return text
      .split(/(?<=[.!?])\s+|\n+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function addSubClauses(articleNo, content) {
    const subClauses = splitSubClauses(content);
    const numberWidth = 13;
    doc.setFont("NotoGeo", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(...theme.text);

    subClauses.forEach((item, subIndex) => {
      const number = `${articleNo}.${subIndex + 1}`;
      const lines = doc.splitTextToSize(item, pageWidth - margin * 2 - numberWidth);
      ensurePageSpace(lines.length * 5 + 6);
      doc.setFont("NotoGeo", "bold");
      doc.text(number, margin, y);
      doc.setFont("NotoGeo", "normal");
      doc.text(lines, margin + numberWidth, y, { lineHeightFactor: 1.35 });
      y += lines.length * 5 + 3;
    });

    y += 2;
  }

  function addNestedSubClause(articleNo, subNo, content) {
    const cleanContent = String(content || "").trim();
    const text = cleanContent || "-";
    const numberWidth = 14;
    doc.setFont("NotoGeo", "normal");
    doc.setFontSize(9.8);
    doc.setTextColor(...theme.text);
    const number = `${articleNo}.${subNo}`;
    const lines = doc.splitTextToSize(text, pageWidth - margin * 2 - numberWidth);
    ensurePageSpace(lines.length * 5 + 6);
    doc.setFont("NotoGeo", "bold");
    doc.text(number, margin + 4, y);
    doc.setFont("NotoGeo", "normal");
    doc.text(lines, margin + 4 + numberWidth, y, { lineHeightFactor: 1.35 });
    y += lines.length * 5 + 3;

    y += 1;
  }

  // ==========================================================
  // INTRO BLOCK
  // ==========================================================
  addSectionTitle("მხარეები და სატრანსპორტო საშუალება");

  addParagraph(`
წინამდებარე სატრანსპორტო საშუალების ქირავნობის ხელშეკრულება დადებულია ქვემოთ მითითებულ მხარეებს შორის:

გამქირავებელი: ${landlordName}, ს/ნ ${landlordId}, მისამართი: ${landlordAddress}.
დამქირავებელი: ${tenantName}, ს/ნ ${tenantId}, მისამართი: ${tenantAddress}.

ქირავნობის ობიექტია სატრანსპორტო საშუალება: ${carInfo}.
ქირავნობის ვადა იწყება ${startDate}-დან და გრძელდება ${duration}.
ქირავნობის საფასური შეადგენს ${price || "0"} ლარს (${rentPricePeriodLabel(pricePeriod)}), თუ მხარეები წერილობით სხვა პირობაზე არ შეთანხმდებიან.
`);

  y += 4;

  // ==========================================================
  // DYNAMIC CLAUSES (CORE CHANGE)
  // ==========================================================
  clauses.forEach((clause, index) => {
    ensurePageSpace(40);
    addSectionTitle(clause.title, index + 1);

    (clause.subClauses || []).forEach((subClause, subIndex) => {
      addNestedSubClause(index + 1, subIndex + 1, subClause.text || subClause.content);
    });
  });

  // ==========================================================
  // SIGNATURES
  // ==========================================================
  ensurePageSpace(60);
  y += 10;
  addSectionTitle("მხარეთა ხელმოწერები");

  const left = margin;
  const right = pageWidth - margin - 70;

  doc.setFontSize(8.5);
  doc.setDrawColor(...theme.line);
  doc.setTextColor(...theme.text);

  doc.line(left, y, left + 70, y);
  doc.line(right, y, right + 70, y);

  doc.text("გამქირავებელი", left, y + 7);
  doc.text("დამქირავებელი", right, y + 7);

  doc.setFontSize(10);
  doc.text(landlordName || "-", left, y + 15);
  doc.text(tenantName || "-", right, y + 15);

  // ==========================================================
  // FOOTER
  // ==========================================================
  doc.setFontSize(9);
  doc.setTextColor(220, 226, 235);
  doc.text(
    "Generated by Invoice Studio - 2025",
    pageWidth / 2,
    pageHeight - 10,
    { align: "center" },
  );

  doc.save(`rental_car_contract_${tenantName || "client"}.pdf`);
}
