const apiUrl = import.meta.env?.VITE_API_URL || "http://localhost:3000/api/v1";

export function publicShareContentUrl(value, token, base = apiUrl) {
  if (typeof value !== "string" || !value) throw new Error("File delivery is unavailable. Please try again.");
  const api = new URL(base);
  const target = new URL(value, api.origin);
  const expectedPath = `${api.pathname.replace(/\/$/, "")}/files/share/${encodeURIComponent(token)}/content`;
  if (!/^https?:$/.test(target.protocol) || target.origin !== api.origin || target.pathname !== expectedPath) {
    throw new Error("File delivery is unavailable. Please try again.");
  }
  return target.href;
}

export function publicShareFailure(status) {
  const unavailable = [400, 401, 403, 404, 410].includes(status);
  return unavailable ? {
    title: "This link is unavailable",
    description: "The link may have been removed, or the file is no longer shared. Ask the sender for a current link.",
  } : {
    title: "We couldn't load this file",
    description: "There may be a connection or service problem. Try again in a moment.",
  };
}
