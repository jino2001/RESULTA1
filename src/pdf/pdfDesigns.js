export const PDF_DESIGNS = [
  { id: "modern", label: "Modern Premium" },
  { id: "classic_navy", label: "Classic Navy" },
  { id: "minimal_indigo", label: "Minimal Indigo" },
  { id: "corporate", label: "Corporate Blue" },
  { id: "emerald_ledger", label: "Emerald Ledger" },
  { id: "graphite_gold", label: "Graphite Gold" },
  { id: "burgundy_formal", label: "Burgundy Formal" },
  { id: "teal_clarity", label: "Teal Clarity" },
  { id: "slate_mono", label: "Slate Mono" },
  { id: "royal_violet", label: "Royal Violet" },
];

export const PDF_THEMES = {
  modern: {
    bg: [255, 255, 255],
    text: [33, 37, 41],
    muted: [107, 114, 128],
    line: [224, 231, 255],
    header: [28, 35, 43],
    accent: [184, 146, 87],
    soft: [245, 247, 250],
    softAccent: [250, 246, 238],
    headerH: 56,
  },
  classic_navy: {
    bg: [255, 255, 255],
    text: [24, 39, 75],
    muted: [96, 110, 139],
    line: [214, 223, 240],
    header: [20, 45, 85],
    accent: [39, 84, 138],
    soft: [245, 248, 252],
    softAccent: [236, 242, 250],
    headerH: 58,
  },
  minimal_indigo: {
    bg: [255, 255, 255],
    text: [31, 41, 55],
    muted: [107, 114, 128],
    line: [229, 231, 235],
    header: [255, 255, 255],
    accent: [79, 70, 229],
    soft: [249, 250, 251],
    softAccent: [238, 242, 255],
    headerH: 42,
  },
  corporate: {
    bg: [255, 255, 255],
    text: [15, 23, 42],
    muted: [100, 116, 139],
    line: [226, 232, 240],
    header: [15, 35, 60],
    accent: [15, 35, 60],
    soft: [248, 250, 252],
    softAccent: [241, 245, 249],
    headerH: 52,
  },
  emerald_ledger: {
    bg: [255, 255, 255],
    text: [18, 42, 35],
    muted: [84, 112, 103],
    line: [204, 224, 218],
    header: [18, 87, 64],
    accent: [20, 132, 92],
    soft: [246, 250, 248],
    softAccent: [230, 246, 239],
    headerH: 54,
  },
  graphite_gold: {
    bg: [255, 255, 255],
    text: [35, 35, 35],
    muted: [113, 113, 122],
    line: [226, 226, 226],
    header: [23, 23, 23],
    accent: [196, 154, 77],
    soft: [247, 247, 247],
    softAccent: [252, 246, 232],
    headerH: 56,
  },
  burgundy_formal: {
    bg: [255, 255, 255],
    text: [55, 31, 39],
    muted: [122, 91, 100],
    line: [232, 213, 219],
    header: [96, 28, 48],
    accent: [148, 50, 73],
    soft: [251, 247, 248],
    softAccent: [249, 233, 237],
    headerH: 54,
  },
  teal_clarity: {
    bg: [255, 255, 255],
    text: [21, 45, 50],
    muted: [84, 112, 119],
    line: [202, 225, 230],
    header: [15, 92, 105],
    accent: [17, 138, 158],
    soft: [246, 250, 251],
    softAccent: [226, 246, 249],
    headerH: 52,
  },
  slate_mono: {
    bg: [255, 255, 255],
    text: [30, 41, 59],
    muted: [100, 116, 139],
    line: [203, 213, 225],
    header: [51, 65, 85],
    accent: [71, 85, 105],
    soft: [248, 250, 252],
    softAccent: [241, 245, 249],
    headerH: 48,
  },
  royal_violet: {
    bg: [255, 255, 255],
    text: [45, 35, 75],
    muted: [105, 94, 135],
    line: [222, 216, 244],
    header: [72, 43, 133],
    accent: [109, 80, 191],
    soft: [249, 247, 253],
    softAccent: [239, 234, 252],
    headerH: 56,
  },
};

export const getPDFTheme = (variant = "modern") => PDF_THEMES[variant] || PDF_THEMES.modern;

export function applyDocumentFrame(doc, theme, opts = {}) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = opts.margin ?? 20;
  const title = opts.title ?? "";
  const subtitle = opts.subtitle ?? "";
  const docNo = opts.docNo ?? "";
  const date = opts.date ?? new Date().toLocaleDateString("ka-GE");
  const logo = opts.logo;
  const companyName = opts.companyName ?? "";
  const isMinimal = theme.header[0] > 245 && theme.header[1] > 245 && theme.header[2] > 245;
  const headerH = isMinimal ? 46 : 44;
  const primary = isMinimal ? theme.text : [255, 255, 255];
  const muted = isMinimal ? theme.muted : [220, 226, 235];
  const metaValue = isMinimal ? theme.accent : [255, 255, 255];

  doc.setFillColor(...theme.header);
  doc.rect(0, 0, pageWidth, headerH, "F");
  doc.setFillColor(...theme.accent);
  doc.rect(0, headerH - 2.2, pageWidth, 2.2, "F");

  if (logo) {
    try {
      const type = String(logo).includes("png") ? "PNG" : "JPEG";
      const logoBox = { x: margin, y: 5, w: 12, h: 12 };
      const props = doc.getImageProperties(logo);
      const scale = Math.min(logoBox.w / props.width, logoBox.h / props.height);
      const logoW = props.width * scale;
      const logoH = props.height * scale;
      const logoX = logoBox.x;
      const logoY = logoBox.y + (logoBox.h - logoH) / 2;
      doc.addImage(logo, type, logoX, logoY, logoW, logoH);
    } catch {}

    doc.setFont("NotoGeo", "normal");
    doc.setFontSize(5.8);
    doc.setTextColor(...muted);
    const companyLines = doc.splitTextToSize(companyName, 34).slice(0, 2);
    if (companyLines.length) {
      doc.text(companyLines, margin + 6, 20.5, {
        align: "center",
        lineHeightFactor: 1.15,
      });
    }
  }

  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...primary);
  doc.text(title, pageWidth / 2, 14.5, { align: "center" });

  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(6.6);
  doc.setTextColor(...muted);
  if (subtitle) doc.text(doc.splitTextToSize(subtitle, 92).slice(0, 1), pageWidth / 2, 23.5, { align: "center" });
  doc.text("დოკუმენტის ნომერი", margin, 26);
  doc.text("თარიღი", pageWidth - margin, 26, { align: "right" });
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...metaValue);
  doc.text(docNo, margin, 34);
  doc.text(date, pageWidth - margin, 34, { align: "right" });

  doc.setDrawColor(...theme.line);
  doc.setLineWidth(0.25);
  doc.line(margin, pageHeight - 17, pageWidth - margin, pageHeight - 17);
  doc.setFontSize(8);
  doc.setTextColor(...theme.muted);
  doc.text("Generated by Invoice Studio", pageWidth / 2, pageHeight - 10, { align: "center" });
  return;

  doc.setFillColor(...theme.header);
  doc.rect(0, 23, pageWidth, 14, "F");
  doc.setFillColor(...theme.accent);
  doc.rect(0, headerH - 2.2, pageWidth, 2.2, "F");
  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(6.6);
  doc.setTextColor(...muted);
  doc.text("დოკუმენტის ნომერი", margin, 28);
  doc.text("თარიღი", pageWidth - margin, 28, { align: "right" });
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...metaValue);
  doc.text(docNo, margin, 34);
  doc.text(date, pageWidth - margin, 34, { align: "right" });

  doc.setFillColor(...theme.header);
  doc.rect(0, 0, pageWidth, 34, "F");
  doc.setFillColor(...theme.accent);
  doc.rect(0, 34, pageWidth, 2.2, "F");
  if (logo) {
    try {
      const type = logo.includes("png") ? "PNG" : "JPEG";
      doc.addImage(logo, type, margin, 8, 20, 20);
    } catch {}
  }
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(15);
  doc.setTextColor(255, 255, 255);
  doc.text(title, logo ? margin + 26 : margin, 17);
  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(220, 226, 235);
  if (subtitle) doc.text(subtitle, logo ? margin + 26 : margin, 25);
  doc.text(docNo, pageWidth - margin, 15, { align: "right" });
  doc.text(date, pageWidth - margin, 24, { align: "right" });

  doc.setFillColor(...theme.header);
  doc.rect(0, 0, pageWidth, headerH, "F");
  doc.setFillColor(...theme.accent);
  doc.rect(0, headerH - 2.2, pageWidth, 2.2, "F");
  if (logo) {
    try {
      const type = String(logo).includes("png") ? "PNG" : "JPEG";
      const logoBox = { x: margin, y: 5, w: 12, h: 12 };
      const props = doc.getImageProperties(logo);
      const scale = Math.min(logoBox.w / props.width, logoBox.h / props.height);
      doc.addImage(logo, type, logoBox.x, logoBox.y + (logoBox.h - props.height * scale) / 2, props.width * scale, props.height * scale);
    } catch {}
    doc.setFont("NotoGeo", "normal");
    doc.setFontSize(5.8);
    doc.setTextColor(...muted);
    const companyLines = doc.splitTextToSize(companyName, 34).slice(0, 2);
    if (companyLines.length) {
      doc.text(companyLines, margin + 6, 20.5, { align: "center", lineHeightFactor: 1.15 });
    }
  }
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...primary);
  doc.text(title, pageWidth / 2, 14.5, { align: "center" });
  doc.setFont("NotoGeo", "normal");
  doc.setFontSize(6.6);
  doc.setTextColor(...muted);
  doc.text("დოკუმენტის ნომერი", margin, 28);
  doc.text("თარიღი", pageWidth - margin, 28, { align: "right" });
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...metaValue);
  doc.text(docNo, margin, 34);
  doc.text(date, pageWidth - margin, 34, { align: "right" });

  doc.setDrawColor(...theme.line);
  doc.setLineWidth(0.25);
  doc.line(margin, pageHeight - 17, pageWidth - margin, pageHeight - 17);
  doc.setFontSize(8);
  doc.setTextColor(...theme.muted);
  doc.text("Generated by Invoice Studio", pageWidth / 2, pageHeight - 10, { align: "center" });
}

export function drawInfoBand(doc, theme, x, y, w, h, title) {
  doc.setFillColor(...theme.softAccent);
  doc.roundedRect(x, y, w, h, 2, 2, "F");
  doc.setDrawColor(...theme.line);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 2, 2, "S");
  doc.setFont("NotoGeo", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...theme.accent);
  doc.text(title, x + 5, y + 6);
}
