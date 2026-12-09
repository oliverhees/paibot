import { builtInApiBase } from "./endpoint";

// PaiBot: false until a server is saved or found saved, while the build has no built-in server.
let serverChosen = false;

export function setServerChosen(chosen: boolean): void {
  serverChosen = chosen;
}

/** True on the first start of a build without a built-in server: the person must enter one first. */
export function serverSetupNeeded(): boolean {
  return builtInApiBase() === null && !serverChosen;
}
