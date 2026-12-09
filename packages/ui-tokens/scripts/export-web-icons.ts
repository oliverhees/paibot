// Writes the web app's browser-tab and home-screen icons from the brand mark
// (assets/brand/pai.svg). Run `pnpm --filter @paibot/ui-tokens export:web-icons` after changing
// the SVG. The desktop and mobile app icons keep their own export (export-brand.ts).
import { copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { webDarkOverrides } from "../src/index.ts";
import { markOnPlate, roundCorners, writeIco, writePng } from "./raster.ts";

const root = new URL("../../../", import.meta.url);
const path = (name: string) => fileURLToPath(new URL(name, root));
const mark = path("packages/ui-tokens/assets/brand/pai.svg");
const publicDir = "apps/web/public";

const square = await markOnPlate(mark, webDarkOverrides.background);
const rounded = await roundCorners(square);

// The vector is the tab icon browsers prefer; the raster files stay for the ones that do not.
await copyFile(mark, path(`${publicDir}/favicon.svg`));
await writePng(rounded, path(`${publicDir}/favicon-16x16.png`), 16);
await writePng(rounded, path(`${publicDir}/favicon-32x32.png`), 32);
await writePng(rounded, path(`${publicDir}/favicon.png`), 128);
await writePng(square, path(`${publicDir}/apple-touch-icon.png`), 180);
await writePng(square, path(`${publicDir}/icon-192.png`), 192);
await writePng(square, path(`${publicDir}/icon-512.png`), 512);
await writeIco(rounded, path(`${publicDir}/favicon.ico`), [16, 32, 48]);

console.log(`export:web-icons: ${publicDir} geschrieben.`);
