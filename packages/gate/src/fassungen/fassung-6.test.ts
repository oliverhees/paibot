/**
 * PaiBot – Tests der Tor-Fassung 6: setzt genau den Vertrag um und ist eine Obermenge von
 * Fassung 5. Fassung 6 bringt keine neue Aktion, keinen neuen Fakt und keine neue Grenze mit, nur
 * den Deckel D-03 an `auftrag.melden` (Befund von Wache, Sicherheitsprüfung von „Übergaben und
 * Abnahme“, PR #128). Jeder feste Fall des Korpus der Fassung 5 ergibt deshalb unter Fassung 6
 * dieselbe Entscheidung wie unter Fassung 5, bis auf den neuen Deckel selbst: An jeder Meldung
 * (`auftrag.melden`) kommt im Beleg der Deckel D-03 dazu (`entfaellt`, solange keine fremden
 * Inhalte dabei sind oder die Meldung keine `fertig` ist); genau ein fester Fall kippt von erlaubt
 * zu abgelehnt – exakt der Befund von Wache.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { ACTIVE_STANDARD_RULES, GATE_FORMAT, type RuleDefinition } from "@paibot/shared/tor";
import { CAPS_6, DECKEL_CODE_6, FORMAT_6 } from "@paibot/shared/tor-fassung-6";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { GATE_FORMAT_5 } from "./fassung-5";
import korpus5 from "./fassung-5.korpus.json";
import { GATE_FORMAT_6 } from "./fassung-6";
import { GATE_FORMATS, KNOWN_GATE_FORMAT } from "./index";

interface Fall {
  name: string;
  action: { type?: string } | null;
  facts: Record<string, unknown> | null;
  rules: RuleDefinition[] | string;
  stand?: number;
}

type Korpus = {
  ruleSets?: Record<string, RuleDefinition[]>;
  cases: Fall[];
};

const K5 = korpus5 as unknown as Korpus;

function regeln(fall: Fall): RuleDefinition[] {
  if (typeof fall.rules !== "string") return fall.rules;
  const satz = K5.ruleSets?.[fall.rules];
  if (satz === undefined) throw new Error(`Regel-Satz ${fall.rules} fehlt.`);
  return satz;
}

function entscheide(
  format: typeof GATE_FORMAT_5 | typeof GATE_FORMAT_6,
  fall: Fall,
  facts: unknown,
): Record<string, unknown> {
  const liste = regeln(fall);
  const action = fall.action as never;
  const decision =
    fall.stand === undefined
      ? format.evaluate(action, facts as never, liste)
      : format.evaluate(action, facts as never, { stand: fall.stand, rules: liste as never });
  const { reason: _reason, ...rest } = decision as unknown as Record<string, unknown>;
  return rest;
}

/**
 * Einziger fester Fall, den D-03 anders entscheidet: Eine Meldung `fertig` nach fremden Inhalten
 * war unter Fassung 5 erlaubt (D-02 trifft nur `auftrag.uebergeben`), genau der Befund von Wache.
 */
const D03_FALL = "D-02 gilt nicht für auftrag.melden: Meldung nach fremden Inhalten bleibt erlaubt";

/** Deckel-Eintrag, den D-03 an jeder Meldung ergänzt, wenn er nicht greift. */
const D03_ENTFAELLT = { name: "fremd_dann_nicht_abschliessen", result: "entfaellt" };

function json(schema: unknown): unknown {
  return z.toJSONSchema(schema as z.ZodType, { unrepresentable: "any" });
}

describe("Obermenge: Korpus der Fassung 5 unter Fassung 6", () => {
  for (const fall of K5.cases) {
    it(fall.name, () => {
      const f5 = entscheide(GATE_FORMAT_5, fall, fall.facts);
      const f6 = entscheide(GATE_FORMAT_6, fall, fall.facts);
      const istMeldung = fall.action?.type === "auftrag.melden";
      if (fall.name === D03_FALL) {
        expect(f5.outcome, "Gegenprobe: unter Fassung 5 noch erlaubt").toBe("allow");
        expect(f6).toStrictEqual({
          ...f5,
          outcome: "deny",
          stage: "ask",
          caps: [{ name: "fremd_dann_nicht_abschliessen", result: "gedeckelt" }],
        });
        return;
      }
      expect(f6).toStrictEqual(istMeldung ? { ...f5, caps: [D03_ENTFAELLT] } : f5);
    });
  }
});

describe("Gegenprobe je Abschluss-Aktion: D-03 sperrt nur auftrag.melden mit fertig nach fremden Inhalten", () => {
  it("auftrag.melden: ohne fremde Inhalte erlaubt", () => {
    const fall = K5.cases.find(
      (entry) => entry.name === "aktion auftrag.melden: Leitung meldet fertig (R-018)",
    ) as Fall;
    expect(fall.facts?.untrustedInput).toBe(false);
    const f6 = entscheide(GATE_FORMAT_6, fall, fall.facts);
    expect(f6.outcome).toBe("allow");
    expect(f6.caps).toEqual([D03_ENTFAELLT]);
  });

  it("auftrag.melden: mit fremden Inhalten abgelehnt (D-03)", () => {
    const fall = K5.cases.find((entry) => entry.name === D03_FALL) as Fall;
    expect(fall.facts?.untrustedInput).toBe(true);
    const f6 = entscheide(GATE_FORMAT_6, fall, fall.facts);
    expect(f6.outcome).toBe("deny");
    expect(f6.caps).toEqual([{ name: "fremd_dann_nicht_abschliessen", result: "gedeckelt" }]);
  });

  it("auftrag.uebergeben: ohne fremde Inhalte erlaubt (D-02 bleibt wie in Fassung 5)", () => {
    const fall = K5.cases.find(
      (entry) =>
        entry.name === "aktion auftrag.uebergeben: Leitung gibt einem Mitglied Arbeit (R-015)",
    ) as Fall;
    expect(fall.facts?.untrustedInput).toBe(false);
    const f6 = entscheide(GATE_FORMAT_6, fall, fall.facts);
    expect(f6.outcome).toBe("allow");
  });

  it("auftrag.uebergeben: mit fremden Inhalten abgelehnt (D-02 bleibt wie in Fassung 5)", () => {
    const fall = K5.cases.find(
      (entry) => entry.name === "D-02: Leitung gibt weiter nach fremden Inhalten: abgelehnt",
    ) as Fall;
    expect(fall.facts?.untrustedInput).toBe(true);
    const f6 = entscheide(GATE_FORMAT_6, fall, fall.facts);
    expect(f6.outcome).toBe("deny");
    expect(f6.caps).toEqual([{ name: "fremd_dann_verboten", result: "gedeckelt" }]);
  });
});

describe("Fassung 6 setzt genau den Vertrag um", () => {
  it("keine neue Aktion, kein neuer Fakt, keine neue Grenze: alles wie Fassung 5 außer den Deckeln", () => {
    expect([...GATE_FORMAT_6.actions]).toEqual([...GATE_FORMAT_5.actions]);
    for (const type of GATE_FORMAT_5.actions) {
      expect(json(GATE_FORMAT_6.facts[type]), type).toEqual(json(GATE_FORMAT_5.facts[type]));
      expect(json(GATE_FORMAT_6.target[type]), type).toEqual(json(GATE_FORMAT_5.target[type]));
      expect(GATE_FORMAT_6.actor[type], type).toBe(GATE_FORMAT_5.actor[type]);
    }
    expect([...GATE_FORMAT_6.limitOrder]).toEqual([...GATE_FORMAT_5.limitOrder]);
    expect(GATE_FORMAT_6.preconditions).toEqual(GATE_FORMAT_5.preconditions);
    expect([...GATE_FORMAT_6.errorCodes]).toEqual([...GATE_FORMAT_5.errorCodes]);
  });

  it("Deckel: die der Fassung 5 und D-03 dahinter, aus dem Vertrag", () => {
    expect(GATE_FORMAT_6.caps).toEqual([
      ...GATE_FORMAT_5.caps,
      ...JSON.parse(JSON.stringify(CAPS_6)),
    ]);
    expect(GATE_FORMAT_6.capOrder).toEqual([
      ...(GATE_FORMAT_5.capOrder ?? []),
      "fremd_dann_nicht_abschliessen",
    ]);
    expect(CAPS_6[0]).toEqual({
      id: "D-03",
      name: "fremd_dann_nicht_abschliessen",
      actions: ["auftrag.melden"],
      // biome-ignore lint/suspicious/noThenProperty: Feld des Vertrags (ein Text, keine Funktion)
      then: "deny",
      when: [
        { fact: "untrustedInput", op: "eq", value: true },
        { fact: "meldung", op: "eq", value: "fertig" },
      ],
      anyOf: [],
    });
    expect(FORMAT_6).toBe(6);
    expect(DECKEL_CODE_6).toBe("nach_fremden_inhalten");
  });

  it("Rückfrage (meldung = frage) bleibt von D-03 unberührt, auch nach fremden Inhalten", () => {
    const fall = K5.cases.find(
      (entry) => entry.name === "auftrag.melden: Leitung fragt dich (R-018)",
    ) as Fall;
    const fremd = { ...(fall.facts as Record<string, unknown>), untrustedInput: true };
    const f6 = entscheide(GATE_FORMAT_6, fall, fremd);
    expect(f6.caps).toEqual([D03_ENTFAELLT]);
  });
});

describe("Fassung 6 ist in Kraft", () => {
  it("das Tor entscheidet mit Fassung 6, der höchsten bekannten; sie steht in der Liste", () => {
    expect(GATE_FORMAT).toBe(6);
    expect(KNOWN_GATE_FORMAT).toBe(6);
    expect(Object.keys(GATE_FORMATS)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(GATE_FORMATS[6]).toBe(GATE_FORMAT_6);
  });

  it("Fassung 6 brachte keine neue Standard-Regel: dieselben Standard-Regeln wie Fassung 5", () => {
    const korpus = (korpus5 as { ruleSets: Record<string, RuleDefinition[]> }).ruleSets.standard;
    const erwartet = (korpus ?? [])
      .filter((rule) => rule.id !== "R-007" && rule.id !== "R-008")
      .map((rule) => rule.id);
    const ids = ACTIVE_STANDARD_RULES.map((rule) => rule.id);
    for (const id of erwartet) expect(ids, id).toContain(id);
  });
});
