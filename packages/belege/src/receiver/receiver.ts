// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
import { createHash, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { createServer } from "node:http";
import { z } from "zod";
import type { ReceiptEvent } from "../chain/receipt.js";
import { receiptEvent } from "../chain/receipt.js";
import type { ChainStatus } from "../chain/status.js";
import { EventMismatchError } from "../store/store.js";

/** The forwarder posts at most 500 events per request; this leaves room for large metadata. */
const MAX_BODY_BYTES = 8 * 1024 * 1024;
/** Twice the forwarder's batch, so one post cannot hold the chain's lock for long. */
const MAX_EVENTS = 1000;
/** A page of the audit log holds at most 500 events, so one lookup never needs more ids. */
export const MAX_LOOKUP_IDS = 500;
const MAX_LOOKUP_BYTES = 256 * 1024;

const LookupRequest = z.strictObject({
  organisation: z.string().min(1).max(200),
  ids: z.array(z.string().min(1).max(200)).max(MAX_LOOKUP_IDS),
});

/** What the app may read. Absent: the receiver only takes events and answers 404 to reads. */
export interface ReceiptReader {
  status(): Promise<ChainStatus>;
  /** The ids among `ids` that have a receipt of this organization. */
  receipted(organisation: string, ids: readonly string[]): Promise<string[]>;
  /** The export (header line, then one line per receipt), or nothing while the chain is empty. */
  exportLines(): Promise<AsyncIterable<string> | undefined>;
}

export interface ReceiverOptions {
  path: string;
  /** The exact `Authorization` header the forwarder sends. */
  authorization: string;
  append(events: readonly ReceiptEvent[]): Promise<{ added: number; duplicates: number }>;
  read?: ReceiptReader;
  log(event: string, fields?: Record<string, number | string>): void;
}

class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Result = { json: unknown } | { stream: AsyncIterable<string> };

/**
 * Takes the audit forwarder's JSON Lines and appends them to the chain. Answers 2xx only once
 * every event is in the chain, so a failed post is sent again and nothing is skipped; a resent
 * event is recognised by its id. Under `<path>/status`, `<path>/belegt` and `<path>/export` it
 * lets the app read (same token), when `read` is given.
 */
export function createReceiver(options: ReceiverOptions): Server {
  const expected = digest(options.authorization);
  return createServer((request, response) => {
    handle(request, expected, options).then(
      (result) =>
        "stream" in result
          ? streamLines(response, result.stream, options)
          : reply(response, 200, result.json),
      (error: unknown) => {
        if (error instanceof RequestError) {
          options.log("belege.abgelehnt", { status: error.status, grund: error.message });
          reply(response, error.status, { fehler: error.message });
          return;
        }
        options.log("belege.fehler", {
          grund: error instanceof Error ? error.message : String(error),
        });
        reply(response, 503, { fehler: "Belege konnten nicht verarbeitet werden." });
      },
    );
  });
}

async function handle(
  request: IncomingMessage,
  expected: Buffer,
  options: ReceiverOptions,
): Promise<Result> {
  const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
  const route = routeOf(pathname, options);
  if (route === undefined) throw new RequestError(404, "Unbekannter Pfad.");
  if (request.method !== route.method) throw new RequestError(405, `Nur ${route.method}.`);
  if (!timingSafeEqual(digest(request.headers.authorization ?? ""), expected))
    throw new RequestError(401, "Zugang fehlt oder ist falsch.");
  if (route.name === "status") return { json: await reader(options).status() };
  if (route.name === "belegt") return { json: await lookup(request, reader(options)) };
  if (route.name === "export") {
    const lines = await reader(options).exportLines();
    if (lines === undefined) throw new RequestError(409, "Die Kette hat noch keinen Beleg.");
    return { stream: lines };
  }
  return { json: await append(request, options) };
}

type RouteName = "append" | "status" | "belegt" | "export";

function routeOf(
  pathname: string,
  options: ReceiverOptions,
): { name: RouteName; method: "GET" | "POST" } | undefined {
  if (pathname === options.path) return { name: "append", method: "POST" };
  if (options.read === undefined) return undefined;
  if (pathname === `${options.path}/status`) return { name: "status", method: "GET" };
  if (pathname === `${options.path}/belegt`) return { name: "belegt", method: "POST" };
  if (pathname === `${options.path}/export`) return { name: "export", method: "GET" };
  return undefined;
}

function reader(options: ReceiverOptions): ReceiptReader {
  // `routeOf` lets a read route through only when `read` is set.
  return options.read as ReceiptReader;
}

async function lookup(
  request: IncomingMessage,
  read: ReceiptReader,
): Promise<{ belegt: string[] }> {
  let input: z.infer<typeof LookupRequest>;
  try {
    input = LookupRequest.parse(JSON.parse(await readBody(request, MAX_LOOKUP_BYTES)));
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(400, "Anfrage ist keine gültige Belegt-Abfrage.");
  }
  return { belegt: await read.receipted(input.organisation, [...new Set(input.ids)]) };
}

async function append(
  request: IncomingMessage,
  options: ReceiverOptions,
): Promise<{ neu: number; doppelt: number }> {
  const events = parseLines(await readBody(request));
  let result: { added: number; duplicates: number };
  try {
    result = await options.append(events);
  } catch (error) {
    if (!(error instanceof EventMismatchError)) throw error;
    options.log("belege.abweichend", { ereignis: error.eventId });
    throw new RequestError(409, "Ein bekanntes Ereignis kam mit anderem Inhalt.");
  }
  options.log("belege.angehaengt", { neu: result.added, doppelt: result.duplicates });
  return { neu: result.added, doppelt: result.duplicates };
}

function digest(text: string): Buffer {
  return createHash("sha256").update(text, "utf8").digest();
}

async function readBody(request: IncomingMessage, limit = MAX_BODY_BYTES): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new RequestError(413, "Zu viele Daten auf einmal.");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** A line the receiver cannot read rejects the whole post, so the forwarder keeps it. */
function parseLines(text: string): ReceiptEvent[] {
  const lines = text.split("\n").filter((line) => line.trim() !== "");
  if (lines.length > MAX_EVENTS) throw new RequestError(413, "Zu viele Ereignisse auf einmal.");
  return lines.map((line, index) => {
    try {
      return receiptEvent(JSON.parse(line));
    } catch {
      throw new RequestError(400, `Zeile ${index + 1} ist kein Audit-Ereignis.`);
    }
  });
}

function reply(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

/**
 * Sends the lines as they come, so a long chain is never held in memory. The status is already
 * 200 when a read fails halfway; the connection is then cut, which a client sees as an error
 * instead of a file that looks whole.
 */
async function streamLines(
  response: ServerResponse,
  lines: AsyncIterable<string>,
  options: ReceiverOptions,
): Promise<void> {
  let closed = false;
  response.once("close", () => {
    closed = true;
  });
  response.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
  try {
    for await (const line of lines) {
      if (closed) return;
      if (!response.write(line))
        await new Promise<void>((resolve) => {
          response.once("drain", resolve);
          response.once("close", resolve);
        });
    }
    response.end();
  } catch (error) {
    options.log("belege.fehler", {
      grund: error instanceof Error ? error.name : "Unbekannter Fehler",
    });
    response.destroy();
  }
}
