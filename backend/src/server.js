import "dotenv/config";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { seedAdmin } from "./config/seedAdmin.js";

const port = Number(process.env.PORT || 4000);

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set to at least 32 characters");
  }
  await connectDatabase();
  await seedAdmin();
  const server = createApp().listen(port, () => {
    console.log(`Event ticket booking API listening on port ${port}`);
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      server.close(async () => {
        await import("mongoose").then(({ default: mongoose }) => mongoose.disconnect());
        process.exit(0);
      });
    });
  }
} catch (error) {
  console.error("Failed to start the API:", error);
  process.exitCode = 1;
}
