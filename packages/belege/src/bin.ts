// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { runCli } from "./cli/cli.js";
import { service } from "./cli/service.js";
import { safeDescription } from "./config-error.js";

// Whatever escapes `runCli` is shown by kind and code only: Node would print the error with its
// input, which can hold a connection URL with its password.
const fail = (error: unknown) => {
  console.error(`Fehler: ${safeDescription(error)}`);
  process.exit(2);
};
process.on("uncaughtException", fail);
process.on("unhandledRejection", fail);

// pnpm runs package scripts in the package folder; paths are meant from where it was called.
const fromCaller = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);

process.exitCode = await runCli(process.argv.slice(2), {
  env: process.env,
  readFile: (path) => readFile(fromCaller(path), "utf8"),
  writeFile: (path, text) => writeFile(fromCaller(path), text, { encoding: "utf8", flag: "wx" }),
  out: (line) => console.log(line),
  err: (line) => console.error(line),
  service,
});
