-- Cuántos tickets ha leído cada persona con IA cada día (UTC, como la cuota
-- de Workers AI). Sirve para no pasar de un tope diario y quedarse siempre
-- dentro de lo gratuito.
CREATE TABLE ai_usage (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day     TEXT NOT NULL,   -- 2026-11-29
  count   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
