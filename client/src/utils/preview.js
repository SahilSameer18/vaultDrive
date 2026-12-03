/** Browser previews use existing content tickets; unknown formats remain downloads. */
export function previewCategory(name = "", mimeType = "") {
  const ext = name.split(".").pop()?.toLowerCase();
  const type = mimeType.toLowerCase();
  if (type.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp", "ico"].includes(ext)) return "image";
  if (type.startsWith("video/") || ["mp4", "webm", "mov", "mkv", "avi"].includes(ext)) return "video";
  if (type.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a", "aac", "flac"].includes(ext)) return "audio";
  if (ext === "pdf" || type.includes("pdf")) return "pdf";
  if (type.startsWith("text/") || type.includes("json") || type.includes("javascript") || ["js", "jsx", "ts", "tsx", "html", "css", "json", "txt", "md", "py", "java", "c", "cpp", "go", "rs", "sql", "sh", "yaml", "yml", "xml"].includes(ext)) return "text";
  return "unsupported";
}
