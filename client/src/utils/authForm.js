// Keep these presentation checks aligned with server/src/validators/auth.validator.js.
export function validateAuthForm(mode, values) {
  const errors = {};
  if (mode === "register") {
    if (values.username.length < 3 || values.username.length > 30) errors.username = "Use 3–30 characters for your username.";
    else if (!/^[a-zA-Z0-9_]+$/.test(values.username)) errors.username = "Use letters, numbers and underscores only.";
    if (!values.email.trim() || values.email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
    if (values.password.length < 6) errors.password = "Use at least 6 characters.";
    else if (new TextEncoder().encode(values.password).length > 72) errors.password = "Use a password of at most 72 UTF-8 bytes. Some characters use more than one byte.";
  } else {
    if (!values.identifier.trim()) errors.identifier = "Enter your email or username.";
    else if (values.identifier.trim().length > 254) errors.identifier = "Use at most 254 characters.";
    if (!values.password) errors.password = "Enter your password.";
    else if (values.password.length > 1024) errors.password = "Use at most 1024 characters.";
  }
  return errors;
}

export function authRequestError(error, mode) {
  if (!error.response) return { message: "Couldn't reach VaultDrive. Check your connection and try again.", fields: {} };
  const { status, data } = error.response;
  const message = typeof data?.message === "string" ? data.message : "";
  const fields = {};
  for (const issue of Array.isArray(data?.errors) ? data.errors : []) {
    const text = typeof issue === "string" ? issue : typeof issue?.message === "string" ? issue.message : "";
    const match = text?.match(/^(username|email|password|identifier):\s*(.+)$/);
    if (match) fields[match[1]] = match[2];
  }
  if (status === 409 && mode === "register") {
    if (/username/i.test(message)) fields.username = "That username is already taken. Try another.";
    else if (/email/i.test(message)) fields.email = "An account with this email already exists. Sign in instead.";
  }
  if (Object.keys(fields).length) return { message: "Check the highlighted fields and try again.", fields };
  if (status === 401) return { message: mode === "google" ? "Google sign-in could not be verified. Try again or continue with email." : "Your email/username or password is incorrect. Try again.", fields };
  if (status >= 500) return { message: "VaultDrive is temporarily unavailable. Please try again shortly.", fields };
  return { message: message || "Unable to continue. Please try again.", fields };
}
