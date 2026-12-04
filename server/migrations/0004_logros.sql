-- Logros, Esquirlas Lunares y castigo por abandonar partidas.

ALTER TABLE usuarios ADD COLUMN esquirlas INTEGER NOT NULL DEFAULT 0;
-- Día (Colombia) de la última partida pagada y cuántas se pagaron ese día.
ALTER TABLE usuarios ADD COLUMN dia_pago TEXT;
ALTER TABLE usuarios ADD COLUMN pagadas_dia INTEGER NOT NULL DEFAULT 0;
-- Logros que muestra en su perfil (JSON con hasta 3 ids).
ALTER TABLE usuarios ADD COLUMN vitrina TEXT;

-- Personas (no máquinas) que empezaron la partida: con menos de 2 no cuenta para los logros.
ALTER TABLE partidas ADD COLUMN humanos INTEGER NOT NULL DEFAULT 2;
-- Quien abandonó no gana nada de esa partida (para el podio sigue contando como derrota).
ALTER TABLE participantes ADD COLUMN abandono INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS logros (
  usuario_id TEXT NOT NULL REFERENCES usuarios(id),
  logro TEXT NOT NULL,
  nivel INTEGER NOT NULL,
  fecha INTEGER NOT NULL,
  visto INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario_id, logro)
);

-- Lo que no se puede sacar de las partidas guardadas (fichas comidas, botines…).
CREATE TABLE IF NOT EXISTS contadores (
  usuario_id TEXT NOT NULL REFERENCES usuarios(id),
  clave TEXT NOT NULL,
  valor INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, clave)
);

-- "quien": "c:<cuenta>" o "j:<id del dispositivo>".
CREATE TABLE IF NOT EXISTS abandonos (
  quien TEXT NOT NULL,
  momento INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS abandonos_quien ON abandonos(quien, momento);

CREATE TABLE IF NOT EXISTS castigos (
  quien TEXT PRIMARY KEY,
  hasta INTEGER NOT NULL
);
