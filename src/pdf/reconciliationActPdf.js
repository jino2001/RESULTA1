import jsPDF from "jspdf";
import { loadGeorgianFont } from "../utils/pdfFontLoader";
import { optimizeImageForPdf } from "../utils/pdfImageOptimizer";
import { applyDocumentFrame, getPDFTheme } from "./pdfDesigns";

const safe = (value, fallback = "________________") =>
  value !== undefined && value !== null && String(value).trim() !== ""
    ? String(value)
    : fallback;

const amount = (value) => Number(value || 0).toFixed(2);

const underline = (value, width = 28) => {
  const text = value !== undefined && value !== null ? String(value).trim() : "";
  return text || "_".repeat(width);
};

const getDateParts = (value) => {
  if (!value) {
    return { year: "20__", month: "__", day: "__" };
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { year: "20__", month: "__", day: "__" };
  }

  return {
    year: String(date.getFullYear()),
    month: String(date.getMonth() + 1).padStart(2, "0"),
    day: String(date.getDate()).padStart(2, "0"),
  };
};

const getReconciliationDateText = (parts) => `${parts.year} წლის ${parts.day}/${parts.month}`;

export async function generateReconciliationActPDF(data, settings, variant = "modern") {
  const doc = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
  await loadGeorgianFont(doc);

  const theme = getPDFTheme(variant);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  const actNo = Date.now().toString().slice(-6);
  const pdfLogo = await optimizeImageForPdf(settings?.logo);

  const partyA = {
    role: "მიმწოდებელი",
    name: safe(data?.partyAName || settings?.companyName),
    code: safe(data?.partyACode || settings?.code || settings?.taxId),
    address: safe(data?.partyAAddress || settings?.address),
    director: safe(data?.partyADirector || settings?.director || settings?.representative),
  };

  const partyB = {
    role: "მყიდველი",
    name: safe(data?.partyBName),
    code: safe(data?.partyBCode),
    address: safe(data?.partyBAddress),
    director: safe(data?.partyBDirector),
  };

  const balanceDate = data?.balanceDate || data?.periodEnd || data?.periodStart;
  const closingBalance = amount(data?.closingBalance);
  const balanceWords = underline(data?.closingBalanceWords || data?.amountWords, 16);
  const dateParts = getDateParts(balanceDate);
  const balanceDateText = getReconciliationDateText(dateParts);
  const generatedDate = new Date().toLocaleDateString("ka-GE");

  applyDocumentFrame(doc, theme, {
    margin,
    title: "შედარების აქტი",
    subtitle: `მდგომარეობით: ${balanceDateText}`,
    docNo: `No. SH ${actNo}`,
    date: generatedDate,
    logo: pdfLogo,
    companyName: settings?.companyName || data?.partyAName,
  });

  let y = 58;

  const setText = (size = 10, style = "normal") => {
    doc.setFont("NotoGeo", style);
    doc.setFontSize(size);
    doc.setTextColor(...theme.text);
  };

  const paragraph = (text, options = {}) => {
    const size = options.size || 10;
    const lineHeight = options.lineHeight || 5.8;
    const x = options.x || margin;
    const width = options.width || contentWidth;
    const align = options.align || "left";
    setText(size, options.style || "normal");
    const lines = doc.splitTextToSize(String(text || ""), width);
    doc.text(lines, x, y, { lineHeightFactor: 1.38, align });
    y += lines.length * lineHeight + (options.gap ?? 5);
  };

  const ensureSpace = (height = 28) => {
    if (y + height > pageHeight - 20) {
      doc.addPage();
      y = margin + 8;
    }
  };

  paragraph(
    `ერთი მხრივ, შპს „${partyA.name}“, ს.კ. ${partyA.code} (დირექტორი: ${partyA.director}; შემდგომში - „მიმწოდებელი“) და მეორე მხრივ, შპს „${partyB.name}“, ს.კ. ${partyB.code} (დირექტორი: ${partyB.director}; შემდგომში - „მყიდველი“), ვდებთ წინამდებარე შედარების აქტს შემდეგზე:`,
    { size: 10.2, gap: 18 }
  );

  paragraph(
    `1. ${dateParts.year} წლის ${dateParts.day}/${dateParts.month} მდგომარეობით „მყიდველს“ „მიმწოდებლის“ მიმართ ერიცხება დავალიანება ${closingBalance} (${balanceWords}) ლარის ოდენობით.`,
    { size: 10.2, gap: 24 }
  );

  if (data?.notes) {
    paragraph(data.notes, { size: 9.8, gap: 14 });
  }

  ensureSpace(82);

  const signatureY = y;
  const tableWidth = contentWidth - 18;
  const tableX = margin + 9;
  const columnWidth = tableWidth / 2;
  const rowHeights = [54, 38];
  const tableHeight = rowHeights.reduce((sum, rowHeight) => sum + rowHeight, 0);

  doc.setDrawColor(20, 20, 20);
  doc.setLineWidth(0.35);
  doc.rect(tableX, signatureY, tableWidth, tableHeight);
  doc.line(tableX + columnWidth, signatureY, tableX + columnWidth, signatureY + tableHeight);
  doc.line(tableX, signatureY + rowHeights[0], tableX + tableWidth, signatureY + rowHeights[0]);

  const signatureBlock = (x, party, title) => {
    const textX = x + 3;
    setText(9.2, "bold");
    doc.text(title, textX, signatureY + 8);
    doc.text(`შპს „${party.name}“`, textX, signatureY + 15);
    setText(8.8, "bold");
    doc.text(`მის: ${party.address}`, textX, signatureY + 29, { maxWidth: columnWidth - 8 });
    doc.text(`ს/კ: ${party.code}`, textX, signatureY + 43);

    const bottomY = signatureY + rowHeights[0];
    setText(9.2, "bold");
    doc.text("დირექტორი", textX, bottomY + 11);
    doc.setDrawColor(20, 20, 20);
    doc.line(textX, bottomY + 28, x + columnWidth - 8, bottomY + 28);
  };

  signatureBlock(tableX, partyA, "მიმწოდებელი");
  signatureBlock(tableX + columnWidth, partyB, "მყიდველი");

  doc.save(`reconciliation_act_${actNo}.pdf`);
}
