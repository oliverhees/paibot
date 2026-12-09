/** Shared by connection settings and reporting before the full API module can load. */
export const API_BASE_STORAGE_KEY = "paibot.api_base";
export const LOCAL_API = "http://127.0.0.1:3100";

/** PaiBot: development builds (and tools without the flag) keep the local server as the default. */
export function isDevelopmentBuild(): boolean {
  return typeof __DEV__ === "undefined" || __DEV__;
}

const BUILT_IN_API = process.env.EXPO_PUBLIC_API_URL?.trim();

/**
 * PaiBot: the server address built into the app. A release build without `EXPO_PUBLIC_API_URL`
 * has none (null): the first start asks for the server instead of guessing 127.0.0.1.
 */
export const DEFAULT_API: string | null = BUILT_IN_API
  ? BUILT_IN_API
  : isDevelopmentBuild()
    ? LOCAL_API
    : null;
