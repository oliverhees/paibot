-- PaiBot – erkannte Zeilen an der Antwort: Die festen Zeilen, die der Server in einer Antwort im
-- Faden erkennt (`@Name:`, `Zurück an @Name:`, `Fertig:`), stehen in der neuen Spalte
-- `messages.zeilen`. Sie wird nur im Schreibvorgang gesetzt, der die Antwort abschließt, und ist
-- danach so unveränderlich wie der Text.
--
-- Autor:     Oliver Hees
-- Website:   https://paibot.de
-- Copyright: 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
-- Lizenz:    PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
-- Seit:      2026-11-29
--
-- Vom Werkzeug erzeugt; von Hand ergänzt ist der Teil nach dem letzten erzeugten Befehl (Trigger).
-- Bestehende Nachrichten bleiben, wie sie sind: Ältere Antworten haben keine erkannten Zeilen.

ALTER TABLE "public"."messages" ADD COLUMN "zeilen" jsonb;--> statement-breakpoint
ALTER TABLE "public"."messages" ADD CONSTRAINT "messages_zeilen_nur_antwort" CHECK ("public"."messages"."zeilen" is null or ("public"."messages"."role" = 'assistant' and jsonb_typeof("public"."messages"."zeilen") = 'object'));
--> statement-breakpoint
-- Von Hand ergänzt: Trigger.
--
-- Nachrichten (ersetzt die Funktion aus 0020): wie bisher, dazu die erkannten Zeilen. Sie
-- entstehen nur zusammen mit dem Abschluss der Antwort (Zustand wechselt von `streaming` weg) und
-- ändern sich danach nie mehr. So entscheidet ein zweiter Durchlauf nach einem Absturz über genau
-- die Wünsche, die beim Abschluss erkannt wurden.
CREATE OR REPLACE FUNCTION paibot_messages_unveraenderlich() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.step IS DISTINCT FROM OLD.step
    OR NEW.origin IS DISTINCT FROM OLD.origin
    OR NEW.role IS DISTINCT FROM OLD.role
    OR NEW.run_id IS DISTINCT FROM OLD.run_id
    OR NEW.conversation_id IS DISTINCT FROM OLD.conversation_id
    OR NEW.bot_id IS DISTINCT FROM OLD.bot_id
    OR NEW.auftrag_id IS DISTINCT FROM OLD.auftrag_id
    OR NEW.frage_bezug IS DISTINCT FROM OLD.frage_bezug THEN
    RAISE EXCEPTION 'Schritt, Herkunft, Rolle, Lauf, Unterhaltung, Autor, Auftrag und Bezug einer Nachricht sind nach dem Anlegen unveränderlich.'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.untrusted AND NOT NEW.untrusted THEN
    RAISE EXCEPTION 'Das Kennzeichen „fremder Inhalt“ lässt sich nicht zurücknehmen.'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.status <> 'streaming'
    AND (NEW.content IS DISTINCT FROM OLD.content OR NEW.status IS DISTINCT FROM OLD.status) THEN
    RAISE EXCEPTION 'Inhalt und Zustand einer abgeschlossenen Nachricht sind unveränderlich.'
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.zeilen IS DISTINCT FROM OLD.zeilen
    AND (OLD.status <> 'streaming' OR NEW.status = 'streaming') THEN
    RAISE EXCEPTION 'Erkannte Zeilen entstehen nur mit dem Abschluss der Antwort und bleiben danach unverändert.'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;
