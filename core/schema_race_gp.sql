-- Race (race/, Dienst race_ws.py): Ergebnisse der Mehrspieler-Rennen, daraus Bestzeiten je Klasse und Auto.
-- Additiv und wiederholbar; ändert keine vorhandene Tabelle. Als postgres-Superuser ausführen (docs/race-net.md):
--   sudo -u postgres psql -d obs_stream_kit -v ON_ERROR_STOP=1 -1 -f core/schema_race_gp.sql
-- Rückweg (löscht alle Ergebnisse): DROP TABLE obs.race_gp_result;
SET search_path TO obs, public;

CREATE TABLE IF NOT EXISTS race_gp_result (
    id         BIGSERIAL PRIMARY KEY,
    tenant_id  INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    race_id    TEXT NOT NULL,
    at         TEXT NOT NULL,                  -- ISO-Zeit in UTC
    user_id    TEXT NOT NULL,                  -- Twitch-ID
    display    TEXT NOT NULL DEFAULT '',
    track      TEXT NOT NULL,
    cls        TEXT NOT NULL,
    car        TEXT NOT NULL,                  -- ID aus race/js/specs.js
    laps       INTEGER NOT NULL,
    field      INTEGER NOT NULL,               -- Autos am Start, KI mitgezählt
    place      INTEGER,                        -- NULL = nicht gewertet
    status     TEXT NOT NULL,                  -- finished | dnf | invalid | solo (Einzelrennen, race_id = solo:<Strecke>:<Auto>)
    helped     INTEGER NOT NULL DEFAULT 0,     -- 1 = die KI ist einen Teil gefahren
    time_s     DOUBLE PRECISION,               -- Rennzeit, nur gewertet
    best_s     DOUBLE PRECISION                -- beste Runde, nur gewertet und ohne KI-Hilfe
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_race_gp_result ON race_gp_result(tenant_id, race_id, user_id);
CREATE INDEX IF NOT EXISTS ix_race_gp_best ON race_gp_result(tenant_id, track, cls, best_s) WHERE best_s IS NOT NULL;

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'obs_stream') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON race_gp_result TO obs_stream;
        GRANT USAGE, SELECT ON SEQUENCE race_gp_result_id_seq TO obs_stream;
    END IF;
END $$;
