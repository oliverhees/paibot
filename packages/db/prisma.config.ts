import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// dotenv prints one random tip (a bundled advertisement, not a Prisma message) unless it is quiet.
// Debug switches it on again, and so does DOTENV_CONFIG_DEBUG in the environment or in a .env file.
// Both switches are pinned here before any config() call; dotenv never overwrites existing keys.
process.env.DOTENV_CONFIG_QUIET = "true";
process.env.DOTENV_CONFIG_DEBUG = "false";

const here = path.dirname(fileURLToPath(import.meta.url));
const rootEnv = path.resolve(here, "../../.env");
if (existsSync(rootEnv)) config({ path: rootEnv, quiet: true, debug: false });
config({ quiet: true, debug: false });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    // The migrate command passes a copy without the deferred migrations it holds back.
    path: process.env.PAIBOT_MIGRATIONS_PATH || "prisma/migrations",
  },
  datasource: {
    // Migrations run as the owner role; DATABASE_URL may be the app's runtime login.
    url:
      process.env.DATABASE_MIGRATION_URL ||
      process.env.DATABASE_URL ||
      "postgres://paibot:paibot@127.0.0.1:5433/paibot",
  },
});
