# Arte del Altar del Eclipse

Mientras una imagen no exista, la colección muestra un marcador con el color de la rareza.
En la partida, un tablero o unas fichas sin imagen simplemente no se aplican.

Los dados y los bordes de tarjeta se dibujan en código. Los bordes de perfil usan arte propio (ver abajo).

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
| `public/altar/iconos/icono-cuervo.jpg` | Luna de Sangre | común | ✅ |
| `public/altar/iconos/icono-farol.jpg` | Farol del Peregrino | común | ✅ |
| `public/altar/iconos/icono-caballero.jpg` | Otro día más | raro | ✅ |
| `public/altar/iconos/icono-arquera.jpg` | Cacería Silvestre | raro | ✅ |
| `public/altar/iconos/icono-herrero.jpg` | Trabajo Duro | raro | ✅ |
| `public/altar/iconos/icono-nigromante.jpg` | Nigromante Espectral | raro | ✅ |
| `public/altar/iconos/icono-humano-1.jpg` | Caballero Humano | común | ✅ |
| `public/altar/iconos/icono-humano-2.jpg` | Humano Veterano | común | ✅ |
| `public/altar/iconos/icono-humano-3.jpg` | Príncipe Humano | común | ✅ |
| `public/altar/iconos/icono-humano-4.jpg` | Escudero Humano | común | ✅ |
| `public/altar/iconos/icono-elfo-1.jpg` | Explorador Élfico | común | ✅ |
| `public/altar/iconos/icono-elfo-2.jpg` | Doncella Élfica | común | ✅ |
| `public/altar/iconos/icono-elfo-3.jpg` | Druida de Astas | común | ✅ |
| `public/altar/iconos/icono-elfo-4.jpg` | Guardián Élfico | común | ✅ |
| `public/altar/iconos/icono-enano-1.jpg` | Guerrero Enano | común | ✅ |
| `public/altar/iconos/icono-enano-2.jpg` | Enano Minero | común | ✅ |
| `public/altar/iconos/icono-enano-3.jpg` | Rey Enano | común | ✅ |
| `public/altar/iconos/icono-enano-4.jpg` | Enano Berserker | común | ✅ |
| `public/altar/iconos/icono-nomuerto-1.jpg` | No Muerto Segador | común | ✅ |
| `public/altar/iconos/icono-nomuerto-2.jpg` | No Muerto de Infantería | común | ✅ |
| `public/altar/iconos/icono-nomuerto-3.jpg` | General No Muerto | común | ✅ |
| `public/altar/iconos/icono-nomuerto-4.jpg` | No Muerto Verdugo | común | ✅ |
| `public/altar/iconos/icono-atrapado.jpg` | Presa del Bosque | raro | ✅ |
| `public/altar/iconos/icono-carga.jpg` | Carga del Caballero | raro | ✅ |
| `public/altar/iconos/icono-combate.jpg` | Vida y Muerte | raro | ✅ |
| `public/altar/iconos/icono-emboscada.jpg` | Emboscada Élfica | raro | ✅ |
| `public/altar/iconos/icono-jackpot.jpg` | ¡Veta de Oro! | raro | ✅ |
| `public/altar/iconos/icono-legion.jpg` | Legión Inmortal | raro | ✅ |
| `public/altar/iconos/icono-riqueza.jpg` | Riqueza | raro | ✅ |

## Bordes de perfil

PNG de 512×512 con fondo transparente (originales de 2048×2048). El borde ocupa el lugar del
avatar y la foto va dentro de su hueco, así que el hueco debe quedar en el centro. Para cada borde
con arte se anota en `src/game/objetos.ts` el tamaño del hueco y la altura de su centro. Sin
arte, el borde es un anillo de colores.

| Archivo | Nombre | Rareza | Estado |
|---|---|---|---|
| `public/altar/bordes/marco-hierro.png` | Anillo de Hierro | común | ✅ |
| `public/altar/bordes/marco-bronce.png` | Anillo de Bronce | común | ✅ |
| `public/altar/bordes/marco-esmeralda.png` | Anillo Esmeralda | común | ✅ |
| `public/altar/bordes/marco-plata.png` | Plata Lunar | común | ✅ |
| `public/altar/bordes/marco-ciudadela.png` | Muros de la Ciudadela | raro | ✅ |
| `public/altar/bordes/marco-bosque.png` | Bosque Ancestral | raro | ✅ |
| `public/altar/bordes/marco-forja.png` | Brasas de la Forja | raro | ✅ |
| `public/altar/bordes/marco-bruma.png` | Bruma Sepulcral | raro | ✅ |

## Emotes (comunes y raros)

PNG de 256×256 con fondo transparente (originales de 2048×2048). Se ven a unos 50 px.

| Archivo | Nombre | Rareza | Estado |
|---|---|---|---|
| `public/altar/emotes/emote-saludo.png` | Saludo | común | ✅ |
| `public/altar/emotes/emote-risa.png` | Carcajada | común | ✅ |
| `public/altar/emotes/emote-sorpresa.png` | ¡¿Qué?! | común | ✅ |
| `public/altar/emotes/emote-llanto.png` | Lamento | común | ✅ |
| `public/altar/emotes/emote-enojo.png` | Furia | común | ✅ |
| `public/altar/emotes/emote-corona.png` | Rey del Tablero | raro | ✅ |
| `public/altar/emotes/emote-calavera.png` | No puede ser | raro | ✅ |
| `public/altar/emotes/emote-genio.png` | ¡Genio! | raro | ✅ |
| `public/altar/emotes/emote-dados.png` | ¡A darle! | raro | ✅ |

## Tableros (legendarios)

PNG de 1600×1600. Se ve debajo de las casillas, que quedan translúcidas; el centro y las cuatro bases quedan tapados. El color del marco y de la pista está en `src/game/objetos.ts`.

| Archivo | Nombre | Rareza | Estado |
|---|---|---|---|
| `public/altar/tableros/tablero-jade.png` | Crónicas del Tsukuyomi | legendario | ✅ dibujado en código (`TableroJade.tsx`); la imagen es solo la vista previa. Usa las cuatro bases pintadas (`base-<raza>.jpg`) y recortes del arte en `public/altar/tableros/jade/` |
| `public/altar/tableros/tablero-vapor.png` | Fundición de Vapor | legendario | ✅ dibujado en código (`TableroVapor.tsx`); la imagen es solo la vista previa. Medallones recortados en `public/altar/tableros/vapor/` |

## Fichas (legendarias)

Una carpeta por aspecto con una ficha por raza (`elfos.png`, `enanos.png`, `humanos.png`, `nomuertos.png`): PNG de 1341×1341 con fondo transparente, en el mismo estilo que las fichas normales de `public/fichas/`. Se dibujan igual que ellas, sin aro. En `objetos.ts` se anota el centro del dibujo y su lado más largo de cada una, para centrarla y darle el mismo tamaño. La vista previa de la colección es la ficha humana.

| Archivo | Nombre | Rareza | Estado |
|---|---|---|---|
| `public/altar/fichas/fichas-dinastia/` | Guardianes del Tsukuyomi | legendario | ✅ kodama, oni, samurái, onryō |
| `public/altar/fichas/fichas-estelar/` | Flota Estelar | legendario | falta |
| `public/altar/fichas/fichas-laton/` | Maquinaria de la Fundición | legendario | ✅ bioalquimistas, herreros, guardia real, necrotecnología |
