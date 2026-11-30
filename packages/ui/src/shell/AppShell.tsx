/**
 * PaiBot – Grundgerüst der App: Navigation, Inhalt und Arbeitsfläche.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-20
 */

"use client";

import type { BotColor } from "@paibot/shared/objekte";
import { t } from "@paibot/shared/texte";
import {
  type ComponentType,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { AvatarLebendig } from "../avatar-lebendig/AvatarLebendig";
import type { AvatarLebendigZustand } from "../avatar-lebendig/daten";
import { Icon, type IconName } from "../basis/Icon";
import { IconButton } from "../basis/IconButton";
import { klassen } from "../basis/klassen";
import { Logo } from "../basis/Logo";
import { ScrollBereich } from "../basis/ScrollBereich";
import { useFokusFalle } from "../basis/useFokusFalle";
import { Wortmarke } from "../basis/Wortmarke";
import { Reiter } from "../ueberlagerung/Reiter";
import { Footer } from "../zustaende/Footer";
import styles from "./AppShell.module.css";
import {
  flaecheModal,
  flaecheUeberlagert,
  navAlsMenue,
  type ShellModus,
  shellModus,
} from "./modus";
import { leseEingeklappt, merkeEingeklappt } from "./werkzeuge";

export interface NavUnterhaltung {
  id: string;
  titel: string;
  href: string;
  aktiv?: boolean;
}

export interface NavBot {
  /** Kennung des Bots: Schlüssel in der Liste. */
  id: string;
  name: string;
  /** Rolle in einem Satz; wird nie abgeschnitten, sondern umbrochen. */
  rolle: string;
  farbe: BotColor;
  zustand?: AvatarLebendigZustand;
  /** Wort zum Zustand, z. B. „arbeitet“ (nur nötig, wenn der Zustand nicht „bereit“ ist). */
  zustandText?: string;
  href?: string;
  /** Zeile des Bots hervorheben (z. B. auf seinem Steckbrief); sonst aktiv, wenn eine seiner Unterhaltungen offen ist. */
  aktiv?: boolean;
  /** Pausiert: der Bot antwortet nicht, bis der Besitzer fortsetzt. Die Zeile sagt es. */
  pausiert?: boolean;
  /** Dieser Bot leitet das Team, in dem seine Zeile steht. */
  leitung?: boolean;
  unterhaltungen: readonly NavUnterhaltung[];
  /** „Neue Unterhaltung“ mit genau diesem Bot. */
  neu?: { href: string };
}

/**
 * Ein Faden (Team-Chat) in der Seitenleiste. `art` sortiert und färbt die Zeile; das Wort rechts
 * (`standText`) kommt aus dem Stand des Servers, nie aus dem Text eines Bots.
 */
export interface NavFaden {
  id: string;
  titel: string;
  href: string;
  art: "laufend" | "wartet" | "fertig" | "angehalten";
  standText: string;
  aktiv?: boolean;
}

/**
 * Ein Team in der Seitenleiste: kompakt (Name, Zahl der Bots), aufklappbar. Aufgeklappt stehen
 * dort „Neuer Team-Chat“ und die Fäden des Teams – nicht die Bots; die stehen auf der Team-Seite.
 */
export interface NavTeam {
  id: string;
  name: string;
  /** Seite des Teams (Fäden, Bots, Einstellungen). */
  href: string;
  /** Zeile des Teams hervorheben (auf seiner Seite). */
  aktiv?: boolean;
  /** Zahl der Bots im Team (nur die Zahl, keine Namen, keine Beschreibungen). */
  anzahlBots: number;
  /** „+ Neuer Team-Chat“. */
  neu: { href: string };
  /** Laufende, dann wartende, dann die letzten fertigen Fäden (so geordnet vom Aufrufer). */
  faeden: readonly NavFaden[];
}

export interface NavEintrag {
  id: string;
  text: string;
  href: string;
  icon: IconName;
  aktiv?: boolean;
}

export interface AppShellNavigation {
  /** Wo PaiBot läuft, z. B. „dein Server“. */
  ort: string;
  /** Herkunft der Modelle, z. B. „EU“. */
  modelle: string;
  /** Der Haupt-Assistent; er steht für sich, nicht in einem Team. */
  bot: NavBot;
  /** Teams mit ihren Bots, unter dem Haupt-Assistenten. Leer, solange es keine gibt. */
  teams?: readonly NavTeam[];
  /** Weitere Bots ohne Team, unter den Teams. */
  weitereBots?: readonly NavBot[];
  /** Arbeits-Seiten unten (einklappbar): Belege, Regeln, Datenschleuse, Modell und Anbieter. */
  werkzeuge: readonly NavEintrag[];
  /** Knopf „Neue Unterhaltung“ oben in der Leiste. */
  neu?: { href?: string; onClick?: () => void };
}

/** Texte der AppShell, die (noch) keinen eigenen Text-Schlüssel haben. */
export interface AppShellTexte {
  /** „Läuft auf:“ */
  laeuftAuf: string;
  /** „Modelle:“ */
  modelle: string;
  /** Überschrift über dem Bot, z. B. „Dein Bot“. */
  deinBot: string;
  /** Name der Navigation, z. B. „Navigation“. */
  navigation: string;
  menueOeffnen: string;
  menueSchliessen: string;
  /** Name der rechten Fläche, z. B. „Arbeitsfläche“. */
  flaeche: string;
  flaecheZeigen: string;
  flaecheSchliessen: string;
}

export interface AppShellFlaeche {
  /** Inhalt des Reiters „Belege“. */
  inhalt: ReactNode;
  /** Zahl neben dem Reiter. */
  zahl?: number;
}

export interface AppShellProps {
  navigation: AppShellNavigation;
  texte: AppShellTexte;
  /** Kopfzeile der mittleren Spalte (Titel, Modell, Aktionen). */
  kopf?: ReactNode;
  /** Inhalt der mittleren Spalte; scrollt selbst (z. B. mit `ScrollBereich`). */
  children: ReactNode;
  /** Arbeitsfläche rechts mit dem Reiter „Belege“. */
  flaeche?: AppShellFlaeche;
  /** Arbeitsfläche offen (gesteuert). */
  flaecheOffen?: boolean;
  onFlaecheOffen?: (offen: boolean) => void;
  /** Füllt den umgebenden Rahmen statt des ganzen Fensters (z. B. in einer Vorschau). */
  eingebettet?: boolean;
  /** Zusätzlicher Inhalt unten in der Navigation, über der Fußzeile (z. B. „Abmelden“). */
  unten?: ReactNode;
  /** Zusätzlicher Inhalt oben in der Navigation, unter „Läuft auf“ (z. B. der Not-Aus). */
  obenZusatz?: ReactNode;
  /** Leiste über der Kopfzeile der mittleren Spalte, auf jeder Seite (z. B. „angehalten“). */
  hinweis?: ReactNode;
  /**
   * Suche in der Navigation: `feld` steht über der Liste. Gibt es `ergebnisse`, stehen sie an
   * Stelle des Bots und seiner Unterhaltungen; die Funktion bekommt das Schließen des Menüs (Handy).
   */
  suche?: { feld: ReactNode; ergebnisse?: (navSchliessen: () => void) => ReactNode };
  /** Link-Komponente, z. B. die des Frameworks; Standard `a`. */
  link?: ComponentType<{
    href: string;
    className?: string;
    children: ReactNode;
    onClick?: () => void;
    "aria-current"?: "page";
  }>;
}

function StandardLink(props: {
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
  "aria-current"?: "page";
}) {
  return <a {...props} />;
}

/** Link-Komponente, wie die AppShell sie durchgibt. */
type LinkTyp = NonNullable<AppShellProps["link"]>;

/**
 * Ein Bot in der Seitenleiste: Avatar, Name (Link auf seinen Steckbrief), Rolle, Stand und seine
 * Unterhaltungen. Der Haupt-Assistent und jedes Team-Mitglied nutzen dieselbe Zeile.
 */
function BotEintrag({
  bot,
  link: Link,
  onGewaehlt,
}: {
  bot: NavBot;
  link: LinkTyp;
  onGewaehlt: () => void;
}) {
  return (
    <div className={styles.botBlock} data-bot={bot.id}>
      <div
        className={styles.botReihe}
        data-aktiv={bot.aktiv || bot.unterhaltungen.some((u) => u.aktiv) || undefined}
      >
        <AvatarLebendig
          farbe={bot.farbe}
          groesse={20}
          zustand={bot.pausiert ? "angehalten" : (bot.zustand ?? "ruhig")}
          still
        />
        <span className={styles.botText}>
          <span className={styles.botName}>
            {bot.href ? (
              <Link
                href={bot.href}
                onClick={onGewaehlt}
                className={styles.botLink}
                {...(bot.aktiv ? { "aria-current": "page" as const } : {})}
              >
                {bot.name}
              </Link>
            ) : (
              bot.name
            )}
            {bot.leitung && <span className={styles.leitung}>{t("teams.bot.leitung")}</span>}
            {bot.pausiert ? (
              <span className={styles.botZustand} data-zustand="angehalten">
                {t("teams.bot.pausiert")}
              </span>
            ) : (
              bot.zustand &&
              bot.zustand !== "ruhig" &&
              bot.zustandText && (
                <span className={styles.botZustand} data-zustand={bot.zustand}>
                  {bot.zustandText}
                </span>
              )
            )}
          </span>
          <span className={styles.rolle}>{bot.rolle}</span>
        </span>
      </div>
      {(bot.unterhaltungen.length > 0 || bot.neu !== undefined) && (
        <nav aria-label={t("navigation.unterhaltungen", { name: bot.name })}>
          <ul className={styles.unterhaltungen}>
            {bot.unterhaltungen.map((u) => (
              <li key={u.id}>
                <Link
                  href={u.href}
                  className={styles.zeile}
                  onClick={onGewaehlt}
                  {...(u.aktiv ? { "aria-current": "page" as const } : {})}
                >
                  <span className={styles.zeilenText}>{u.titel}</span>
                </Link>
              </li>
            ))}
            {bot.neu !== undefined && (
              <li>
                <Link href={bot.neu.href} className={styles.zeile} onClick={onGewaehlt}>
                  <Icon name="plus" groesse={14} />
                  <span className={styles.zeilenText}>
                    {t("navigation.neue_unterhaltung_mit", { name: bot.name })}
                  </span>
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </div>
  );
}

/**
 * Ein Team in der Seitenleiste: Kopf mit Pfeil zum Auf- und Zuklappen, der Name als Link auf die
 * Team-Seite, die Zahl der Bots. Aufgeklappt: „+ Neuer Team-Chat“ und die Fäden des Teams. Offen
 * ist das Team, wenn seine Seite oder einer seiner Fäden offen ist oder ein Faden läuft bzw. auf
 * dich wartet; sonst steht es zugeklappt da und zeigt nur, wie viele Fäden auf dich warten.
 */
function TeamGruppe({
  team,
  link: Link,
  onGewaehlt,
}: {
  team: NavTeam;
  link: LinkTyp;
  onGewaehlt: () => void;
}) {
  const [offen, setOffen] = useState(
    () => team.aktiv === true || team.faeden.some((f) => f.aktiv === true || f.art !== "fertig"),
  );
  const listeId = useId();
  const wartend = team.faeden.filter((f) => f.art === "wartet").length;
  return (
    <section className={styles.team} aria-label={team.name} data-team={team.id}>
      <div className={styles.teamKopf}>
        <button
          type="button"
          className={styles.teamAuf}
          aria-expanded={offen}
          aria-controls={listeId}
          aria-label={t("teams.leiste.team_zeigen", { name: team.name })}
          onClick={() => setOffen(!offen)}
        >
          <Icon name={offen ? "runter" : "rechts"} groesse={14} />
        </button>
        <Link
          href={team.href}
          className={styles.teamName}
          onClick={onGewaehlt}
          {...(team.aktiv ? { "aria-current": "page" as const } : {})}
        >
          {team.name}
        </Link>
        <span className={styles.teamZahl}>
          {team.anzahlBots === 1
            ? t("faden.seite.bot")
            : t("faden.seite.bots", { anzahl: team.anzahlBots })}
        </span>
        {!offen && wartend > 0 && (
          <span className={styles.teamWartet} data-wartet={wartend}>
            {t("teamchat.leiste.wartet_zahl", { anzahl: wartend })}
          </span>
        )}
      </div>
      <nav
        id={listeId}
        className={styles.teamFaeden}
        hidden={!offen}
        aria-label={t("teamchat.leiste.faeden", { name: team.name })}
      >
        <ul className={styles.unterhaltungen} data-team-faeden={team.id}>
          <li>
            <Link
              href={team.neu.href}
              className={styles.zeile}
              onClick={onGewaehlt}
              data-neuer-team-chat
            >
              <Icon name="plus" groesse={14} />
              <span className={styles.zeilenText}>{t("teamchat.leiste.neu")}</span>
            </Link>
          </li>
          {team.faeden.map((f) => (
            <li key={f.id}>
              <Link
                href={f.href}
                className={styles.zeile}
                onClick={onGewaehlt}
                data-faden-art={f.art}
                {...(f.aktiv ? { "aria-current": "page" as const } : {})}
              >
                <span className={styles.fadenZeichen} data-art={f.art} aria-hidden="true" />
                <span className={styles.zeilenText}>{f.titel}</span>
                <span className={styles.fadenStand} data-art={f.art}>
                  {f.standText}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}

function useModus(element: React.RefObject<HTMLElement | null>): ShellModus | null {
  const [modus, setModus] = useState<ShellModus | null>(null);
  useEffect(() => {
    const el = element.current;
    if (!el) return;
    const messen = () => setModus(shellModus(el.getBoundingClientRect().width));
    messen();
    if (typeof ResizeObserver !== "function") return;
    const beobachter = new ResizeObserver(messen);
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [element]);
  return modus;
}

/**
 * Grundgerüst der App: Navigation links, Inhalt in der Mitte, Arbeitsfläche rechts.
 * Mittlere Breite: Arbeitsfläche legt sich über den Inhalt. Handy: Navigation als Menü
 * von links, Arbeitsfläche als Blatt von unten.
 */
export function AppShell({
  navigation,
  texte,
  kopf,
  children,
  flaeche,
  flaecheOffen,
  onFlaecheOffen,
  eingebettet = false,
  unten,
  obenZusatz,
  hinweis,
  suche,
  link: Link = StandardLink,
}: AppShellProps) {
  const huelle = useRef<HTMLDivElement>(null);
  const leiste = useRef<HTMLElement>(null);
  const flaecheRef = useRef<HTMLElement>(null);
  const modus = useModus(huelle);
  const [navOffen, setNavOffen] = useState(false);
  const [eigeneFlaeche, setEigeneFlaeche] = useState(false);
  const [reiter, setReiter] = useState("belege");
  const flaecheIstOffen = Boolean(flaeche) && (flaecheOffen ?? eigeneFlaeche);
  const navId = useId();
  const flaecheId = useId();
  const werkzeugeId = useId();
  const [eingeklappt, setEingeklappt] = useState(false);

  // Gemerkten Zustand erst im Browser lesen (der Server kennt ihn nicht).
  useEffect(() => setEingeklappt(leseEingeklappt()), []);

  const setFlaeche = useCallback(
    (offen: boolean) => {
      if (flaecheOffen === undefined) setEigeneFlaeche(offen);
      onFlaecheOffen?.(offen);
    },
    [flaecheOffen, onFlaecheOffen],
  );

  const navModal = modus !== null && navAlsMenue(modus) && navOffen;
  const flaecheIstModal = modus !== null && flaecheModal(modus) && flaecheIstOffen;
  const flaecheUeber = modus !== null && flaecheUeberlagert(modus) && flaecheIstOffen;

  // Wird die Fläche breit genug, ist das Menü keins mehr.
  useEffect(() => {
    if (modus && !navAlsMenue(modus)) setNavOffen(false);
  }, [modus]);

  useFokusFalle(leiste, navModal, { onEscape: () => setNavOffen(false) });
  useFokusFalle(flaecheRef, flaecheUeber, {
    falle: flaecheIstModal,
    onEscape: () => setFlaeche(false),
  });

  const schliesseNav = () => setNavOffen(false);
  // Im Menü am Handy bleiben die Werkzeuge immer offen: Es ist bildschirmhoch und dort der
  // einzige Weg zu diesen Seiten.
  const imMenue = modus !== null && navAlsMenue(modus);
  const werkzeugeZu = eingeklappt && !imMenue;
  const umschalten = () => {
    const neu = !eingeklappt;
    setEingeklappt(neu);
    merkeEingeklappt(neu);
  };
  const { bot } = navigation;
  const teams = navigation.teams ?? [];
  const weitereBots = navigation.weitereBots ?? [];

  return (
    <div
      ref={huelle}
      className={klassen(styles.shell, eingebettet && styles.eingebettet)}
      data-nav-offen={navOffen || undefined}
      data-flaeche-offen={flaecheIstOffen || undefined}
    >
      <div className={styles.raster}>
        <aside
          ref={leiste}
          id={navId}
          className={styles.leiste}
          aria-label={texte.navigation}
          {...(navModal ? { role: "dialog", "aria-modal": true } : {})}
        >
          <div className={styles.oben}>
            <div className={styles.markenzeile}>
              <span className={styles.marke}>
                <Logo groesse={24} />
                <Wortmarke />
              </span>
              {navigation.neu &&
                (navigation.neu.href ? (
                  <Link href={navigation.neu.href} className={styles.neu} onClick={schliesseNav}>
                    <Icon name="plus" />
                    <span className={styles.nurLesbar}>{t("chat.neu")}</span>
                  </Link>
                ) : (
                  <IconButton
                    icon="plus"
                    label={t("chat.neu")}
                    onClick={() => {
                      navigation.neu?.onClick?.();
                      schliesseNav();
                    }}
                  />
                ))}
              <IconButton
                icon="x"
                label={texte.menueSchliessen}
                className={styles.nurMenue}
                onClick={schliesseNav}
              />
            </div>
            <div className={styles.ort}>
              <span className={styles.ortChip}>
                <Icon name="server" groesse={11} />
                {texte.laeuftAuf} <b>{navigation.ort}</b>
              </span>
              <span className={styles.ortChip}>
                {texte.modelle} <b>{navigation.modelle}</b>
              </span>
            </div>
            {obenZusatz}
          </div>

          {suche && <div className={styles.suche}>{suche.feld}</div>}
          <ScrollBereich className={styles.mitte}>
            {suche?.ergebnisse ? (
              <div className={styles.block}>{suche.ergebnisse(schliesseNav)}</div>
            ) : (
              <div className={styles.block}>
                <h2 className={styles.etikett}>{texte.deinBot}</h2>
                <BotEintrag bot={bot} link={Link} onGewaehlt={schliesseNav} />
                {teams.length > 0 && (
                  <section aria-label={t("faden.seite.teams")}>
                    <h2 className={styles.etikett}>{t("faden.seite.teams")}</h2>
                    {teams.map((tm) => (
                      <TeamGruppe key={tm.id} team={tm} link={Link} onGewaehlt={schliesseNav} />
                    ))}
                  </section>
                )}
                {weitereBots.length > 0 && (
                  <section aria-label={t("teams.leiste.ohne_team")}>
                    <h2 className={styles.etikett}>{t("teams.leiste.ohne_team")}</h2>
                    {weitereBots.map((b) => (
                      <BotEintrag key={b.id} bot={b} link={Link} onGewaehlt={schliesseNav} />
                    ))}
                  </section>
                )}
              </div>
            )}
          </ScrollBereich>

          <div className={styles.unten}>
            {!imMenue && (
              <button
                type="button"
                className={styles.einklappen}
                aria-expanded={!werkzeugeZu}
                aria-controls={werkzeugeId}
                onClick={umschalten}
              >
                <span className={styles.einklappenText}>{t("nav.werkzeuge")}</span>
                <span className={styles.einklappenHinweis}>
                  {werkzeugeZu ? t("nav.werkzeuge.ausklappen") : t("nav.werkzeuge.einklappen")}
                </span>
                <Icon name="runter" groesse={14} className={styles.einklappenPfeil} />
              </button>
            )}
            <ul id={werkzeugeId} className={styles.werkzeuge} hidden={werkzeugeZu}>
              {navigation.werkzeuge.map((w) => (
                <li key={w.id}>
                  <Link
                    href={w.href}
                    className={styles.zeile}
                    onClick={schliesseNav}
                    {...(w.aktiv ? { "aria-current": "page" as const } : {})}
                  >
                    <Icon name={w.icon} />
                    <span className={styles.zeilenText}>{w.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {unten}
            <Footer className={styles.fuss} zweizeilig />
          </div>
        </aside>

        <div className={styles.haupt}>
          {hinweis}
          <header className={styles.kopf}>
            <IconButton
              icon="menue"
              label={texte.menueOeffnen}
              className={styles.menueKnopf}
              aria-expanded={navOffen}
              aria-controls={navId}
              onClick={() => setNavOffen(true)}
            />
            <div className={styles.kopfInhalt}>{kopf}</div>
            {flaeche && (
              <IconButton
                icon="panel"
                label={texte.flaecheZeigen}
                aria-pressed={flaecheIstOffen}
                aria-controls={flaecheId}
                onClick={() => setFlaeche(!flaecheIstOffen)}
              />
            )}
          </header>
          <main className={styles.inhalt}>{children}</main>
        </div>

        {flaeche && flaecheIstOffen && (
          <aside
            ref={flaecheRef}
            id={flaecheId}
            className={styles.flaeche}
            aria-label={texte.flaeche}
            {...(flaecheIstModal ? { role: "dialog", "aria-modal": true } : {})}
          >
            <span className={styles.griff} aria-hidden="true" />
            <Reiter
              label={texte.flaeche}
              reiter={[
                {
                  id: "belege",
                  text: t("seite.belege"),
                  zahl: flaeche.zahl,
                  inhalt: (
                    <ScrollBereich className={styles.flaecheScroll} label={t("seite.belege")}>
                      {flaeche.inhalt}
                    </ScrollBereich>
                  ),
                },
              ]}
              aktiv={reiter}
              onWechsel={setReiter}
              className={styles.flaecheReiter}
              leisteClassName={styles.flaecheKopf}
              inhaltClassName={styles.flaecheInhalt}
              zusatz={
                <IconButton
                  icon="x"
                  label={texte.flaecheSchliessen}
                  onClick={() => setFlaeche(false)}
                />
              }
            />
          </aside>
        )}
      </div>
      <div
        className={klassen(
          styles.schleier,
          (navModal || flaecheIstModal) && styles.schleierSichtbar,
        )}
        aria-hidden="true"
        onClick={() => {
          setNavOffen(false);
          if (flaecheIstModal) setFlaeche(false);
        }}
      />
    </div>
  );
}
