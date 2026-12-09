import { describe, expect, it } from "vitest";
import { launchedPageAppId, launcherExecutable, pageAppArgument } from "./page-app-launch.js";

describe("launchedPageAppId", () => {
  it("reads the app a launcher started on Windows and Linux", () => {
    const argv = ["C:\\PaiBot\\PaiBot.exe", pageAppArgument("app_1-B")];
    expect(launchedPageAppId(argv, "win32")).toBe("app_1-B");
    expect(launchedPageAppId(argv, "linux")).toBe("app_1-B");
  });

  it("starts PaiBot itself on macOS and for an id that is not plain", () => {
    expect(launchedPageAppId(["PaiBot", "--page-app=app1"], "darwin")).toBeNull();
    expect(launchedPageAppId(["paibot", "--page-app=../app1"], "linux")).toBeNull();
    expect(launchedPageAppId(["paibot", "--page-app="], "linux")).toBeNull();
    expect(launchedPageAppId(["paibot"], "win32")).toBeNull();
  });
});

describe("launcherExecutable", () => {
  it("runs the AppImage when there is one, otherwise PaiBot's own executable", () => {
    expect(launcherExecutable({ APPIMAGE: "/home/a/PaiBot.AppImage" }, "/tmp/.mount/paibot")).toBe(
      "/home/a/PaiBot.AppImage",
    );
    expect(launcherExecutable({}, "/opt/paibot/paibot")).toBe("/opt/paibot/paibot");
  });
});
