import dotenv from "dotenv";
import dns from "node:dns";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { seedAdmin } from "./config/seedAdmin.js";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const port = Number(process.env.PORT || 4000);

try {
  if (process.env.DNS_SERVERS?.trim()) {
    const servers = process.env.DNS_SERVERS.split(",").map((server) => server.trim()).filter(Boolean);
    if (servers.length === 0) throw new Error("DNS_SERVERS must contain at least one DNS server address");
    dns.setServers(servers);
  }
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
