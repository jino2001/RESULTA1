// ===================== rentalContractPdf.js =====================
import jsPDF from "jspdf";
import { loadGeorgianFont } from "../utils/pdfFontLoader";
import { getPdfImageType, optimizeImageForPdf } from "../utils/pdfImageOptimizer";
import { getPDFTheme } from "./pdfDesigns";

const rentPricePeriodLabel = (period) => (period === "daily" ? "დღიურად" : "თვიურად");

export async function generateRentalPDF(data, clauses = [], settings, variant = "modern") {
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
  const pdfLogo = await optimizeImageForPdf(settings?.logo);

  const {
    landlordName,
    landlordId,
    landlordAddress,
    tenantName,
    tenantId,
    tenantAddress,
    propertyAddress,
    startDate,
    duration,
    price,
    pricePeriod,
  } = data;

  let y = 60;

  function ensureSpace(extra = 30) {
    if (y > pageHeight - extra) {
      doc.addPage();
      y = margin + 10;
    }
  }

  function addParagraph(text, fontSize = 10, lineHeight = 5.5) {
    doc.setFont("NotoGeo", "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(...theme.text);
    const lines = doc.splitTextToSize(text.trim(), pageWidth - margin * 2);

    for (const line of lines) {
      ensureSpace();
      doc.text(line, margin, y);
      y += lineHeight;
    }
    y += 2;
  }

  function addSectionTitle(title, number = null) {
    ensureSpace(18);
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
    doc.setFontSize(10);
    doc.setTextColor(...theme.text);

    subClauses.forEach((item, subIndex) => {
      const number = `${articleNo}.${subIndex + 1}`;
      const lines = doc.splitTextToSize(item, pageWidth - margin * 2 - numberWidth);
      ensureSpace(lines.length * 5.5 + 6);
      doc.setFont("NotoGeo", "bold");
      doc.text(number, margin, y);
      doc.setFont("NotoGeo", "normal");
      doc.text(lines, margin + numberWidth, y, { lineHeightFactor: 1.35 });
      y += lines.length * 5.5 + 3;
    });

    y += 2;
  }

  function addNestedSubClause(articleNo, subNo, content) {
    const cleanContent = String(content || "").trim();
    const text = cleanContent || "-";
    const numberWidth = 14;
    doc.setFont("NotoGeo", "normal");
    doc.setFontSize(9.6);
    doc.setTextColor(...theme.text);
    const number = `${articleNo}.${subNo}`;
    const lines = doc.splitTextToSize(text, pageWidth - margin * 2 - numberWidth);
    ensureSpace(lines.length * 5.3 + 6);
    doc.setFont("NotoGeo", "bold");
    doc.text(number, margin + 4, y);
    doc.setFont("NotoGeo", "normal");
    doc.text(lines, margin + 4 + numberWidth, y, { lineHeightFactor: 1.35 });
    y += lines.length * 5.3 + 3;

    y += 1;
  }

  // ==========================================================
  // HEADER SECTION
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

  // TITLE
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...headerPrimary);
  doc.text("ქირავნობის ხელშეკრულება", pageWidth / 2, 14.5, { align: "center" });

  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(6.6);
  doc.setTextColor(...headerMuted);
  doc.text("დოკუმენტის ID", margin, 28);
  doc.text("თარიღი", pageWidth - margin, 28, { align: "right" });
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...headerValue);
  doc.text(Date.now().toString().slice(-8), margin, 34);
  doc.text(new Date().toLocaleDateString("ka-GE"), pageWidth - margin, 34, {
    align: "right",
  });

  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, 48, "F");
  doc.setFillColor(...theme.header);
  doc.rect(0, 0, 5, 60, "F");
  if (pdfLogo) {
    try {
      const type = getPdfImageType(pdfLogo);
      doc.addImage(pdfLogo, type, margin, 15, 22, 22);
    } catch {}
  }
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(22);
  doc.setTextColor(...theme.text);
  doc.text("ქირავნობის ხელშეკრულება", margin + 28, 25);
  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...theme.muted);
  doc.text(`დოკუმენტის ID: ${Date.now().toString().slice(-8)}`, margin, 42);
  doc.text(`თარიღი: ${new Date().toLocaleDateString("ka-GE")}`, pageWidth - margin, 42, {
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
  doc.text("ქირავნობის ხელშეკრულება", pageWidth / 2, 14.5, { align: "center" });
  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(6.6);
  doc.setTextColor(...headerMuted);
  doc.text("დოკუმენტის ID", margin, 28);
  doc.text("თარიღი", pageWidth - margin, 28, { align: "right" });
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...headerValue);
  doc.text(Date.now().toString().slice(-8), margin, 34);
  doc.text(new Date().toLocaleDateString("ka-GE"), pageWidth - margin, 34, { align: "right" });
  doc.setFillColor(...theme.bg);
  doc.rect(0, headerH, pageWidth, 48 - headerH, "F");

  // ==========================================================
  // PARTIES SECTION
  // ==========================================================
  y = 48;
  doc.setDrawColor(...theme.line);
  doc.line(margin, y, pageWidth - margin, y);
  y += 9;

  addSectionTitle("მხარეები და ზოგადი დებულებები");

  addParagraph(
    `წინამდებარე ქირავნობის ხელშეკრულება დადებულია გამქირავებელსა და დამქირავებელს შორის. ხელშეკრულების საფუძველზე გამქირავებელი გადასცემს ქონებას დროებით სარგებლობაში, ხოლო დამქირავებელი იღებს ვალდებულებას გამოიყენოს ქონება შეთანხმებული პირობებით და გადაიხადოს ქირა დადგენილი წესით.`,
    9.2,
    5,
  );
  y += 2;

  const colWidth = (pageWidth - margin * 2) / 2;

  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...theme.accent);
  doc.text("გამქირავებელი", margin, y);

  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...theme.text);
  y += 5;
  doc.text(`${landlordName || ""}`, margin, y);
  doc.text(`პ/ნ: ${landlordId || ""}`, margin, y + 4.5);
  doc.text(`მის: ${landlordAddress || ""}`, margin, y + 9);

  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...theme.accent);
  doc.text("დამქირავებელი", margin + colWidth, y - 5);

  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...theme.text);
  doc.text(`${tenantName || ""}`, margin + colWidth, y);
  doc.text(`პ/ნ: ${tenantId || ""}`, margin + colWidth, y + 4.5);
  doc.text(`მის: ${tenantAddress || ""}`, margin + colWidth, y + 9);

  y += 22;

  // ==========================================================
  // PROPERTY & TERMS
  // ==========================================================
  addSectionTitle("ქირავნობის ობიექტი და ძირითადი პირობები");

  doc.setFillColor(...theme.soft);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 25, 2, 2, "F");

  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...theme.muted);
  doc.text("ობიექტი და პირობები", margin + 5, y + 7);

  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...theme.text);
  doc.text(`მისამართი: ${propertyAddress || ""}`, margin + 5, y + 14);
  doc.text(`ვადა: ${startDate || ""} (${duration || ""})`, margin + 5, y + 20);
  doc.text(
    `ფასი: ${price || "0"} GEL (${rentPricePeriodLabel(pricePeriod)})`,
    pageWidth - margin - 5,
    y + 20,
    { align: "right" }
  );

  y += 35;

  // ==========================================================
  // CLAUSES
  // ==========================================================
  clauses.forEach((clause, index) => {
    ensureSpace(35);
    addSectionTitle(clause.title, index + 1);
    (clause.subClauses || []).forEach((subClause, subIndex) => {
      addNestedSubClause(index + 1, subIndex + 1, subClause.text || subClause.content);
    });
    y += 2;
  });

  // ==========================================================
  // SIGNATURES
  // ==========================================================
  ensureSpace(50);
  y += 10;
  addSectionTitle("მხარეთა ხელმოწერები");

  doc.setDrawColor(...theme.line);
  doc.line(margin, y, margin + 65, y);
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(9);
  doc.text("გამქირავებელი", margin, y + 5);
  doc.setFont("NotoGeo", "normal");
  doc.text(landlordName || "", margin, y + 10);

  doc.line(pageWidth - margin - 65, y, pageWidth - margin, y);
  doc.setFont("NotoGeo", "bold");
  doc.text("დამქირავებელი", pageWidth - margin - 65, y + 5);
  doc.setFont("NotoGeo", "normal");
  doc.text(tenantName || "", pageWidth - margin - 65, y + 10);

  // ==========================================================
  // FOOTER
  // ==========================================================
  doc.setFontSize(8);
  doc.setTextColor(...theme.muted);
  doc.text(
    "Generated by Invoice Studio - 2025",
    pageWidth / 2,
    pageHeight - 10,
    { align: "center" },
  );

  doc.save(`contract_${tenantName || "client"}.pdf`);
}
