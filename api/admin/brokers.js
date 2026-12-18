const handleApiRequest = require("../_handler.cjs");

module.exports = async function handleAdminBroker(request, response) {
  const requestUrl = new URL(request.url, "http://localhost");
  const email = requestUrl.searchParams.get("email");

  if (request.method === "GET" && !email) {
    request.url = "/api/admin/brokers";
    return handleApiRequest(request, response);
  }
  if (["PATCH", "DELETE"].includes(request.method) && email) {
    request.url = `/api/admin/brokers/${encodeURIComponent(email.trim().toLowerCase())}`;
    return handleApiRequest(request, response);
  }

  response.statusCode = 405;
  response.setHeader("Allow", "GET, PATCH, DELETE");
  response.end("Method not allowed.");
};
