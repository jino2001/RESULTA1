import jsPDF from "jspdf";
import { loadGeorgianFont } from "../utils/pdfFontLoader";
import { optimizeImageForPdf } from "../utils/pdfImageOptimizer";
import { applyDocumentFrame, getPDFTheme } from "./pdfDesigns";

const safe = (value, fallback = "-") =>
  value !== undefined && value !== null && String(value).trim() !== ""
    ? String(value)
    : fallback;

const money = (value) => `${Number(value || 0).toFixed(2)} GEL`;
const rentPricePeriodLabel = (period) => (period === "daily" ? "დღიურად" : "თვიურად");

export async function generateLeaseContractPDF(data, clauses = [], settings, variant = "modern") {
  const doc = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
  await loadGeorgianFont(doc);

  const theme = getPDFTheme(variant);
  const margin = 20;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - margin * 2;
  const contractNo = Date.now().toString().slice(-6);
  const pdfLogo = await optimizeImageForPdf(settings?.logo);

  applyDocumentFrame(doc, theme, {
    margin,
    title: "იჯარის ხელშეკრულება",
    docNo: `No. ${contractNo}`,
    date: new Date().toLocaleDateString("ka-GE"),
    logo: pdfLogo,
    companyName: settings?.companyName || data?.lessorName,
  });

  let y = 56;

  const setText = (size = 10, style = "normal", color = theme.text) => {
    doc.setFont("NotoGeo", style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };

  const ensureSpace = (height = 24) => {
    if (y + height > pageHeight - 24) {
      doc.addPage();
      y = margin + 8;
    }
  };

  const sectionTitle = (title, number = null) => {
    ensureSpace(18);
    setText(11, "bold", theme.text);
    doc.text(`${number ? `მუხლი ${number}. ` : ""}${title}`, margin, y);
    y += 3;
    doc.setDrawColor(...theme.accent);
    doc.setLineWidth(0.35);
    doc.line(margin, y, margin + 48, y);
    y += 8;
  };

  const paragraph = (text, size = 9.5) => {
    ensureSpace(18);
    setText(size, "normal", theme.text);
    const lines = doc.splitTextToSize(String(text || ""), contentWidth);
    doc.text(lines, margin, y, { lineHeightFactor: 1.35 });
    y += lines.length * 5.2 + 5;
  };

  const infoRow = (label, value, x, rowY, width) => {
    setText(7.5, "bold", theme.muted);
    doc.text(label, x, rowY);
    setText(9.5, "normal", theme.text);
    const lines = doc.splitTextToSize(safe(value), width);
    doc.text(lines, x, rowY + 5, { lineHeightFactor: 1.25 });
  };

  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...theme.text);
  doc.text("იჯარის ხელშეკრულება", pageWidth / 2, y, { align: "center" });
  y += 14;

  doc.setFillColor(...theme.soft);
  doc.roundedRect(margin, y, contentWidth, 36, 3, 3, "F");
  infoRow("მეიჯარე", data?.lessorName, margin + 6, y + 8, contentWidth / 2 - 12);
  infoRow("ს/ნ", data?.lessorId, margin + 6, y + 22, contentWidth / 2 - 12);
  infoRow("მოიჯარე", data?.lesseeName, margin + contentWidth / 2 + 4, y + 8, contentWidth / 2 - 12);
  infoRow("ს/ნ", data?.lesseeId, margin + contentWidth / 2 + 4, y + 22, contentWidth / 2 - 12);
  y += 46;

  sectionTitle("ხელშეკრულების ძირითადი პირობები");
  paragraph(
    `მეიჯარე გადასცემს მოიჯარეს დროებით სარგებლობაში შემდეგ ქონებას: ${safe(data?.propertyAddress)}. ` +
      `იჯარის მიზანი: ${safe(data?.purpose)}. ხელშეკრულების ვადა: ${safe(data?.duration)}. ` +
      `საიჯარო თანხა შეადგენს ${money(data?.price)} (${rentPricePeriodLabel(data?.pricePeriod)}). გადახდის დღე: ${safe(data?.paymentDay)}. ` +
      `უზრუნველყოფის თანხა/დეპოზიტი: ${money(data?.deposit)}.`
  );

  const normalizedClauses =
    clauses.length > 0
      ? clauses
      : [
          {
            title: "მხარეთა ვალდებულებები",
            content:
              "მხარეები ვალდებულნი არიან დაიცვან ხელშეკრულებით განსაზღვრული პირობები, ქონება გამოიყენონ შეთანხმებული დანიშნულებით და დროულად შეასრულონ ფინანსური ვალდებულებები.",
          },
          {
            title: "დავების გადაწყვეტა",
            content:
              "ხელშეკრულებიდან წარმოშობილი დავა გადაწყდება მოლაპარაკების გზით, შეთანხმების მიუღწევლობის შემთხვევაში საქართველოს კანონმდებლობის შესაბამისად.",
          },
        ];

  normalizedClauses.forEach((clause, index) => {
    sectionTitle(safe(clause.title, "დამატებითი პირობა"), index + 1);
    const subClauses = clause.subClauses || [];
    if (subClauses.length > 0) {
      subClauses.forEach((subClause, subIndex) => {
        ensureSpace(12);
        setText(9.2, "bold", theme.text);
        doc.text(`${index + 1}.${subIndex + 1}`, margin + 4, y);
        setText(9.2, "normal", theme.text);
        const lines = doc.splitTextToSize(safe(subClause.text || subClause.content), contentWidth - 20);
        doc.text(lines, margin + 20, y, { lineHeightFactor: 1.35 });
        y += lines.length * 5.1 + 4;
      });
    }
  });

  ensureSpace(42);
  sectionTitle("ხელმოწერები");
  const half = contentWidth / 2 - 8;
  doc.setDrawColor(...theme.line);
  doc.line(margin, y + 14, margin + half, y + 14);
  doc.line(margin + half + 16, y + 14, pageWidth - margin, y + 14);
  setText(9, "bold", theme.text);
  doc.text("მეიჯარე", margin, y + 22);
  doc.text("მოიჯარე", margin + half + 16, y + 22);

  doc.save(`lease_contract_${safe(data?.lesseeName, "client")}.pdf`);
}
