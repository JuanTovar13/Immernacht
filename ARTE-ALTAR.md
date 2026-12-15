# Arte del Altar del Eclipse

Mientras una imagen no exista, la colección muestra un marcador con el color de la rareza.
En la partida, un tablero o unas fichas sin imagen simplemente no se aplican.

Los bordes de perfil, los dados y los bordes de tarjeta se dibujan en código y no necesitan imagen.

## Cómo añadir arte

Lo que se publica está reducido para que la página cargue rápido. Los originales a tamaño
completo se guardan en `arte-original/altar/`, que no se sube al repositorio.

1. Pon el original en `arte-original/altar/<tipo>/`.
2. Se reduce al tamaño de la tabla y se guarda en la ruta de `public/altar/` con el nombre exacto.
3. Si es un objeto nuevo, se añade a `src/game/objetos.ts` con su nombre y rareza.

## Fotos de perfil (comunes y raras)

JPG de 512×512 (originales de 1024×1024). Se recorta en círculo: lo importante, en el centro.

| Archivo | Nombre | Rareza | Estado |
|---|---|---|---|
| `public/altar/iconos/icono-luna.jpg` | Luna Creciente | común | ✅ |
| `public/altar/iconos/icono-antorcha.jpg` | Antorcha del Santuario | común | ✅ |
| `public/altar/iconos/icono-runa.jpg` | Runa Olvidada | común | ✅ |
| `public/altar/iconos/icono-cuervo.jpg` | Cuervo Nocturno | común | ✅ |
| `public/altar/iconos/icono-farol.jpg` | Farol del Peregrino | común | ✅ |
| `public/altar/iconos/icono-caballero.jpg` | Caballero de la Ciudadela | raro | ✅ |
| `public/altar/iconos/icono-arquera.jpg` | Arquera del Bosque | raro | ✅ |
| `public/altar/iconos/icono-herrero.jpg` | Herrero del Clan | raro | ✅ |
| `public/altar/iconos/icono-nigromante.jpg` | Nigromante de la Bruma | raro | ✅ |
| `public/altar/iconos/icono-humano-1.jpg` | Centinela de Acero | común | ✅ |
| `public/altar/iconos/icono-humano-2.jpg` | Veterano de la Ciudadela | común | ✅ |
| `public/altar/iconos/icono-humano-3.jpg` | Príncipe de la Ciudadela | común | ✅ |
| `public/altar/iconos/icono-humano-4.jpg` | Escudero | común | ✅ |
| `public/altar/iconos/icono-elfo-1.jpg` | Explorador Encapuchado | común | ✅ |
| `public/altar/iconos/icono-elfo-2.jpg` | Doncella del Bosque | común | ✅ |
| `public/altar/iconos/icono-elfo-3.jpg` | Druida de Astas | común | ✅ |
| `public/altar/iconos/icono-elfo-4.jpg` | Guardián Silvano | común | ✅ |
| `public/altar/iconos/icono-enano-1.jpg` | Guerrero del Yelmo | común | ✅ |
| `public/altar/iconos/icono-enano-2.jpg` | Minero Veterano | común | ✅ |
| `public/altar/iconos/icono-enano-3.jpg` | Rey del Clan | común | ✅ |
| `public/altar/iconos/icono-enano-4.jpg` | Berserker de la Forja | común | ✅ |
| `public/altar/iconos/icono-nomuerto-1.jpg` | Segador Encapuchado | común | ✅ |
| `public/altar/iconos/icono-nomuerto-2.jpg` | Calavera de Hierro | común | ✅ |
| `public/altar/iconos/icono-nomuerto-3.jpg` | Caballero Astado | común | ✅ |
| `public/altar/iconos/icono-nomuerto-4.jpg` | Verdugo de la Bruma | común | ✅ |
| `public/altar/iconos/icono-atrapado.jpg` | Presa del Bosque | raro | ✅ |
| `public/altar/iconos/icono-carga.jpg` | Carga del Caballero | raro | ✅ |
| `public/altar/iconos/icono-combate.jpg` | Duelo en la Bruma | raro | ✅ |
| `public/altar/iconos/icono-emboscada.jpg` | Emboscada Élfica | raro | ✅ |
| `public/altar/iconos/icono-jackpot.jpg` | ¡Veta de Oro! | raro | ✅ |
| `public/altar/iconos/icono-legion.jpg` | Legión de la Bruma | raro | ✅ |
| `public/altar/iconos/icono-riqueza.jpg` | Tesoro del Clan | raro | ✅ |

## Emotes (comunes y raros)

PNG de 256×256 con fondo transparente (originales de 2048×2048). Se ven a unos 50 px.

| Archivo | Nombre | Rareza | Estado |
|---|---|---|---|
| `public/altar/emotes/emote-saludo.png` | Saludo del Peregrino | común | ✅ |
| `public/altar/emotes/emote-risa.png` | Carcajada | común | ✅ |
| `public/altar/emotes/emote-sorpresa.png` | ¡¿Qué?! | común | ✅ |
| `public/altar/emotes/emote-llanto.png` | Lágrimas de Luna | común | ✅ |
| `public/altar/emotes/emote-enojo.png` | Furia | común | ✅ |
| `public/altar/emotes/emote-corona.png` | Rey del Tablero | raro | ✅ |
| `public/altar/emotes/emote-calavera.png` | Te veo en la Bruma | raro | ✅ |
| `public/altar/emotes/emote-genio.png` | ¡Genio! | raro | ✅ |
| `public/altar/emotes/emote-dados.png` | ¡A darle! | raro | ✅ |

## Tableros (legendarios)

PNG de 1600×1600. Se ve debajo de las casillas, que quedan translúcidas; el centro y las cuatro bases quedan tapados. El color del marco y de la pista está en `src/game/objetos.ts`.

| Archivo | Nombre | Rareza | Estado |
|---|---|---|---|
| `public/altar/tableros/tablero-jade.png` | Santuario de Jade | legendario | falta |
| `public/altar/tableros/tablero-nebulosa.png` | Nebulosa del Vacío | legendario | falta |

## Fichas (legendarias)

PNG de 512×512 con fondo transparente, el dibujo centrado. Se dibuja dentro de un aro del color de la raza, a unos 30 px.

| Archivo | Nombre | Rareza | Estado |
|---|---|---|---|
| `public/altar/fichas/fichas-dinastia.png` | Dinastía de Jade | legendario | falta |
| `public/altar/fichas/fichas-estelar.png` | Flota Estelar | legendario | falta |
| `public/altar/fichas/fichas-laton.png` | Engranajes de Latón | legendario | falta |
