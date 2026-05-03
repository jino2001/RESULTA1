import jsPDF from "jspdf";
import { loadGeorgianFont } from "../utils/pdfFontLoader";
import { applyDocumentFrame, getPDFTheme } from "./pdfDesigns";

const safe = (value, fallback = "________________") =>
  value !== undefined && value !== null && String(value).trim() !== ""
    ? String(value)
    : fallback;

const money = (value) => `${Number(value || 0).toFixed(2)} ლარი`;

export async function generateReconciliationActPDF(data, settings, variant = "modern") {
  const doc = new jsPDF("p", "mm", "a4");
  await loadGeorgianFont(doc);

  const theme = getPDFTheme(variant);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  const actNo = Date.now().toString().slice(-6);

  const partyA = {
    role: "გამყიდველი",
    name: safe(settings?.companyName || data?.partyAName),
    code: safe(settings?.code || settings?.taxId || data?.partyACode),
    address: safe(settings?.address || data?.partyAAddress),
    director: safe(settings?.director || settings?.representative || data?.partyADirector),
  };

  const partyB = {
    role: "მყიდველი",
    name: safe(data?.partyBName),
    code: safe(data?.partyBCode),
    address: safe(data?.partyBAddress),
    director: safe(data?.partyBDirector),
  };

  const periodStart = safe(data?.periodStart);
  const periodEnd = safe(data?.periodEnd);
  const closingBalance = money(data?.closingBalance);
  const debitTurnover = money(data?.debitTurnover);
  const creditTurnover = money(data?.creditTurnover);
  const openingBalance = money(data?.openingBalance);
  const generatedDate = new Date().toLocaleDateString("ka-GE");

  applyDocumentFrame(doc, theme, {
    margin,
    title: "შედარების აქტი",
    subtitle: `${periodStart} - ${periodEnd}`,
    docNo: `No. SH ${actNo}`,
    date: generatedDate,
    logo: settings?.logo,
    companyName: settings?.companyName || data?.partyAName,
  });

  let y = 56;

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

  setText(20, "bold");
  doc.text("შედარების აქტი", pageWidth / 2, y, { align: "center" });
  y += 7;

  setText(9, "normal");
  doc.setTextColor(...theme.muted);
  doc.text(`No. SH ${actNo}   |   ${generatedDate}`, pageWidth / 2, y, { align: "center" });
  y += 16;

  paragraph(
    `წინამდებარე შედარების აქტი გაფორმებულია ${generatedDate} შემდეგ მხარეებს შორის:`,
    { size: 10.2, gap: 8 }
  );

  paragraph(
    `1. შპს "${partyA.name}", კომპანია რეგისტრირებულია საქართველოს კანონმდებლობის შესაბამისად, საიდენტიფიკაციო კოდი ${partyA.code}, იურიდიული მისამართი: ${partyA.address}, წარმოდგენილი მისი დირექტორის ${partyA.director} სახით, შემდგომში წოდებული როგორც "${partyA.role}".`,
    { size: 9.8, gap: 7 }
  );

  paragraph(
    `2. შპს "${partyB.name}", კომპანია რეგისტრირებულია საქართველოს კანონმდებლობის შესაბამისად, საიდენტიფიკაციო კოდი ${partyB.code}, იურიდიული მისამართი: ${partyB.address}, წარმოდგენილი მისი დირექტორის ${partyB.director} სახით, შემდგომში წოდებული როგორც "${partyB.role}".`,
    { size: 9.8, gap: 9 }
  );

  paragraph(
    `მხარეები წინამდებარე შედარების აქტზე ხელის მოწერით ადასტურებენ შემდეგს:`,
    { size: 10.2, gap: 7 }
  );

  paragraph(
    `მხარეთა ბუღალტრული ჩანაწერების შედარების შედეგად დადგინდა, რომ ${periodStart}-დან ${periodEnd}-მდე პერიოდში "${partyA.role}"-სა და "${partyB.role}"-ს შორის არსებული ანგარიშსწორების საწყისი ნაშთი შეადგენს ${openingBalance}, დარიცხული/დებეტური ბრუნვა შეადგენს ${debitTurnover}, ხოლო გადახდილი/კრედიტული ბრუნვა შეადგენს ${creditTurnover}.`,
    { size: 9.8, gap: 8 }
  );

  paragraph(
    `აღნიშნული მონაცემების გათვალისწინებით, "${partyB.role}"-ის დავალიანება "${partyA.role}"-ის მიმართ შეადგენს ${closingBalance}.`,
    { size: 10.2, style: "bold", gap: 8 }
  );

  paragraph(
    safe(
      data?.notes,
      `"მყიდველი" ადასტურებს დავალიანებას და მხარეები თანხმდებიან, რომ შედარების აქტში მითითებული მონაცემები შეესაბამება მათ შორის არსებულ ანგარიშსწორების მდგომარეობას.`
    ),
    { size: 9.8, gap: 10 }
  );

  paragraph(
    `"გამყიდველი" უფლებამოსილია მოითხოვოს აღნიშნული საბოლოო დავალიანების დაფარვა მხარეთა შორის შეთანხმებული წესით.`,
    { size: 9.8, gap: 12 }
  );

  ensureSpace(58);

  const signatureY = y;
  const columnWidth = (contentWidth - 18) / 2;
  const leftX = margin;
  const rightX = margin + columnWidth + 18;

  const signatureBlock = (x, party) => {
    setText(10, "bold");
    doc.text(`"${party.role}"`, x + columnWidth / 2, signatureY, { align: "center" });
    setText(9, "normal");
    doc.text(`შპს "${party.name}"`, x, signatureY + 12);
    doc.text(`ს/კ ${party.code}`, x, signatureY + 21);
    doc.text(`დირექტორი: ${party.director}`, x, signatureY + 30);
    doc.setDrawColor(80, 80, 80);
    doc.setLineWidth(0.3);
    doc.line(x, signatureY + 44, x + columnWidth, signatureY + 44);
    setText(8.5, "normal");
    doc.text("ხელმოწერა", x, signatureY + 53);
  };

  signatureBlock(leftX, partyA);
  signatureBlock(rightX, partyB);

  doc.save(`reconciliation_act_${actNo}.pdf`);
}
