-- Estadísticas de equilibrio: un registro por partida en línea terminada y uno por asiento,
-- también con invitados y máquinas. No guarda cuentas: solo razas, habilidades y resultados.
-- No toca las tablas del podio (partidas, participantes).

CREATE TABLE IF NOT EXISTS estadisticas_partidas (
  id TEXT PRIMARY KEY,
  terminada INTEGER NOT NULL,
  -- Segundos desde que se abrió el Portal hasta el final (null si no se sabe).
  duracion INTEGER,
  jugadores INTEGER NOT NULL,
  personas INTEGER NOT NULL,
  con_habilidades INTEGER NOT NULL,
  -- Versión del equilibrio de habilidades (VERSION_EQUILIBRIO en src/game/habilidades.ts).
  version TEXT NOT NULL,
  ganador TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS estadisticas_partidas_version ON estadisticas_partidas(version);

CREATE TABLE IF NOT EXISTS estadisticas_asientos (
  partida_id TEXT NOT NULL REFERENCES estadisticas_partidas(id) ON DELETE CASCADE,
  raza TEXT NOT NULL,
  -- 'persona' o 'bot'
  tipo TEXT NOT NULL,
  habilidad TEXT,
  gano INTEGER NOT NULL,
  abandono INTEGER NOT NULL,
  -- Fichas que tenía en el carril final al terminar (qué tan cerca quedó).
  en_meta INTEGER NOT NULL,
  PRIMARY KEY (partida_id, raza)
);
