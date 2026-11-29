-- Registro de las lecturas de tickets con IA (las últimas 50): qué modelo,
-- qué contestó tal cual, qué texto salió o qué error dio. Para poder ver por
-- qué lee mal sin acceso a los logs de Cloudflare (se consulta con el
-- workflow «Registro IA»).
CREATE TABLE ai_log (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  at      INTEGER NOT NULL,
  model   TEXT NOT NULL,
  ok      INTEGER NOT NULL,     -- 1 si salió texto para la revisión
  error   TEXT,
  raw     TEXT,                 -- respuesta del modelo, recortada
  text    TEXT,                 -- texto resultante para «Pegar precios»
  check_sum     INTEGER,        -- suma sin impuesto calculada
  check_printed INTEGER         -- subtotal impreso según el modelo
);
