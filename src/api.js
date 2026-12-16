const configuredApiUrl = process.env.REACT_APP_API_URL;
const apiBaseUrl = configuredApiUrl
  ? configuredApiUrl.replace(/\/+$/, "")
  : process.env.NODE_ENV === "production"
    ? ""
    : "http://localhost:4000";

export function apiUrl(path) {
  return `${apiBaseUrl}${path}`;
}
