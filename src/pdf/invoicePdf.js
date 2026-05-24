import jsPDF from "jspdf";
import { loadGeorgianFont } from "../utils/pdfFontLoader";
import { getPdfImageType, optimizeImageForPdf } from "../utils/pdfImageOptimizer";
import { getPDFTheme } from "./pdfDesigns";

const safe = (value, fallback = "-") =>
  value !== undefined && value !== null && String(value).trim() !== ""
    ? String(value)
    : fallback;

const money = (value) => `${Number(value || 0).toFixed(2)} ₾`;

const formatDate = (value) => {
  if (!value) return "-";
  const normalized = String(value).slice(0, 10);
  const [year, month, day] = normalized.split("-");
  if (!year || !month || !day) return String(value);
  return `${day}/${month}/${year}`;
};

const invoiceNumber = (id) => {
  const raw = safe(id, "0001");
  return raw.startsWith("INV-") ? raw : `INV-${raw}`;
};

const isServiceItem = (item = {}) => {
  const unit = String(item.unit || item.unitName || "").trim().toLowerCase();
  const type = String(item.type || item.productType || item.product_type || "").trim().toLowerCase();
  return unit === "მომსახურება" || type === "service" || type === "მომსახურება";
};

const itemQuantity = (item = {}) =>
  isServiceItem(item) ? 1 : Number(item.qty ?? item.quantity ?? 0);

const itemTotal = (item = {}) =>
  itemQuantity(item) * Number(item.price ?? item.unitPrice ?? item.unit_price ?? 0);

export async function generateInvoicePDF(invoice, settings, variant = "modern") {
  const doc = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
  await loadGeorgianFont(doc);

  const theme = getPDFTheme(variant);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const bottom = 12;
  const isMinimal = variant === "minimal_indigo";
  const pdfLogo = await optimizeImageForPdf(settings?.logo);
  const logo = pdfLogo ? { data: pdfLogo, type: getPdfImageType(pdfLogo) } : null;

  const items = invoice?.items || [];
  const invNo = invoiceNumber(invoice?.invoiceNumber || invoice?.invoice_number || invoice?.id);
  const issueDate = formatDate(invoice?.issueDate || invoice?.issue_date || invoice?.date || invoice?.createdAt);
  const seller = {
    role: "გამყიდველი / მომსახურების გამწევი",
    name: safe(settings?.companyName),
    code: safe(settings?.code ?? settings?.taxId),
    address: safe(settings?.address),
    phone: safe(settings?.phone),
    email: safe(settings?.email),
    representative: safe(settings?.director ?? settings?.representative),
    bank: safe(settings?.bankName, ""),
    iban: safe(settings?.bankAccount ?? settings?.bank),
    recipient: safe(settings?.companyName),
  };
  const buyer = {
    role: "მყიდველი / კლიენტი",
    name: safe(invoice?.client?.company),
    code: safe(invoice?.client?.code ?? invoice?.client?.personalId),
    address: safe(invoice?.client?.address),
    phone: safe(invoice?.client?.phone),
    email: safe(invoice?.client?.email),
  };

  const subtotal = items.reduce(
    (sum, item) => sum + itemTotal(item),
    0,
  );
  const grandTotal = subtotal;
  const unitPrice = (price) => Number(price || 0);
  const paymentPurpose = safe(
    invoice?.paymentPurpose,
    `გადახდისას მიუთითეთ ინვოისის ნომერი: ${invNo}`,
  );

  let y = 0;

  const setText = (size = 10, style = "normal", color = theme.text) => {
    doc.setFont("NotoGeo", style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };

  const ensureSpace = (height = 24) => {
    if (y + height > pageHeight - bottom) {
      doc.addPage();
      y = margin;
    }
  };

  const sectionTitle = (title) => {
    ensureSpace(10);
    setText(7.8, "bold", theme.accent);
    doc.text(title.toUpperCase(), margin, y);
    y += 3;
    doc.setDrawColor(...theme.accent);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  const drawHeader = () => {
    const headerH = Math.min(theme.headerH, 40);
    doc.setFillColor(...(isMinimal ? [255, 255, 255] : theme.header));
    doc.rect(0, 0, pageWidth, headerH, "F");
    doc.setFillColor(...theme.accent);
    doc.rect(0, headerH - 2, pageWidth, 2, "F");

    const primary = isMinimal ? theme.text : [255, 255, 255];
    const muted = isMinimal ? theme.muted : [220, 226, 235];

    if (logo?.data) {
      try {
        const logoBox = { x: margin, y: 5, w: 12, h: 12 };
        const props = doc.getImageProperties(logo.data);
        const scale = Math.min(logoBox.w / props.width, logoBox.h / props.height);
        const logoW = props.width * scale;
        const logoH = props.height * scale;
        const logoX = logoBox.x;
        const logoY = logoBox.y + (logoBox.h - logoH) / 2;
        doc.addImage(logo.data, logo.type, logoX, logoY, logoW, logoH);
      } catch {}

      setText(5.8, "normal", muted);
      const companyName = doc.splitTextToSize(safe(settings?.companyName, ""), 34).slice(0, 2);
      if (companyName.length) {
        doc.text(companyName, margin + 6, 20.5, {
          align: "center",
          lineHeightFactor: 1.15,
        });
      }
    }

    setText(18.5, "bold", primary);
    doc.text("ინვოისი", pageWidth / 2, 14.5, { align: "center" });

    const rightX = pageWidth - margin;
    const metaY = logo?.data ? 27 : 24;
    setText(6.6, "normal", muted);
    doc.text("ინვოისის ნომერი", margin, metaY);
    doc.text("თარიღი", rightX, metaY, { align: "right" });
    setText(7.7, "bold", primary);
    doc.text(invNo, margin, metaY + 5.5);
    doc.text(issueDate, rightX, metaY + 5.5, { align: "right" });

    y = headerH + 7;
    return;

    doc.setFillColor(...(isMinimal ? [255, 255, 255] : theme.header));
    doc.rect(0, 0, pageWidth, headerH, "F");
    doc.setFillColor(...theme.accent);
    doc.rect(0, headerH - 2, pageWidth, 2, "F");
    if (logo?.data) {
      try {
        const logoBox = { x: margin, y: 5.5, w: 11, h: 8 };
        const props = doc.getImageProperties(logo.data);
        const scale = Math.min(logoBox.w / props.width, logoBox.h / props.height);
        doc.addImage(logo.data, logo.type, logoBox.x, logoBox.y, props.width * scale, props.height * scale);
      } catch {}
    }
    setText(18.5, "bold", primary);
    doc.text("ინვოისი", pageWidth / 2, 16.5, { align: "center" });
    setText(6.6, "normal", muted);
    doc.text("ინვოისის ნომერი", margin, metaY);
    doc.text("თარიღი", rightX, metaY, { align: "right" });
    setText(7.7, "bold", primary);
    doc.text(invNo, margin, metaY + 5.5);
    doc.text(issueDate, rightX, metaY + 5.5, { align: "right" });

    doc.setFillColor(...(isMinimal ? [255, 255, 255] : theme.header));
    doc.rect(0, 0, pageWidth, headerH, "F");
    doc.setFillColor(...theme.accent);
    doc.rect(0, headerH - 2, pageWidth, 2, "F");
    if (logo?.data) {
      try {
        const logoBox = { x: margin, y: 5, w: 12, h: 12 };
        const props = doc.getImageProperties(logo.data);
        const scale = Math.min(logoBox.w / props.width, logoBox.h / props.height);
        doc.addImage(logo.data, logo.type, logoBox.x, logoBox.y + (logoBox.h - props.height * scale) / 2, props.width * scale, props.height * scale);
      } catch {}
      setText(5.8, "normal", muted);
      const companyName = doc.splitTextToSize(safe(settings?.companyName, ""), 34).slice(0, 2);
      if (companyName.length) {
        doc.text(companyName, margin + 6, 20.5, { align: "center", lineHeightFactor: 1.15 });
      }
    }
    setText(18.5, "bold", primary);
    doc.text("ინვოისი", pageWidth / 2, 14.5, { align: "center" });
    setText(6.6, "normal", muted);
    doc.text("ინვოისის ნომერი", margin, metaY);
    doc.text("თარიღი", rightX, metaY, { align: "right" });
    setText(7.7, "bold", primary);
    doc.text(invNo, margin, metaY + 5.5);
    doc.text(issueDate, rightX, metaY + 5.5, { align: "right" });

    y = headerH + 7;
  };

  const partyCard = (x, width, party) => {
    const rows = [
      ["დასახელება", party.name],
      ["ს/კ ან პირადი ნომერი", party.code],
      ["მისამართი", party.address],
    ];
    const cardH = 35;
    doc.setFillColor(...theme.soft);
    doc.setDrawColor(...theme.line);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, width, cardH, 2, 2, "FD");
    doc.setFillColor(...theme.softAccent);
    doc.roundedRect(x, y, width, 8, 2, 2, "F");

    setText(7.5, "bold", theme.accent);
    doc.text(party.role, x + 4, y + 5.5);

    let rowY = y + 13;
    rows.forEach(([label, value]) => {
      setText(6.7, "bold", theme.muted);
      doc.text(label, x + 4, rowY);
      setText(7.1, "normal", theme.text);
      const lines = doc.splitTextToSize(safe(value), width - 38).slice(0, 1);
      doc.text(lines, x + 39, rowY);
      rowY += Math.max(6.3, lines.length * 3.7 + 2.1);
    });
    return cardH;
  };

  const drawParties = () => {
    sectionTitle("მხარეები");
    const gap = 7;
    const cardWidth = (contentWidth - gap) / 2;
    const startY = y;
    partyCard(margin, cardWidth, seller);
    y = startY;
    partyCard(margin + cardWidth + gap, cardWidth, buyer);
    y = startY + 42;
  };

  const hideUnitAndQty = items.length > 0 && items.every(isServiceItem);
  const cols = {
    no: 9,
    name: hideUnitAndQty ? 118 : 85,
    unit: hideUnitAndQty ? 0 : 16,
    qty: hideUnitAndQty ? 0 : 17,
    price: 25,
  };
  cols.total = contentWidth - cols.no - cols.name - cols.unit - cols.qty - cols.price;

  const x = {
    no: margin,
    name: margin + cols.no,
    unit: margin + cols.no + cols.name,
    qty: margin + cols.no + cols.name + cols.unit,
    price: margin + cols.no + cols.name + cols.unit + cols.qty,
    total: margin + cols.no + cols.name + cols.unit + cols.qty + cols.price,
  };

  const tableHeader = () => {
    ensureSpace(10);
    doc.setFillColor(...theme.accent);
    doc.roundedRect(margin, y, contentWidth, 8, 1.5, 1.5, "F");
    setText(6.5, "bold", [255, 255, 255]);
    doc.text("#", x.no + cols.no / 2, y + 5.4, { align: "center" });
    doc.text("დასახელება", x.name + 2, y + 5.4);
    if (!hideUnitAndQty) {
      doc.text("ერთ.", x.unit + cols.unit / 2, y + 5.4, { align: "center" });
      doc.text("რაოდ.", x.qty + cols.qty / 2, y + 5.4, { align: "center" });
    }
    doc.text("ფასი", x.price + cols.price - 2, y + 5.4, { align: "right" });
    doc.text("ჯამი", x.total + cols.total - 2, y + 5.4, { align: "right" });
    y += 9;
    return;

    ensureSpace(10);
    doc.setFillColor(...theme.accent);
    doc.roundedRect(margin, y, contentWidth, 8, 1.5, 1.5, "F");
    setText(6.5, "bold", [255, 255, 255]);
    doc.text("#", x.no + cols.no / 2, y + 5.4, { align: "center" });
    doc.text("დასახელება", x.name + 2, y + 5.4);
    doc.text("აღწერა", x.desc + 2, y + 5.4);
    doc.text("ერთ.", x.unit + cols.unit / 2, y + 5.4, { align: "center" });
    doc.text("რაოდ.", x.qty + cols.qty / 2, y + 5.4, { align: "center" });
    doc.text("ფასი", x.price + cols.price - 2, y + 5.4, { align: "right" });
    doc.text("ჯამი", x.total + cols.total - 2, y + 5.4, { align: "right" });
    y += 9;
  };

  const tableRow = (item, index) => {
    {
      const nameLines = doc.splitTextToSize(safe(item?.name || item?.product), cols.name - 4).slice(0, 2);
      const rowHeight = Math.max(8.5, nameLines.length * 3.8 + 3.5);
      ensureSpace(rowHeight + 2);

      if (index % 2 === 0) {
        doc.setFillColor(...theme.soft);
        doc.roundedRect(margin, y, contentWidth, rowHeight, 1, 1, "F");
      }
      doc.setDrawColor(...theme.line);
      doc.setLineWidth(0.2);
      doc.roundedRect(margin, y, contentWidth, rowHeight, 1, 1, "S");

      const centerY = y + rowHeight / 2 + 0.4;
      setText(7, "normal", theme.muted);
      doc.text(String(index + 1), x.no + cols.no / 2, centerY, {
        align: "center",
        baseline: "middle",
      });

      setText(7.1, "normal", theme.text);
      doc.text(nameLines, x.name + 2, y + (rowHeight - nameLines.length * 3.8) / 2 + 3.6);
      if (!isServiceItem(item) && !hideUnitAndQty) {
        doc.text(safe(item?.unit, "ც."), x.unit + cols.unit / 2, centerY, {
          align: "center",
          baseline: "middle",
        });
        doc.text(String(item?.qty ?? 0), x.qty + cols.qty / 2, centerY, {
          align: "center",
          baseline: "middle",
        });
      }
      doc.text(money(unitPrice(item?.price)), x.price + cols.price - 2, centerY, {
        align: "right",
        baseline: "middle",
      });

      setText(7.1, "bold", theme.text);
      doc.text(money(itemTotal(item)), x.total + cols.total - 2, centerY, {
        align: "right",
        baseline: "middle",
      });
      y += rowHeight + 1.4;
      return;
    }

    const nameLines = doc.splitTextToSize(safe(item?.name || item?.product), cols.name - 4).slice(0, 2);
    const descLines = doc.splitTextToSize(safe(item?.description || item?.comment || item?.details), cols.desc - 4).slice(0, 2);
    const rowHeight = Math.max(8.5, Math.max(nameLines.length, descLines.length) * 3.8 + 3.5);
    ensureSpace(rowHeight + 2);

    if (index % 2 === 0) {
      doc.setFillColor(...theme.soft);
      doc.roundedRect(margin, y, contentWidth, rowHeight, 1, 1, "F");
    }
    doc.setDrawColor(...theme.line);
    doc.setLineWidth(0.2);
    doc.roundedRect(margin, y, contentWidth, rowHeight, 1, 1, "S");

    const centerY = y + rowHeight / 2 + 0.4;
    setText(7, "normal", theme.muted);
    doc.text(String(index + 1), x.no + cols.no / 2, centerY, {
      align: "center",
      baseline: "middle",
    });

    setText(7.1, "normal", theme.text);
    doc.text(nameLines, x.name + 2, y + (rowHeight - nameLines.length * 3.8) / 2 + 3.6);
    doc.text(descLines, x.desc + 2, y + (rowHeight - descLines.length * 3.8) / 2 + 3.6);
    doc.text(safe(item?.unit, "ც."), x.unit + cols.unit / 2, centerY, {
      align: "center",
      baseline: "middle",
    });
    doc.text(String(item?.qty ?? 0), x.qty + cols.qty / 2, centerY, {
      align: "center",
      baseline: "middle",
    });
    doc.text(money(unitPrice(item?.price)), x.price + cols.price - 2, centerY, {
      align: "right",
      baseline: "middle",
    });

    setText(7.1, "bold", theme.text);
    doc.text(money(Number(item?.qty || 0) * unitPrice(item?.price)), x.total + cols.total - 2, centerY, {
      align: "right",
      baseline: "middle",
    });
    y += rowHeight + 1.4;
  };

  const drawItems = () => {
    sectionTitle("საქონელი / მომსახურება");
    tableHeader();
    if (!items.length) {
      tableRow({ name: "", description: "", unit: "", qty: "", price: "" }, 0);
      return;
    }
    items.forEach((item, index) => {
      if (y > pageHeight - 58) {
        doc.addPage();
        y = margin;
        tableHeader();
      }
      tableRow(item, index);
    });
    y += 2;
  };

  const drawTotals = () => {
    ensureSpace(22);
    const boxWidth = 70;
    const boxX = pageWidth - margin - boxWidth;

    doc.setFillColor(...(isMinimal ? theme.accent : theme.header));
    doc.roundedRect(boxX, y, boxWidth, 11, 2, 2, "F");
    setText(8, "bold", [255, 255, 255]);
    doc.text("საბოლოო თანხა", boxX + 4, y + 7.2);
    doc.text(money(grandTotal), boxX + boxWidth - 4, y + 7.2, { align: "right" });
    y += 14;

    y += 4;
  };

  const positionClosingBlock = () => {
    const closingBlockTop = Math.max(156, pageHeight - bottom - 124);
    const closingBlockHeight = 86;

    if (y + closingBlockHeight > pageHeight - bottom) {
      doc.addPage();
      y = closingBlockTop;
      return;
    }

    if (y < closingBlockTop) {
      y = closingBlockTop;
    }
  };

  const drawPaymentDetails = () => {
    sectionTitle("გადახდის რეკვიზიტები");
    ensureSpace(34);
    const gap = 6;
    const cellW = (contentWidth - gap) / 2;
    const cellH = 14;
    const cell = (xPos, rowY, label, value, width = cellW) => {
      doc.setFillColor(...theme.soft);
      doc.setDrawColor(...theme.line);
      doc.setLineWidth(0.25);
      doc.roundedRect(xPos, rowY, width, cellH, 2, 2, "FD");
      setText(6.8, "bold", theme.muted);
      doc.text(label, xPos + 4, rowY + 5);
      setText(7.6, "bold", theme.text);
      doc.text(doc.splitTextToSize(safe(value), width - 8).slice(0, 1), xPos + 4, rowY + 10);
    };

    if (seller.bank) {
      cell(margin, y, "ბანკი", seller.bank);
      cell(margin + cellW + gap, y, "IBAN", seller.iban);
      y += cellH + 3;
    } else {
      cell(margin, y, "IBAN", seller.iban, contentWidth);
      y += cellH + 3;
    }
    cell(margin, y, "მიმღები", seller.recipient);
    cell(margin + cellW + gap, y, "დანიშნულება", paymentPurpose);
    y += cellH + 6;
  };

  const drawNotesAndSignature = () => {
    sectionTitle("ხელმოწერა");
    ensureSpace(26);
    const sigW = 72;
    const sigX = pageWidth - margin - sigW;
    doc.setDrawColor(...theme.line);
    doc.setLineWidth(0.35);
    doc.line(sigX, y + 15, sigX + sigW, y + 15);
    setText(8, "bold", theme.text);
    doc.text("უფლებამოსილი პირი", sigX, y);
    setText(7.5, "normal", theme.muted);
    doc.text(seller.representative, sigX, y + 7);
    doc.text("ხელმოწერა", sigX + sigW / 2, y + 21, { align: "center" });
  };

  drawHeader();
  drawParties();
  drawItems();
  drawTotals();
  positionClosingBlock();
  drawPaymentDetails();
  drawNotesAndSignature();

  doc.save(`Invoice_${safe(invoice?.id, "draft")}.pdf`);
}
