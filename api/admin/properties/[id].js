const handleApiRequest = require("../../_handler.cjs");

module.exports = async function handleAdminProperty(request, response) {
  const action = new URL(request.url, "http://localhost").searchParams.get("action");
  if (action === "reservation") {
    const id = new URL(request.url, "http://localhost").pathname.split("/").pop();
    request.url = `/api/admin/reservations/${id}`;
    return handleApiRequest(request, response);
  }
  return handleApiRequest(request, response);
};
