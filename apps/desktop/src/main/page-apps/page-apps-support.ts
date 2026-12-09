import { app } from "electron";

/** The preload offers `pageApps` only to app windows started with this argument. */
export const PAGE_APPS_ARGUMENT = "--paibot-page-apps";

/** Installed page apps start from PaiBot's own installed files, so only a packaged PaiBot makes them. */
export function pageAppsSupported() {
  return app.isPackaged;
}
