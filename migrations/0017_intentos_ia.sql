-- Intentos de leer un ticket con IA, salgan bien o no. `count` solo cuenta
-- los que salen bien (lo que ve el usuario); esto frena a quien mande fotos
-- que no se leen, que gastan cuota de Workers AI con cada modelo probado.
ALTER TABLE ai_usage ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
