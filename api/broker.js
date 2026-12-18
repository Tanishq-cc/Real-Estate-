const handleApiRequest = require("./_handler.cjs");

module.exports = async function handleBrokerRequest(request, response) {
  const action = new URL(request.url, "http://localhost").searchParams.get("action");
  if (![
    "login",
    "signup",
    "properties",
    "reservations",
    "profile",
    "ratings",
    "reservation-status",
    "images",
  ].includes(action)) {
    response.statusCode = 404;
    response.end("Broker endpoint not found.");
    return;
  }
  if (action === "reservations") {
    const id = new URL(request.url, "http://localhost").searchParams.get("id");
    if (request.method === "DELETE" && id) {
      request.url = `/api/broker/reservations/${id}`;
      return handleApiRequest(request, response);
    }
  }
  request.url = `/api/broker/${action}`;
  return handleApiRequest(request, response);
};
