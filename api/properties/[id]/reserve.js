const handleApiRequest = require("../../_handler.cjs");

module.exports = async function handlePropertyAction(request, response) {
  const action = new URL(request.url, "http://localhost").searchParams.get("action");
  if (action === "rate") {
    const propertyId = new URL(request.url, "http://localhost").pathname
      .split("/")[3];
    request.url = `/api/properties/${propertyId}/rate`;
    return handleApiRequest(request, response);
  }
  return handleApiRequest(request, response);
};
