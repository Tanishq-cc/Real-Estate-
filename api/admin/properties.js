const handleApiRequest = require("../_handler.cjs");

module.exports = async function handleAdminProperties(request, response) {
  const action = new URL(request.url, "http://localhost").searchParams.get("action");
  if (action === "reservations") {
    request.url = "/api/admin/reservations";
    return handleApiRequest(request, response);
  }
  if (action === "brokers") {
    request.url = "/api/admin/brokers";
    return handleApiRequest(request, response);
  }
  if (action === "users") {
    request.url = "/api/admin/users";
    return handleApiRequest(request, response);
  }
  if (action === "ratings") {
    request.url = "/api/admin/ratings";
    return handleApiRequest(request, response);
  }
  return handleApiRequest(request, response);
};
