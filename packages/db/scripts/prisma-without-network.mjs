// @license Apache-2.0

import { spawnSync } from "node:child_process";

const [action = "generate", ...args] = process.argv.slice(2);
const command = process.platform === "win32" ? "prisma.cmd" : "prisma";
const result = spawnSync(command, [action, ...args], {
  env: {
    ...process.env,
    CHECKPOINT_DISABLE: "1",
    DOTENV_CONFIG_QUIET: "1",
    DOTENV_CONFIG_DEBUG: "false",
    PRISMA_DISABLE_TELEMETRY: "1",
    PRISMA_HIDE_UPDATE_MESSAGE: "1",
    DO_NOT_TRACK: "1",
  },
  stdio: "inherit",
  // Node refuses to spawn .cmd files without a shell on Windows (EINVAL). The arguments come from package scripts only.
  shell: process.platform === "win32",
});

if (result.error) {
  process.stderr.write(`Prisma konnte nicht gestartet werden: ${result.error.message}\n`);
  process.exitCode = 1;
} else if (result.signal) {
  process.stderr.write(`Prisma wurde durch ${result.signal} beendet.\n`);
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
