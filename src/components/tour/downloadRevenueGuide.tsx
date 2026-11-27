/** Builds the guide only when asked, so the PDF library never weighs on the dashboard */
export async function downloadRevenueGuide(orgName?: string | null) {
  const [{ pdf }, { RevenueGuideDocument }] = await Promise.all([import("@react-pdf/renderer"), import("./RevenueGuideDocument")]);
  const blob = await pdf(<RevenueGuideDocument orgName={orgName} generatedAt={new Date()} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Recurra - How your revenue is calculated.pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
