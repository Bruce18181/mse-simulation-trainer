// Replaces the Quick Suite runtime-lib's downloadFile helper with a plain browser download
// (object URL + a temporary anchor click). Used by SitiReport.tsx for JSON/transcript exports.
export async function downloadFile(filename: string, blob: Blob): Promise<void> {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
