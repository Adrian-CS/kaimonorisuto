-- Cuándo se compra cada cosa y cuándo vuelve a hacer falta, para el repaso:
-- resalta lo que «suele tocar» (cada cuánto se compra, qué días).
-- - bought: se tachó (o salió en un ticket, con la fecha del ticket).
-- - needed: se destachó o se añadió a la lista (se acabó).
-- Por nombre (name_key), como el historial de precios.
CREATE TABLE item_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name_key     TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('bought', 'needed')),
  at           INTEGER NOT NULL
);
CREATE INDEX idx_item_events ON item_events(household_id, name_key, at);

-- Para empezar con algo: cada día con precio apuntado (sobre todo los
-- tickets, con su fecha) cuenta como una compra.
INSERT INTO item_events (household_id, name_key, kind, at)
SELECT household_id, name_key, 'bought', MIN(at)
FROM price_history
GROUP BY household_id, name_key, at / 86400000;
