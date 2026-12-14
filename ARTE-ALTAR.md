# Arte pendiente del Altar del Eclipse

Mientras una imagen no exista, la colección muestra un marcador con el color de la rareza.
En la partida, un tablero o unas fichas sin imagen simplemente no se aplican.
Basta con poner cada archivo en su ruta, con el nombre exacto: no hay que tocar código.

Los bordes de perfil, los dados y los bordes de tarjeta se dibujan en código y no necesitan imagen.

## Fotos de perfil (comunes y raras)

PNG cuadrado de 512×512. Se recorta en círculo: deja lo importante en el centro.

| Archivo | Nombre | Rareza |
|---|---|---|
| `public/altar/iconos/icono-luna.png` | Luna Creciente | común |
| `public/altar/iconos/icono-antorcha.png` | Antorcha del Santuario | común |
| `public/altar/iconos/icono-runa.png` | Runa Olvidada | común |
| `public/altar/iconos/icono-cuervo.png` | Cuervo Nocturno | común |
| `public/altar/iconos/icono-farol.png` | Farol del Peregrino | común |
| `public/altar/iconos/icono-caballero.png` | Caballero de la Ciudadela | raro |
| `public/altar/iconos/icono-arquera.png` | Arquera del Bosque | raro |
| `public/altar/iconos/icono-herrero.png` | Herrero del Clan | raro |
| `public/altar/iconos/icono-nigromante.png` | Nigromante de la Bruma | raro |

## Emotes (comunes y raros)

PNG cuadrado de 256×256 con fondo transparente. Se ven a unos 50 px sobre la tarjeta del jugador.

| Archivo | Nombre | Rareza |
|---|---|---|
| `public/altar/emotes/emote-saludo.png` | Saludo del Peregrino | común |
| `public/altar/emotes/emote-risa.png` | Carcajada | común |
| `public/altar/emotes/emote-sorpresa.png` | ¡¿Qué?! | común |
| `public/altar/emotes/emote-llanto.png` | Lágrimas de Luna | común |
| `public/altar/emotes/emote-enojo.png` | Furia | común |
| `public/altar/emotes/emote-corona.png` | Rey del Tablero | raro |
| `public/altar/emotes/emote-calavera.png` | Te veo en la Bruma | raro |
| `public/altar/emotes/emote-martillo.png` | ¡Al yunque! | raro |
| `public/altar/emotes/emote-eclipse.png` | El Eclipse llega | raro |

## Tableros (legendarios)

PNG cuadrado de 1600×1600. Se ve debajo de las casillas del tablero, que quedan translúcidas; el centro (el Portal) y las cuatro bases quedan tapados. Cada tablero tiene además un color de marco y de pista en `src/game/objetos.ts`.

| Archivo | Nombre | Rareza |
|---|---|---|
| `public/altar/tableros/tablero-jade.png` | Santuario de Jade | legendario |
| `public/altar/tableros/tablero-nebulosa.png` | Nebulosa del Vacío | legendario |

## Fichas (legendarias)

PNG cuadrado de 512×512 con fondo transparente, el dibujo centrado. Se dibuja dentro de un aro del color de la raza (para que se sepa de quién es), a unos 30 px.

| Archivo | Nombre | Rareza |
|---|---|---|
| `public/altar/fichas/fichas-dinastia.png` | Dinastía de Jade | legendario |
| `public/altar/fichas/fichas-estelar.png` | Flota Estelar | legendario |
| `public/altar/fichas/fichas-laton.png` | Engranajes de Latón | legendario |
