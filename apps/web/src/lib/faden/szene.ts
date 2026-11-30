/**
 * PaiBot – bildet die Ansicht eines Fadens vom Server auf die Szene der Bausteine unter
 * `@paibot/ui` ab. Rein und ohne Laufzeit-Abhängigkeit vom Server, damit Browser und Tests sie
 * teilen. Wer dran ist und wie ein Bot steht, kommt nur aus Aufträgen, laufendem Lauf und Not-Aus –
 * nie aus dem Text einer Antwort. Die Ergebnis-Karte gibt es nur bei Stand `fertig`, die
 * Grenzen-Karte nur auf Befund des Servers. Jeder Text eines Bots wird entschärft.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { t } from "@paibot/shared/texte";
import {
  type AvatarLebendigZustand,
  type Beitrag,
  type EingabeBot,
  type FadenBot,
  type FadenKopfDaten,
  type FadenStand,
  type FadenSzene,
  type GespraechsEintrag,
  reinerText,
  type StabPlatz,
  sauberName,
  type Ziel,
} from "@paibot/ui";
import { uhrzeit } from "../chat/anzeige";
import type { AuftragStandWert, FadenAnsichtDaten } from "./ansicht";
import { erkannteZeile } from "./zeilen-anzeige";

/** Kennung des Platzes „du“ auf dem Staffelstab und als Absender deiner Nachrichten. */
export const DU = "du";

const OFFEN: readonly AuftragStandWert[] = ["gefragt", "arbeitet"];

const ZEILEN_TEXTE = {
  naechsteStufe: t("faden.zeile.naechste_stufe"),
  ohneZiel: t("faden.zeile.ohne_ziel"),
  offen: t("faden.zeile.tor_offen"),
};

/** Abstand zum nächsten Lesen, solange jemand arbeitet (Stab wandert live). */
export const ABRUF_AKTIV_MS = 1500;
/** Abstand, solange niemand arbeitet: nur, um Not-Aus und Änderungen von anderswo zu sehen. */
export const ABRUF_RUHIG_MS = 8000;

/** Wie bald die Ansicht neu gelesen wird: kurz, solange ein Lauf oder ein offener Auftrag läuft. */
export function abrufAbstand(d: FadenAnsichtDaten): number {
  if (d.notAus) return ABRUF_RUHIG_MS;
  const arbeitet = d.laeuft !== undefined || d.auftraege.some((a) => OFFEN.includes(a.status));
  return arbeitet ? ABRUF_AKTIV_MS : ABRUF_RUHIG_MS;
}

/** Stand des Kopfs: Not-Aus und Grenze gehen vor dem gespeicherten Stand des Fadens. */
export function kopfStand(d: FadenAnsichtDaten): FadenStand {
  if (d.notAus) return "angehalten";
  if (d.budget?.erreicht === true) return "grenze";
  switch (d.stand) {
    case "laufend":
      return "laeuft";
    case "wartet_auf_dich":
      return "wartet_auf_dich";
    case "wartet_auf_abnahme":
      return "wartet_auf_abnahme";
    case "fertig":
      return "fertig";
    default:
      return "angehalten";
  }
}

/** Kennungen der Bots, die gerade dran sind: offene Aufträge und der laufende Lauf. */
export function dranBots(d: FadenAnsichtDaten): string[] {
  if (d.notAus) return [];
  const dran = new Set<string>();
  for (const a of d.auftraege) if (OFFEN.includes(a.status)) dran.add(a.botId);
  if (d.laeuft !== undefined) {
    // Läuft ein Mitglied, ist die Leitung, die nur auf es wartet, nicht mehr selbst dran.
    dran.clear();
    dran.add(d.laeuft.botId);
  }
  return d.bots.map((b) => b.id).filter((id) => dran.has(id));
}

function botZustand(
  d: FadenAnsichtDaten,
  id: string,
  pausiert: boolean,
  dran: ReadonlySet<string>,
): AvatarLebendigZustand {
  if (d.notAus || pausiert) return "angehalten";
  if (d.laeuft?.botId === id) return "schreibt";
  if (dran.has(id)) return "denkt";
  if (d.auftraege.some((a) => a.botId === id && a.status === "wartet_auf_dich")) return "wartet";
  return "ruhig";
}

function zielStand(d: FadenAnsichtDaten, i: number): Ziel["stand"] {
  if (d.stand === "fertig") return "erledigt";
  if (d.stand === "wartet_auf_abnahme" || d.stand === "wartet_auf_dich") return "wartet";
  return d.stand === "laufend" && i === 0 ? "laeuft" : "offen";
}

/** Die ganze Szene für `FadenAnsicht`. `zeitzone` für Uhrzeiten im Verlauf. */
export function fadenSzene(d: FadenAnsichtDaten, zeitzone: string): FadenSzene {
  const dran = dranBots(d);
  const dranSet = new Set(dran);
  const leitungId = d.team.leitungId ?? d.bots[0]?.id ?? "";
  const bots: Record<string, FadenBot> = {};
  for (const b of d.bots) {
    const istDran = dranSet.has(b.id);
    bots[b.id] = {
      id: b.id,
      name: sauberName(b.name),
      rolle: reinerText(b.rolle, 60),
      farbe: b.farbe,
      ...(b.form === undefined ? {} : { form: b.form }),
      zustand: botZustand(d, b.id, b.pausiert, dranSet),
      stand: istDran
        ? t("teamchat.ansicht.dran_wort")
        : b.id === leitungId
          ? t("teamchat.ansicht.leitung_wort")
          : t("teamchat.ansicht.ruhig_wort"),
      ...(istDran ? { standArt: "aktiv" as const } : {}),
      ...(b.id === leitungId ? { leitung: true } : {}),
    };
  }

  const reihenfolge = [
    ...d.bots.filter((b) => b.id === leitungId),
    ...d.bots.filter((b) => b.id !== leitungId),
  ];
  const duDran = !d.notAus && dran.length === 0;
  const stab: StabPlatz[] = [
    ...reihenfolge.map((b) => {
      const bot = bots[b.id] as FadenBot;
      return {
        id: b.id,
        name: bot.name,
        wort: bot.stand,
        ...(bot.standArt === undefined ? {} : { wortArt: bot.standArt }),
        ...(dranSet.has(b.id) ? { dran: true } : {}),
        ...(b.id === leitungId ? { fuehrt: true } : {}),
        farbe: bot.farbe,
        ...(bot.form === undefined ? {} : { form: bot.form }),
        zustand: bot.zustand,
      };
    }),
    {
      id: DU,
      name: t("teamchat.ansicht.du"),
      wort: duDran ? t("teamchat.ansicht.du_dran") : t("teamchat.ansicht.ruhig_wort"),
      ...(duDran ? { dran: true, wortArt: "warn" as const } : {}),
    },
  ];

  const stand = kopfStand(d);
  const ziele: Ziel[] = d.fertigWenn.map((text, i) => ({
    id: `${d.id}-z${i}`,
    text: reinerText(text, 200),
    stand: zielStand(d, i),
  }));
  const etappen = [{ id: `${d.id}-e`, ziele }];
  const prozent =
    d.budget === undefined || d.budget.grenze <= 0
      ? 0
      : Math.min(100, Math.round((d.budget.verbraucht / d.budget.grenze) * 100));
  const beitraege = d.nachrichten.filter((n) => n.rolle !== "system");
  const uebergaben = Object.values(d.zeilen)
    .flat()
    .filter((z) => z.art === "uebergabe" && z.stand === "erlaubt").length;
  const leitungName = bots[leitungId]?.name ?? "";
  const dranNamen = dran.map((id) => bots[id]?.name ?? "").filter((n) => n !== "");

  const kopf: FadenKopfDaten = {
    id: d.id,
    titel: reinerText(d.titel, 120),
    abnahme:
      d.abnahme === "leitung"
        ? leitungName
        : d.abnahme === "besitzer"
          ? t("teamchat.ansicht.du")
          : "–",
    stand,
    standText: t("teamchat.ansicht.standtext", {
      stand: t(
        `teamchat.stand.${stand === "laeuft" ? "laeuft" : stand === "grenze" ? "angehalten" : stand}`,
      ),
      anzahl: beitraege.length,
    }),
    etappen,
    stab,
    budget: { prozent },
    tiefe: { an: d.auftraege.length, max: Math.max(d.auftraege.length, 1) },
    beteiligte: d.bots.length + 1,
    dranText:
      dranNamen.length === 0
        ? t("teamchat.ansicht.niemand")
        : t("teamchat.ansicht.dran_text", { fuehrt: leitungName, dran: dranNamen.join(", ") }),
    // Die Ergebnis-Karte steht nur, wenn der Server den Faden als fertig meldet.
    ...(d.stand === "fertig"
      ? {
          ergebnis: {
            titel: t("teamchat.ansicht.ergebnis"),
            untertitel: t("teamchat.ansicht.ergebnis_unter", { punkte: ziele.length }),
            lieferungen: [],
            uebergaben: t("teamchat.ansicht.uebergaben", { anzahl: uebergaben }),
          },
        }
      : {}),
  };

  const gespraech: GespraechsEintrag[] = beitraege.map((n): Beitrag => {
    const zeilen = (d.zeilen[n.id] ?? []).map((z) => erkannteZeile(z, zeitzone, ZEILEN_TEXTE));
    const von = n.rolle === "user" ? DU : (n.botId ?? leitungId);
    return {
      art: "beitrag",
      id: n.id,
      von,
      zeit: uhrzeit(n.zeit, zeitzone),
      text: reinerText(n.text),
      filter: zeilen.some((z) => z.art === "frage") ? "frage" : "detail",
      ...(n.untrusted ? { untrusted: true } : {}),
      ...(zeilen.length > 0 ? { zeilen } : {}),
      ...(n.status === "streaming" ? { streamt: true } : {}),
      ...(zeilen.some((z) => z.art === "frage") ? { fragt: true } : {}),
    };
  });
  if (d.budget?.erreicht === true && !d.notAus) {
    gespraech.push({
      art: "grenze",
      id: `${d.id}-grenze`,
      zeit: "",
      titel: t("teamchat.ansicht.grenze_titel"),
      text: t("teamchat.ansicht.grenze_text", {
        verbraucht: d.budget.verbraucht.toLocaleString("de-DE"),
        grenze: d.budget.grenze.toLocaleString("de-DE"),
      }),
      zuschlaege: { benutzt: d.budget.zuschlaege, max: d.budget.maxZuschlaege },
      wahl: [
        {
          id: "zuschlag",
          art: "zuschlag",
          titel: t("teamchat.ansicht.grenze_zuschlag"),
          text: t("teamchat.ansicht.grenze_zuschlag_text"),
          empfohlen: true,
        },
        {
          id: "selbst",
          art: "selbst",
          titel: t("teamchat.ansicht.grenze_selbst"),
          text: t("teamchat.ansicht.grenze_selbst_text"),
        },
        {
          id: "abschliessen",
          art: "abschliessen",
          titel: t("teamchat.ansicht.grenze_schliessen"),
          text: t("teamchat.ansicht.grenze_schliessen_text"),
        },
      ],
    });
  }
  if (d.notAus) {
    gespraech.push({
      art: "band",
      id: `${d.id}-halt`,
      titel: t("teamchat.ansicht.halt_titel"),
      text: t("teamchat.ansicht.halt_text"),
      ton: "halt",
    });
  }

  const eingabeBots: EingabeBot[] = reihenfolge.map((b) => ({
    id: b.id,
    name: sauberName(b.name),
    aufgabe: reinerText(b.rolle, 60),
    farbe: b.farbe,
    ...(b.form === undefined ? {} : { form: b.form }),
    ...(b.pausiert ? { pausiert: true } : {}),
  }));

  return {
    id: d.id,
    teamName: sauberName(d.team.name),
    leitung: leitungId,
    bots,
    // Die App hat ihre eigene Seitenleiste; die Ansicht wird eingebettet ohne diese gezeigt.
    seitenleiste: { notAus: d.notAus, fragenAnzahl: 0, paiFaeden: [], teams: [] },
    kopf,
    leiste: {
      etappen,
      lieferungen: [],
      fragen: [],
      belege: [],
      beteiligte: reihenfolge.map((b) => b.id),
      fuehrt: leitungId,
      dran,
      naechste: [],
    },
    gespraech,
    eingabeBots,
    mitglieder: d.bots.length,
    beteiligt: d.bots.length + 1,
    ...(d.notAus ? { halt: true } : {}),
  };
}
