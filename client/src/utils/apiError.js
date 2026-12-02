export function apiErrorMessage(error, fallback = "Unable to complete the request") {
  const data = error.response?.data;
  const issue = data?.errors?.[0];
  return (typeof issue === "string" ? issue : issue?.message) || data?.message || fallback;
}
