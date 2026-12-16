module.exports = async function handleApiRequest(request, response) {
  const { default: app } = await import("../backend/src/vercelApp.js");
  return app(request, response);
};
