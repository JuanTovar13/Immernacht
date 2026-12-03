-- Cuentas (Google), grupos de amigos y partidas en línea terminadas (para el podio).

CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY,          -- "sub" de Google: identificador estable de la cuenta
  nombre TEXT NOT NULL,         -- nombre que se muestra (se puede cambiar)
  foto TEXT,                    -- foto de perfil de Google
  creado INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS grupos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  codigo TEXT NOT NULL UNIQUE,  -- para invitar: quien lo tenga puede unirse
  creador TEXT NOT NULL REFERENCES usuarios(id),
  creado INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS miembros (
  grupo_id TEXT NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id),
  desde INTEGER NOT NULL,
  PRIMARY KEY (grupo_id, usuario_id)
);
CREATE INDEX IF NOT EXISTS miembros_usuario ON miembros(usuario_id);

CREATE TABLE IF NOT EXISTS partidas (
  id TEXT PRIMARY KEY,
  sala TEXT NOT NULL,
  ganador_raza TEXT NOT NULL,
  terminada INTEGER NOT NULL
);

-- Solo las cuentas que jugaron (los invitados y las máquinas no se guardan).
CREATE TABLE IF NOT EXISTS participantes (
  partida_id TEXT NOT NULL REFERENCES partidas(id) ON DELETE CASCADE,
  usuario_id TEXT NOT NULL REFERENCES usuarios(id),
  raza TEXT NOT NULL,
  gano INTEGER NOT NULL,
  PRIMARY KEY (partida_id, usuario_id)
);
CREATE INDEX IF NOT EXISTS participantes_usuario ON participantes(usuario_id);
