import { createServer } from "node:http";
import { createConfiguredApp } from "./createConfiguredApp.js";

const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || "::";
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port.");
}
const { app, userStore } = await createConfiguredApp();
const server = createServer(app);

server.listen({ port, host, ipv6Only: false }, () => {
  console.log(`EstateHub backend listening on port ${port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => {
      userStore.close().then(() => process.exit(0));
    });
  });
}
