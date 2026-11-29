/**
 * PaiBot – was nach dem Ende eines Laufs im Faden geschieht: die Lage lesen und den Staffelstab
 * weitergeben. Der Worker ruft `fadenWeiter` im Handler auf, nachdem der Lauf geschlossen ist,
 * und `fadenNachholen` in seinem Aufräum-Takt, falls er dazwischen abgestürzt ist.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

export type { BeendeterLauf, FadenGrenzen, FadenLage } from "./lage";
export { ladeFadenLage } from "./lage";
export type { FadenNachgeholt, FadenNachholenOptions } from "./nachholen";
export { fadenNachholen } from "./nachholen";
export type { FadenEinreihen, FadenWeiterDeps, FadenWeiterErgebnis } from "./weiter";
export { fadenWeiter } from "./weiter";
