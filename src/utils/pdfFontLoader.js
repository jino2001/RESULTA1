// src/utils/pdfFontLoader.js

// .ttf ფაილი წაიკითხე როგორც ArrayBuffer
export async function loadGeorgianFont(doc) {
  const regularFont = await fetch("/fonts/NotoSansGeorgian-Regular.ttf").then(
    (res) => res.arrayBuffer(),
  );

  const boldFont = await fetch("/fonts/NotoSansGeorgian-Bold.ttf").then((res) =>
    res.arrayBuffer(),
  );

  // გადაკეთება base64-ში
  const regularBase64 = arrayBufferToBase64(regularFont);
  const boldBase64 = arrayBufferToBase64(boldFont);

  // jsPDF-ში რეგისტრაცია
  doc.addFileToVFS("NotoGeo-Regular.ttf", regularBase64);
  doc.addFont("NotoGeo-Regular.ttf", "NotoGeo", "normal");

  doc.addFileToVFS("NotoGeo-Bold.ttf", boldBase64);
  doc.addFont("NotoGeo-Bold.ttf", "NotoGeo", "bold");
}

// ArrayBuffer -> Base64
function arrayBufferToBase64(buffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
