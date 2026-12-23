-- Cuántas fotos ha subido cada casa cada día (UTC). Tope diario en
-- /api/photos para que R2 no pase nunca de lo gratuito aunque alguien
-- automatice la subida.
CREATE TABLE photo_usage (
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  day          TEXT NOT NULL,   -- 2026-12-23
  count        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (household_id, day)
);
