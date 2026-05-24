export const exportHtmlAsPdf = async (fullHtml, filename) => {
  const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
    import("jspdf"),
    import("html2canvas"),
  ]);

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = "794px";
  iframe.style.height = "1123px";
  iframe.style.opacity = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  try {
    await new Promise((resolve) => {
      iframe.onload = resolve;
      iframe.srcdoc = fullHtml;
    });

    const doc = iframe.contentDocument;
    const target = doc?.body?.firstElementChild || doc?.body;
    if (!target) throw new Error("Template preview body not found");
    if (doc?.fonts?.ready) await doc.fonts.ready;

    const canvas = await html2canvas(target, {
      scale: 1.45,
      useCORS: true,
      backgroundColor: "#ffffff",
      windowWidth: target.scrollWidth,
      windowHeight: target.scrollHeight,
    });

    const getAvoidBreakRanges = () => {
      const rootRect = target.getBoundingClientRect();
      const scaleY = canvas.height / Math.max(target.scrollHeight, rootRect.height || 1);

      return Array.from(
        doc.querySelectorAll("[data-pdf-avoid-break='true'], .acceptance-act .party-details"),
      )
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            top: Math.max(0, Math.floor((rect.top - rootRect.top) * scaleY) - 24),
            bottom: Math.ceil((rect.bottom - rootRect.top) * scaleY) + 24,
          };
        })
        .filter((range) => range.bottom > range.top);
    };

    const findContentBottom = (sourceCanvas) => {
      const context = sourceCanvas.getContext("2d");
      const { width, height } = sourceCanvas;
      const step = 6;

      for (let y = height - 1; y >= 0; y -= step) {
        const row = context.getImageData(0, y, width, 1).data;
        for (let x = 0; x < width; x += step) {
          const index = x * 4;
          const r = row[index];
          const g = row[index + 1];
          const b = row[index + 2];
          const a = row[index + 3];
          if (a > 10 && (r < 246 || g < 246 || b < 246)) return Math.min(height, y + 24);
        }
      }

      return height;
    };

    const isBlankSlice = (sourceCanvas) => {
      const context = sourceCanvas.getContext("2d");
      const { width, height } = sourceCanvas;
      const step = 8;
      const data = context.getImageData(0, 0, width, height).data;

      for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
          const index = (y * width + x) * 4;
          const r = data[index];
          const g = data[index + 1];
          const b = data[index + 2];
          const a = data[index + 3];
          if (a > 10 && (r < 246 || g < 246 || b < 246)) return false;
        }
      }

      return true;
    };

    const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const pageHeightPx = Math.floor((canvas.width * pageHeight) / pageWidth);
    const contentHeight = Math.min(canvas.height, findContentBottom(canvas));
    const avoidBreakRanges = getAvoidBreakRanges().filter(
      (range) => range.bottom - range.top < pageHeightPx * 0.85,
    );
    const pageCanvas = document.createElement("canvas");
    const pageContext = pageCanvas.getContext("2d");

    pageCanvas.width = canvas.width;

    let renderedHeight = 0;
    let pageIndex = 0;

    while (renderedHeight < contentHeight) {
      let sliceHeight = Math.min(pageHeightPx, contentHeight - renderedHeight);
      const pageBottom = renderedHeight + sliceHeight;
      const blockingRange =
        pageBottom < contentHeight
          ? avoidBreakRanges.find(
              (range) =>
                range.top < pageBottom &&
                range.bottom > pageBottom &&
                range.top > renderedHeight + pageHeightPx * 0.35,
            )
          : null;

      if (blockingRange) {
        sliceHeight = Math.max(1, blockingRange.top - renderedHeight);
      }

      pageCanvas.height = sliceHeight;

      pageContext.fillStyle = "#ffffff";
      pageContext.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      pageContext.drawImage(
        canvas,
        0,
        renderedHeight,
        canvas.width,
        sliceHeight,
        0,
        0,
        pageCanvas.width,
        sliceHeight
      );

      if (pageIndex > 0 && isBlankSlice(pageCanvas)) break;

      const imageHeight = (sliceHeight * pageWidth) / canvas.width;
      const imageData = pageCanvas.toDataURL("image/jpeg", 0.72);

      if (pageIndex > 0) pdf.addPage();
      pdf.addImage(imageData, "JPEG", 0, 0, pageWidth, imageHeight, undefined, "FAST");

      renderedHeight += sliceHeight;
      pageIndex += 1;
    }

    pdf.save(filename);
  } finally {
    document.body.removeChild(iframe);
  }
};
