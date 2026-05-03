import jsPDF from "jspdf";
import { loadFontAsBase64 } from "./loadFont";
import fontFile from "../fonts/NotoSansGeorgian-Regular.ttf?url";
// ⬆️ Vite-სთვის "?url" აუცილებელია!

export async function generateInvoicePDF(invoice) {
  const doc = new jsPDF();

  // 1) Load TTF → Base64
  const fontBase64 = await loadFontAsBase64(fontFile);

  // 2) Register font
  doc.addFileToVFS("NotoGeo.ttf", fontBase64);
  doc.addFont("NotoGeo.ttf", "NotoGeo", "normal");
  doc.setFont("NotoGeo");

  // ============================
  // Header
  // ============================
  doc.setFontSize(18);
  doc.text("ინვოისი", 20, 20);

  doc.setFontSize(12);
  doc.text(`ინვოისის №: ${invoice.id}`, 20, 35);
  doc.text(`თარიღი: ${invoice.createdAt}`, 20, 45);

  // ============================
  // Supplier
  // ============================
  doc.text("მიმწოდებელი:", 20, 65);
  doc.text(invoice.supplier.company, 20, 75);
  doc.text(invoice.supplier.code, 20, 85);
  doc.text(invoice.supplier.address, 20, 95);

  // ============================
  // Client
  // ============================
  doc.text("კლიენტი:", 120, 65);
  doc.text(invoice.client.company, 120, 75);
  doc.text(invoice.client.code, 120, 85);
  doc.text(invoice.client.address, 120, 95);

  // ============================
  // Items Table
  // ============================
  let y = 120;
  doc.setFontSize(13);
  doc.text("პროდუქტები / სერვისები", 20, y);
  doc.setFontSize(12);
  y += 10;

  invoice.items.forEach((item, idx) => {
    doc.text(`${idx + 1}. ${item.name}`, 20, y);
    doc.text(`რაოდ.: ${item.qty}`, 120, y);
    doc.text(`ფასი: ₾${item.price}`, 160, y);
    y += 10;
  });

  y += 10;
  doc.text(`ჯამი: ₾${invoice.total}`, 20, y);

  doc.save(`invoice-${invoice.id}.pdf`);
}
