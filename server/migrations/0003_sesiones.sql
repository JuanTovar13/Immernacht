-- Versión de las sesiones de cada cuenta: al cambiar la contraseña sube y las sesiones
-- abiertas en otros dispositivos dejan de valer.
ALTER TABLE usuarios ADD COLUMN sesion INTEGER NOT NULL DEFAULT 0;
