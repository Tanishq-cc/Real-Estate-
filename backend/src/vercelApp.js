import { createConfiguredApp } from "./createConfiguredApp.js";

const { app } = await createConfiguredApp();
app.set("trust proxy", 1);

export default app;
