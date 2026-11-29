-- PaiBot – Entwürfe, die Pai schreibt: Die Herkunft eines Team-Entwurfs darf jetzt auch `pai`
-- sein (Tor-Fassung 5), und ein Entwurf merkt sich, ob seine Unterhaltung fremde Inhalte gesehen
-- hat (`fremde_inhalte`).
--
-- Autor:     Oliver Hees
-- Website:   https://paibot.de
-- Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
-- Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
-- Seit:      2026-11-29
--
-- Vom Werkzeug erzeugt. Bestehende Zeilen bleiben, wie sie sind: Ältere Entwürfe kommen aus einer
-- Vorlage und tragen damit `fremde_inhalte = false`. Kein Zurück auf eine ältere Version nach
-- dieser Migration, sobald ein Entwurf mit Herkunft `pai` entstanden ist: Die alte Prüfung der
-- Spalte kennt den Wert nicht. Vor dem Update eine Sicherung anlegen.

ALTER TABLE "public"."team_entwuerfe" DROP CONSTRAINT "team_entwuerfe_herkunft_werte";--> statement-breakpoint
ALTER TABLE "public"."team_entwuerfe" ADD COLUMN "fremde_inhalte" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "public"."team_entwuerfe" ADD CONSTRAINT "team_entwuerfe_herkunft_werte" CHECK ("public"."team_entwuerfe"."herkunft" in ('vorlage', 'datei', 'pai'));