/** Keep a file: a phone asks where to send it, a computer puts it with the downloads. */
export async function saveFile(file: File): Promise<void> {
  if (document.documentElement.classList.contains("touch") && navigator.canShare?.({ files: [file] })) {
    const settled = await navigator.share({ files: [file] }).then(
      () => true,
      // (Nobody has just touched anything: then a phone does not ask. Somebody who says no means it.)
      (e: unknown) => e instanceof DOMException && e.name === "AbortError",
    );
    if (settled) return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
