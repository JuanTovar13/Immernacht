-- Altar del Eclipse: objetos estéticos que se consiguen ofrendando Esquirlas (gacha).

-- Ecos: los da un objeto repetido y sirven para canjear el objeto que uno elija.
ALTER TABLE usuarios ADD COLUMN ecos INTEGER NOT NULL DEFAULT 0;
-- Piedad: ofrendas seguidas sin épico (o mejor) y sin legendario.
ALTER TABLE usuarios ADD COLUMN sin_epico INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usuarios ADD COLUMN sin_legendario INTEGER NOT NULL DEFAULT 0;
-- Lo que tiene equipado (id del objeto, o NULL): foto de perfil, borde de la foto, dados,
-- borde de la tarjeta en la sala de espera, tablero y fichas.
ALTER TABLE usuarios ADD COLUMN icono TEXT;
ALTER TABLE usuarios ADD COLUMN marco TEXT;
ALTER TABLE usuarios ADD COLUMN dado TEXT;
ALTER TABLE usuarios ADD COLUMN tarjeta TEXT;
ALTER TABLE usuarios ADD COLUMN tablero TEXT;
ALTER TABLE usuarios ADD COLUMN fichas TEXT;

CREATE TABLE IF NOT EXISTS objetos (
  usuario_id TEXT NOT NULL REFERENCES usuarios(id),
  objeto TEXT NOT NULL,
  fecha INTEGER NOT NULL,
  PRIMARY KEY (usuario_id, objeto)
);

-- Historial de ofrendas (para revisar el azar y atender reclamos).
CREATE TABLE IF NOT EXISTS ofrendas (
  usuario_id TEXT NOT NULL REFERENCES usuarios(id),
  objeto TEXT NOT NULL,
  rareza TEXT NOT NULL,
  repetido INTEGER NOT NULL,
  fecha INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ofrendas_usuario ON ofrendas(usuario_id, fecha);
