import { createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { classifyUpdaterFailure } from "./auto-update.js";
import {
  fetchLinuxUpdateSignature,
  LINUX_UPDATE_PUBLIC_KEY,
  linuxUpdateSignatureMessage,
  SignatureUnreachableError,
  sha512File,
  verifiesDownloadedUpdates,
  verifyDownloadedLinuxUpdate,
  verifyDownloadedUpdate,
  verifyLinuxUpdate,
} from "./linux-update-signature.js";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const dirs: string[] = [];

function appImage(contents = "fake appimage") {
  const dir = mkdtempSync(path.join(tmpdir(), "linux-update-"));
  dirs.push(dir);
  const file = path.join(dir, "PaiBot-1.2.3.AppImage");
  writeFileSync(file, contents);
  return file;
}

async function signatureFor(file: string, key = privateKey, version = "1.2.3") {
  const message = linuxUpdateSignatureMessage(version, path.basename(file), await sha512File(file));
  return `${sign(null, message, key).toString("base64")}\n`;
}

function respond(body: string | null, init: ResponseInit = {}) {
  return vi.fn(async (_url: string) => new Response(body, init));
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("linuxUpdateSignatureMessage", () => {
  it("is the versioned three-line format the release workflow signs", () => {
    expect(
      linuxUpdateSignatureMessage("1.2.3", "PaiBot-1.2.3.AppImage", "ab12").toString("utf8"),
    ).toBe("paibot-linux-update-v1\n1.2.3\nPaiBot-1.2.3.AppImage\nab12\n");
  });

  it("hashes the whole file with SHA-512", async () => {
    const file = appImage("abc");
    expect(await sha512File(file)).toBe(
      "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
    );
  });
});

describe("verifyLinuxUpdate", () => {
  it("accepts a file signed by the key", async () => {
    const file = appImage();
    expect(await verifyLinuxUpdate(file, await signatureFor(file), "1.2.3", publicKey)).toBe(true);
  });

  it("rejects a file changed after signing", async () => {
    const file = appImage();
    const signature = await signatureFor(file);
    writeFileSync(file, "tampered appimage");
    expect(await verifyLinuxUpdate(file, signature, "1.2.3", publicKey)).toBe(false);
  });

  it("rejects a signed older build relabelled as a newer version", async () => {
    const file = appImage();
    const signature = await signatureFor(file);
    expect(await verifyLinuxUpdate(file, signature, "1.3.0", publicKey)).toBe(false);
  });

  it("rejects a signature from another key", async () => {
    const file = appImage();
    const other = generateKeyPairSync("ed25519").privateKey;
    expect(await verifyLinuxUpdate(file, await signatureFor(file, other), "1.2.3", publicKey)).toBe(
      false,
    );
  });

  it("rejects the test key against the embedded release key", async () => {
    const file = appImage();
    expect(createPublicKey(LINUX_UPDATE_PUBLIC_KEY).asymmetricKeyType).toBe("ed25519");
    expect(await verifyLinuxUpdate(file, await signatureFor(file), "1.2.3")).toBe(false);
  });

  it("rejects malformed signatures and file names", async () => {
    const file = appImage();
    expect(await verifyLinuxUpdate(file, "", "1.2.3", publicKey)).toBe(false);
    expect(await verifyLinuxUpdate(file, "not base64!", "1.2.3", publicKey)).toBe(false);
    const renamed = path.join(path.dirname(file), "paibot.sh");
    writeFileSync(renamed, "fake appimage");
    expect(await verifyLinuxUpdate(renamed, await signatureFor(renamed), "1.2.3", publicKey)).toBe(
      false,
    );
  });
});

describe("fetchLinuxUpdateSignature", () => {
  it("reads the signature beside the AppImage in the official release", async () => {
    const fetchUrl = respond("signature\n");
    expect(await fetchLinuxUpdateSignature("1.2.3", "PaiBot-1.2.3.AppImage", fetchUrl)).toBe(
      "signature\n",
    );
    expect(fetchUrl).toHaveBeenCalledWith(
      "https://github.com/oliverhees/paibot/releases/download/v1.2.3/PaiBot-1.2.3.AppImage.sig",
      expect.any(AbortSignal),
    );
  });

  it("refuses versions and names that could point elsewhere", async () => {
    const fetchUrl = respond("signature");
    for (const [version, name] of [
      ["1.2.3/../../x", "PaiBot-1.2.3.AppImage"],
      ["1.2.3", "../PaiBot-1.2.3.AppImage"],
      ["1.2.3", "PaiBot-1.2.3.sh"],
    ] as const) {
      await expect(fetchLinuxUpdateSignature(version, name, fetchUrl)).rejects.toThrow();
    }
    expect(fetchUrl).not.toHaveBeenCalled();
  });

  it("treats a missing signature as a signature failure", async () => {
    const error = await fetchLinuxUpdateSignature(
      "1.2.3",
      "PaiBot-1.2.3.AppImage",
      respond("Not Found", { status: 404 }),
    ).catch((caught: unknown) => caught);
    expect(classifyUpdaterFailure(error).kind).toBe("signature");
  });

  it("gives up on a request that never answers", async () => {
    const hanging = vi.fn(
      (_url: string, signal: AbortSignal) =>
        new Promise<Response>((_resolve, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason)),
        ),
    );
    const error = await fetchLinuxUpdateSignature(
      "1.2.3",
      "PaiBot-1.2.3.AppImage",
      hanging,
      10,
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SignatureUnreachableError);
    expect(classifyUpdaterFailure(error).kind).not.toBe("signature");
  });

  it("stops reading an oversized signature", async () => {
    const large = "a".repeat(4_096);
    await expect(
      fetchLinuxUpdateSignature("1.2.3", "PaiBot-1.2.3.AppImage", respond(large)),
    ).rejects.toThrow("too large");
    await expect(
      fetchLinuxUpdateSignature(
        "1.2.3",
        "PaiBot-1.2.3.AppImage",
        respond("small", { headers: { "content-length": "4096" } }),
      ),
    ).rejects.toThrow("too large");
  });
});

describe("verifyDownloadedLinuxUpdate", () => {
  it.each([
    ["a server error", async () => respond("Unavailable", { status: 503 })],
    [
      "a network failure",
      async () =>
        vi.fn(async () => {
          throw new TypeError("fetch failed");
        }),
    ],
  ])("keeps the download after %s", async (_case, fetchFor) => {
    const file = appImage();
    const error = await verifyDownloadedLinuxUpdate(
      { version: "1.2.3", downloadedFile: file },
      await fetchFor(),
      publicKey,
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SignatureUnreachableError);
    expect(classifyUpdaterFailure(error).kind).not.toBe("signature");
    expect(existsSync(file)).toBe(true);
  });

  it("keeps a verified download", async () => {
    const file = appImage();
    await verifyDownloadedLinuxUpdate(
      { version: "1.2.3", downloadedFile: file },
      respond(await signatureFor(file)),
      publicKey,
    );
    expect(existsSync(file)).toBe(true);
  });

  it.each([
    [
      "tampered",
      async (file: string) => {
        const signature = await signatureFor(file);
        writeFileSync(file, "tampered appimage");
        return respond(signature);
      },
    ],
    ["missing", async () => respond("Not Found", { status: 404 })],
    ["oversized", async () => respond("a".repeat(4_096))],
  ])("deletes a download whose signature is %s", async (_case, fetchFor) => {
    const file = appImage();
    const fetchUrl = await fetchFor(file);
    const error = await verifyDownloadedLinuxUpdate(
      { version: "1.2.3", downloadedFile: file },
      fetchUrl,
      publicKey,
    ).catch((caught: unknown) => caught);
    expect(classifyUpdaterFailure(error).kind).toBe("signature");
    expect(existsSync(file)).toBe(false);
  });
});

// PaiBot: Windows installers carry no Authenticode signature, so they are held to the same Ed25519 check.
describe("verifyDownloadedUpdate for the Windows installer", () => {
  function installer(contents = "fake installer") {
    const dir = mkdtempSync(path.join(tmpdir(), "win-update-"));
    dirs.push(dir);
    const file = path.join(dir, "PaiBot-Setup-1.2.3.exe");
    writeFileSync(file, contents);
    return file;
  }

  it("is the same function the Linux path uses", () => {
    expect(verifyDownloadedUpdate).toBe(verifyDownloadedLinuxUpdate);
  });

  it("fetches the signature beside the installer in the official release", async () => {
    const fetchUrl = respond("signature\n");
    expect(await fetchLinuxUpdateSignature("1.2.3", "PaiBot-Setup-1.2.3.exe", fetchUrl)).toBe(
      "signature\n",
    );
    expect(fetchUrl).toHaveBeenCalledWith(
      "https://github.com/oliverhees/paibot/releases/download/v1.2.3/PaiBot-Setup-1.2.3.exe.sig",
      expect.any(AbortSignal),
    );
  });

  it("keeps an installer with a valid signature", async () => {
    const file = installer();
    await verifyDownloadedUpdate(
      { version: "1.2.3", downloadedFile: file },
      respond(await signatureFor(file)),
      publicKey,
    );
    expect(existsSync(file)).toBe(true);
  });

  it.each([
    [
      "wrong (another key)",
      async (file: string) =>
        respond(await signatureFor(file, generateKeyPairSync("ed25519").privateKey)),
    ],
    [
      "for other content",
      async (file: string) => {
        const signature = await signatureFor(file);
        writeFileSync(file, "tampered installer");
        return respond(signature);
      },
    ],
    ["missing", async () => respond("Not Found", { status: 404 })],
  ])("deletes an installer whose signature is %s", async (_case, fetchFor) => {
    const file = installer();
    const fetchUrl = await fetchFor(file);
    const error = await verifyDownloadedUpdate(
      { version: "1.2.3", downloadedFile: file },
      fetchUrl,
      publicKey,
    ).catch((caught: unknown) => caught);
    expect(classifyUpdaterFailure(error).kind).toBe("signature");
    expect(existsSync(file)).toBe(false);
  });

  it("rejects the test key against the embedded release key", async () => {
    const file = installer();
    expect(await verifyLinuxUpdate(file, await signatureFor(file), "1.2.3")).toBe(false);
  });
});

// PaiBot: attack cases from the security review of the Windows update check.
describe("Windows update attacks", () => {
  const NAME = "PaiBot-Setup-1.2.3.exe";
  const answers = (map: Record<string, string | number | Error>) =>
    vi.fn(async (url: string) => {
      const answer = map[url.split("/download/")[1] ?? ""];
      if (answer instanceof Error) throw answer;
      if (typeof answer === "number") return new Response(null, { status: answer });
      if (answer === undefined) return new Response(null, { status: 404 });
      return new Response(answer, { status: 200 });
    });
  function download(name: string, contents: string) {
    const dir = mkdtempSync(path.join(tmpdir(), "win-attack-"));
    dirs.push(dir);
    const file = path.join(dir, name);
    writeFileSync(file, contents);
    return file;
  }
  async function attempt(file: string, version: string, fetchUrl: ReturnType<typeof answers>) {
    return verifyDownloadedUpdate({ version, downloadedFile: file }, fetchUrl, publicKey).then(
      () => "ok",
      () => (existsSync(file) ? "rejected-kept" : "rejected-deleted"),
    );
  }

  it("accepts the real installer with its signature", async () => {
    const file = download(NAME, "real installer");
    const sig = await signatureFor(file);
    expect(await attempt(file, "1.2.3", answers({ [`v1.2.3/${NAME}.sig`]: sig }))).toBe("ok");
  });

  it("rejects other content that carries a real signature", async () => {
    const real = download(NAME, "real installer");
    const sig = await signatureFor(real);
    const evil = download(NAME, "evil installer");
    expect(await attempt(evil, "1.2.3", answers({ [`v1.2.3/${NAME}.sig`]: sig }))).toBe(
      "rejected-deleted",
    );
  });

  it("deletes the download when the signature answers 404", async () => {
    const file = download(NAME, "evil installer");
    expect(await attempt(file, "1.2.3", answers({}))).toBe("rejected-deleted");
  });

  it.each([
    ["the server is offline", new Error("offline")],
    ["the server answers 503", 503],
  ])("keeps the download, without installing it, when %s", async (_case, answer) => {
    const file = download(NAME, "evil installer");
    const fetchUrl = answers({ [`v1.2.3/${NAME}.sig`]: answer });
    expect(await attempt(file, "1.2.3", fetchUrl)).toBe("rejected-kept");
  });

  it("rejects an older signed build relabelled as a newer version", async () => {
    const real = download(NAME, "real installer");
    const sig = await signatureFor(real);
    const file = download("PaiBot-Setup-1.2.4.exe", "real installer");
    expect(
      await attempt(file, "1.2.4", answers({ "v1.2.4/PaiBot-Setup-1.2.4.exe.sig": sig })),
    ).toBe("rejected-deleted");
  });

  it.each([
    ["an upper-case extension", "PaiBot-Setup-1.2.3.EXE"],
    ["another installer type", "PaiBot-Setup-1.2.3.msi"],
  ])("rejects %s", async (_case, name) => {
    const file = download(name, "real installer");
    expect(await attempt(file, "1.2.3", answers({}))).toBe("rejected-deleted");
  });

  it("rejects an AppImage signature offered for the installer", async () => {
    const file = download(NAME, "real installer");
    const other = download("PaiBot-1.2.3.AppImage", "real installer");
    const sig = await signatureFor(other);
    expect(await attempt(file, "1.2.3", answers({ [`v1.2.3/${NAME}.sig`]: sig }))).toBe(
      "rejected-deleted",
    );
  });

  it("rejects a version that is a path", async () => {
    const file = download(NAME, "evil installer");
    const fetchUrl = answers({});
    expect(await attempt(file, "1.2.3/../../evil", fetchUrl)).toBe("rejected-deleted");
    expect(fetchUrl).not.toHaveBeenCalled();
  });
});

describe("verifiesDownloadedUpdates", () => {
  it("covers Linux and Windows, not macOS", () => {
    expect(verifiesDownloadedUpdates("linux")).toBe(true);
    expect(verifiesDownloadedUpdates("win32")).toBe(true);
    expect(verifiesDownloadedUpdates("darwin")).toBe(false);
  });

  it("is what main.ts hands to the updater", () => {
    const main = readFileSync(path.resolve(import.meta.dirname, "../main.ts"), "utf8");
    expect(main).toContain("verifiesDownloadedUpdates(process.platform)");
    expect(main).toContain("verifyDownloadedUpdate(update");
  });
});
