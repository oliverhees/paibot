// Shared rasterising for the icon exports: one place that writes a PNG and one that writes an
// ICO, so the brand export and the web icons produce byte-identical formats.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

export async function writePng(input: Buffer, file: string, size: number) {
  await sharp(input).resize(size, size).png().toFile(file);
}

/** PNG frames in ICO are supported by modern Windows and browser favicon loaders. */
export async function writeIco(input: Buffer, file: string, sizes: number[]) {
  const frames = await Promise.all(sizes.map((size) => sharp(input).resize(size).png().toBuffer()));
  const header = Buffer.alloc(6 + frames.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  let offset = header.length;
  frames.forEach((frame, index) => {
    const entry = 6 + index * 16;
    const size = sizes[index] ?? 0;
    header[entry] = header[entry + 1] = size === 256 ? 0 : size;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(frame.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += frame.length;
  });
  await writeFile(file, Buffer.concat([header, ...frames]));
}

/** The plate every square icon sits on: the mark centred on one colour, with an even margin. */
export async function markOnPlate(markSvg: string, background: string, plate = 1024) {
  const mark = await sharp(markSvg, { density: 600 })
    .resize(Math.round(plate * 0.74), Math.round(plate * 0.74))
    .png()
    .toBuffer();
  return sharp({ create: { width: plate, height: plate, channels: 4, background } })
    .composite([{ input: mark, gravity: "centre" }])
    .png()
    .toBuffer();
}

/** Rounds a square icon's corners, as the favicons and the app plates want them. */
export async function roundCorners(input: Buffer, plate = 1024) {
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${plate}" height="${plate}"><rect width="${plate}" height="${plate}" rx="${Math.round(plate * 0.195)}" fill="white"/></svg>`,
  );
  return sharp(input)
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
}
