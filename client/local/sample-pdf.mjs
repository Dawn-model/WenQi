// One-page ASCII fixture with a real cross-reference table for PDF.js.
export function samplePdf(text) {
  const stream = "BT /F1 12 Tf 50 700 Td (" + text + ") Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let paper = "%PDF-1.4\n",
    xref = "xref\n0 6\n0000000000 65535 f \n";
  for (const [index, obj] of objects.entries()) {
    xref += String(paper.length).padStart(10, "0") + " 00000 n \n";
    paper += index + 1 + " 0 obj\n" + obj + "\nendobj\n";
  }
  return Buffer.from(
    paper +
      xref +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      paper.length +
      "\n%%EOF\n",
  );
}
