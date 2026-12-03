-- Cuentas con usuario y contraseña, perfil (foto propia, lema, raza favorita) y amigos.

-- Cuentas con contraseña: nombre de usuario (en minúsculas, único) y la contraseña cifrada.
-- Las cuentas de Google los dejan en NULL.
ALTER TABLE usuarios ADD COLUMN usuario TEXT;
ALTER TABLE usuarios ADD COLUMN clave TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_usuario ON usuarios(usuario) WHERE usuario IS NOT NULL;
-- Freno a quien prueba contraseñas: intentos fallidos seguidos y hasta cuándo queda bloqueada.
ALTER TABLE usuarios ADD COLUMN fallos INTEGER NOT NULL DEFAULT 0;
ALTER TABLE usuarios ADD COLUMN bloqueada_hasta INTEGER NOT NULL DEFAULT 0;

-- Perfil.
ALTER TABLE usuarios ADD COLUMN lema TEXT;
ALTER TABLE usuarios ADD COLUMN raza TEXT;
-- Versión de la foto propia (NULL: usa la de Google, si la hay). Cambia la URL al subir otra.
ALTER TABLE usuarios ADD COLUMN foto_version INTEGER;

-- Fotos de perfil subidas desde la app (ya recortadas y reducidas en el dispositivo).
CREATE TABLE IF NOT EXISTS fotos (
  usuario_id TEXT PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  datos BLOB NOT NULL
);

-- Amistades: una fila por sentido (a → b y b → a) para consultar fácil.
CREATE TABLE IF NOT EXISTS amistades (
  a TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  b TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  desde INTEGER NOT NULL,
  PRIMARY KEY (a, b)
);

-- Solicitudes de amistad pendientes.
CREATE TABLE IF NOT EXISTS solicitudes (
  de TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  para TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creada INTEGER NOT NULL,
  PRIMARY KEY (de, para)
);
CREATE INDEX IF NOT EXISTS solicitudes_para ON solicitudes(para);
