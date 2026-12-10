const MAX_SIDE = 640;
/** Batas panjang data URL. Jauh di bawah batas 1 MB per dokumen Firestore dan ringan untuk katalog. */
const MAX_CHARS = 150_000;

/**
 * Mengecilkan gambar di browser lalu mengubahnya jadi data URL yang disimpan langsung di dokumen hadiah,
 * sehingga unggah file tidak membutuhkan Firebase Storage.
 */
export async function imageFileToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("File ini tidak bisa dibaca sebagai gambar. Pakai JPG, PNG, atau WebP.");
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Browser ini tidak bisa memproses gambar.");
  // Latar putih agar bagian transparan tidak menjadi hitam saat disimpan sebagai JPEG.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.85, 0.7, 0.55, 0.4]) {
    let url = canvas.toDataURL("image/webp", quality);
    // Safari mengembalikan PNG bila tidak bisa menulis WebP.
    if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= MAX_CHARS) return url;
  }
  throw new Error("Gambar masih terlalu besar setelah dikecilkan. Coba foto lain.");
}
