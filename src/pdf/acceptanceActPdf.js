import jsPDF from "jspdf";
import { loadGeorgianFont } from "../utils/pdfFontLoader";
import { optimizeImageForPdf } from "../utils/pdfImageOptimizer";
import { applyDocumentFrame, getPDFTheme } from "./pdfDesigns";

const safe = (value, fallback = "-") =>
  value !== undefined && value !== null && String(value).trim() !== ""
    ? String(value)
    : fallback;

const money = (value) => Number(value || 0).toFixed(2);

const formatDate = (value) => {
  if (!value) return "";
  const normalized = String(value).slice(0, 10);
  const [year, month, day] = normalized.split("-");
  if (!year || !month || !day) return String(value);
  return `${day}/${month}/${year}`;
};

const getLocalDateString = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

export async function generateAcceptanceActPDF(invoice, settings, variant = "modern") {
  const doc = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
  await loadGeorgianFont(doc);

  const theme = getPDFTheme(variant);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const contentWidth = pageWidth - margin * 2;
  const bottom = 24;
  const pdfLogo = await optimizeImageForPdf(settings?.logo);

  const invoiceId = safe(invoice?.invoiceNumber || invoice?.invoice_number || invoice?.id, "draft");
  const actNo = String(invoiceId).split("-").pop();
  const actDate = formatDate(invoice?.issueDate || invoice?.issue_date || invoice?.date || invoice?.createdAt);
  const items = invoice?.items || [];
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.qty || 0) * Number(item.price || 0),
    0,
  );
  const total = subtotal;
  const unitPrice = (price) => Number(price || 0);

  const invoiceSupplier = invoice?.supplier || {};
  const supplier = {
    role: "გამცემი / შემსრულებელი",
    name: safe(invoiceSupplier?.company || invoiceSupplier?.name || settings?.companyName),
    code: safe(invoiceSupplier?.code ?? invoiceSupplier?.personalId ?? settings?.code ?? settings?.taxId),
    address: safe(invoiceSupplier?.address || settings?.address),
    representative: safe(invoiceSupplier?.representative ?? invoiceSupplier?.director ?? settings?.director ?? settings?.representative),
    bank: safe(invoiceSupplier?.bankName || settings?.bankName),
    iban: safe(invoiceSupplier?.iban ?? invoiceSupplier?.bankAccount ?? settings?.bankAccount ?? settings?.bank),
  };

  const client = {
    role: "მიმღები / შემკვეთი",
    name: safe(invoice?.client?.company),
    code: safe(invoice?.client?.code ?? invoice?.client?.personalId),
    address: safe(invoice?.client?.address),
    representative: safe(invoice?.client?.representative ?? invoice?.client?.director),
    iban: safe(invoice?.client?.iban),
  };

  const displayBasis =
    invoice?.contractNo || invoice?.contractDate
      ? `ხელშეკრულება No. ${safe(invoice?.contractNo)} / ${formatDate(invoice?.contractDate)}`
      : `ინვოისი No. ${invoiceId} / ${actDate}`;
  const displayAcceptanceStatus = safe(invoice?.acceptanceStatus, "მიღებულია სრულად");
  const displayClaimText = safe(
    invoice?.acceptanceClaim || invoice?.claim || invoice?.notes,
    "მიმღები ადასტურებს მიღებას და პრეტენზია არ აქვს.",
  );
  const vatText = "დღგ-ს გარეშე";

  applyDocumentFrame(doc, theme, {
    margin,
    title: "მიღება-ჩაბარების აქტი",
    subtitle: `საფუძველი: ${displayBasis}`,
    docNo: `აქტი No. ${actNo}`,
    date: actDate,
    logo: pdfLogo,
    companyName: settings?.companyName,
  });

  let y = 54;

  const setText = (size = 10, style = "normal", color = theme.text) => {
    doc.setFont("NotoGeo", style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };

  const ensureSpace = (height = 24) => {
    if (y + height > pageHeight - bottom) {
      doc.addPage();
      y = margin + 6;
    }
  };

  const sectionTitle = (title) => {
    ensureSpace(14);
    setText(8.5, "bold", theme.accent);
    doc.text(title.toUpperCase(), margin, y);
    y += 3.5;
    doc.setDrawColor(...theme.accent);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageWidth - margin, y);
    y += 7;
  };

  const textBlock = (text, width = contentWidth, size = 9.3, lineHeight = 5.2) => {
    setText(size, "normal", theme.text);
    const lines = doc.splitTextToSize(text, width);
    doc.text(lines, margin, y, { lineHeightFactor: 1.35 });
    y += lines.length * lineHeight + 5;
  };

  setText(17, "bold", theme.text);
  doc.text("მიღება-ჩაბარების აქტი", pageWidth / 2, y, { align: "center" });
  y += 7;

  setText(9, "normal", theme.muted);
  doc.text(`No. ${actNo}   |   ${actDate}`, pageWidth / 2, y, { align: "center" });
  y += 16;

  textBlock(
    "წინამდებარე აქტი ადასტურებს, რომ გამცემმა / შემსრულებელმა გადასცა, ხოლო მიმღებმა / შემკვეთმა მიიღო ქვემოთ მითითებული საქონელი, მომსახურება ან სამუშაო შეთანხმებული პირობების შესაბამისად.",
  );

  sectionTitle("საფუძველი");
  doc.setFillColor(...theme.soft);
  doc.setDrawColor(...theme.line);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y, contentWidth, 18, 2, 2, "FD");
  setText(8, "bold", theme.muted);
  doc.text("ხელშეკრულება / ინვოისი", margin + 5, y + 6);
  setText(9, "normal", theme.text);
  doc.text(doc.splitTextToSize(displayBasis, contentWidth - 10), margin + 5, y + 12);
  y += 28;

  sectionTitle("მხარეები");
  const gap = 8;
  const cardWidth = (contentWidth - gap) / 2;
  const cardHeight = 54;
  const partyCard = (x, party) => {
    doc.setFillColor(...theme.soft);
    doc.setDrawColor(...theme.line);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, cardWidth, cardHeight, 2, 2, "FD");
    doc.setFillColor(...theme.softAccent);
    doc.roundedRect(x, y, cardWidth, 9, 2, 2, "F");
    setText(8.3, "bold", theme.accent);
    doc.text(party.role, x + 4, y + 6);

    const rows = [
      ["დასახელება", party.name],
      ["პ/ნ ან ს/კ", party.code],
      ["მისამართი", party.address],
      ["წარმომადგენელი", party.representative],
    ];

    let rowY = y + 15;
    rows.forEach(([label, value]) => {
      setText(7.2, "bold", theme.muted);
      doc.text(label, x + 4, rowY);
      setText(8, "normal", theme.text);
      const lines = doc.splitTextToSize(safe(value), cardWidth - 34);
      doc.text(lines, x + 34, rowY);
      rowY += Math.max(8, lines.length * 4.3 + 3);
    });
  };

  partyCard(margin, supplier);
  partyCard(margin + cardWidth + gap, client);
  y += cardHeight + 12;

  sectionTitle("გადაცემული საქონელი / მომსახურება / სამუშაო");
  const columns = {
    no: 9,
    name: 50,
    desc: 42,
    unit: 16,
    qty: 17,
    price: 26,
  };
  columns.total =
    contentWidth - columns.no - columns.name - columns.desc - columns.unit - columns.qty - columns.price;

  const x = {
    no: margin,
    name: margin + columns.no,
    desc: margin + columns.no + columns.name,
    unit: margin + columns.no + columns.name + columns.desc,
    qty: margin + columns.no + columns.name + columns.desc + columns.unit,
    price: margin + columns.no + columns.name + columns.desc + columns.unit + columns.qty,
    total: margin + columns.no + columns.name + columns.desc + columns.unit + columns.qty + columns.price,
  };

  const tableHeader = () => {
    ensureSpace(15);
    doc.setFillColor(...theme.accent);
    doc.roundedRect(margin, y, contentWidth, 10, 1.5, 1.5, "F");
    setText(6.8, "bold", [255, 255, 255]);
    doc.text("#", x.no + columns.no / 2, y + 6.5, { align: "center" });
    doc.text("დასახელება", x.name + 2, y + 6.5);
    doc.text("აღწერა", x.desc + 2, y + 6.5);
    doc.text("ერთ.", x.unit + columns.unit / 2, y + 6.5, { align: "center" });
    doc.text("რაოდ.", x.qty + columns.qty / 2, y + 6.5, { align: "center" });
    doc.text("ფასი", x.price + columns.price - 2, y + 6.5, { align: "right" });
    doc.text("ჯამი", x.total + columns.total - 2, y + 6.5, { align: "right" });
    y += 11;
  };

  const tableRow = (item, index) => {
    const nameLines = doc.splitTextToSize(safe(item?.name || item?.product), columns.name - 4);
    const descLines = doc.splitTextToSize(safe(item?.description || item?.comment || item?.details), columns.desc - 4);
    const rowHeight = Math.max(11, Math.max(nameLines.length, descLines.length) * 4.6 + 5);
    ensureSpace(rowHeight + 3);

    if (index % 2 === 0) {
      doc.setFillColor(...theme.soft);
      doc.roundedRect(margin, y, contentWidth, rowHeight, 1, 1, "F");
    }
    doc.setDrawColor(...theme.line);
    doc.setLineWidth(0.2);
    doc.roundedRect(margin, y, contentWidth, rowHeight, 1, 1, "S");

    const centerY = y + rowHeight / 2 + 0.5;
    setText(7.5, "normal", theme.muted);
    doc.text(String(index + 1), x.no + columns.no / 2, centerY, {
      align: "center",
      baseline: "middle",
    });

    setText(7.6, "normal", theme.text);
    doc.text(nameLines, x.name + 2, y + (rowHeight - nameLines.length * 4.6) / 2 + 4.4);
    doc.text(descLines, x.desc + 2, y + (rowHeight - descLines.length * 4.6) / 2 + 4.4);
    doc.text(safe(item?.unit, "ც."), x.unit + columns.unit / 2, centerY, {
      align: "center",
      baseline: "middle",
    });
    doc.text(String(item?.qty ?? ""), x.qty + columns.qty / 2, centerY, {
      align: "center",
      baseline: "middle",
    });
    doc.text(money(unitPrice(item?.price)), x.price + columns.price - 2, centerY, {
      align: "right",
      baseline: "middle",
    });

    setText(7.6, "bold", theme.text);
    doc.text(money(Number(item?.qty || 0) * unitPrice(item?.price)), x.total + columns.total - 2, centerY, {
      align: "right",
      baseline: "middle",
    });
    y += rowHeight + 2;
  };

  tableHeader();
  const visibleRows = items.length ? items : [{ name: "", description: "", unit: "", qty: "", price: "" }];
  visibleRows.forEach((item, index) => {
    if (y > pageHeight - 58) {
      doc.addPage();
      y = margin + 6;
      tableHeader();
    }
    tableRow(item, index);
  });

  ensureSpace(34);
  doc.setFillColor(...theme.softAccent);
  doc.roundedRect(margin, y, contentWidth, 18, 1.5, 1.5, "F");
  setText(8, "normal", theme.muted);
  doc.text("ღირებულება", margin + 5, y + 7);
  setText(8.5, "bold", theme.text);
  doc.text(`${money(total)} GEL`, pageWidth - margin - 5, y + 7, { align: "right" });
  setText(7.8, "normal", theme.muted);
  doc.text(vatText, margin + 5, y + 14);
  y += 28;

  sectionTitle("მიღების სტატუსი და პრეტენზია");
  const statusBlockHeight = 30;
  doc.setFillColor(...theme.soft);
  doc.setDrawColor(...theme.line);
  doc.roundedRect(margin, y, contentWidth, statusBlockHeight, 2, 2, "FD");
  setText(8, "bold", theme.muted);
  doc.text("მიღების სტატუსი", margin + 5, y + 7);
  setText(9, "bold", theme.text);
  doc.text(displayAcceptanceStatus, margin + 44, y + 7);
  setText(8, "bold", theme.muted);
  doc.text("პრეტენზია / შენიშვნა", margin + 5, y + 17);
  setText(8.2, "normal", theme.text);
  doc.text(doc.splitTextToSize(displayClaimText, contentWidth - 54), margin + 54, y + 17);
  y += statusBlockHeight + 12;

  sectionTitle("ხელმოწერები");
  const signatureWidth = (contentWidth - 12) / 2;
  const signatureStartY = y;
  const drawSignature = (xPos, party) => {
    setText(8.8, "bold", theme.text);
    doc.text(party.role, xPos + signatureWidth / 2, signatureStartY, { align: "center" });
    setText(7.8, "normal", theme.muted);
    doc.text(doc.splitTextToSize(party.name, signatureWidth), xPos, signatureStartY + 8);
    doc.text(`უფლებამოსილი პირი: ${party.representative}`, xPos, signatureStartY + 17);
    doc.setDrawColor(...theme.line);
    doc.setLineWidth(0.35);
    doc.line(xPos, signatureStartY + 35, xPos + signatureWidth, signatureStartY + 35);
    setText(7.8, "normal", theme.muted);
    doc.text("ხელმოწერა", xPos + signatureWidth / 2, signatureStartY + 42, { align: "center" });
  };

  drawSignature(margin, supplier);
  drawSignature(margin + signatureWidth + 12, client);

  doc.save(`აქტი_${actNo}_${getLocalDateString()}.pdf`);
}
