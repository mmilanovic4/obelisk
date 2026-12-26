import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: [".env.local", ".env"], quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Migrations need a direct connection. The application itself connects
    // through the pooled DATABASE_URL (see src/lib/db.js).
    url: process.env.DATABASE_URL_UNPOOLED ?? "",
  },
});
