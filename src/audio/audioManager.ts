import { Howl, Howler } from "howler";
import { EVENTOS_GLOBALES, type TipoEvento } from "../game/types";

/**
 * Gestor de audio central.
 *
 * Convención de archivos esperada (todo dentro de /public/audio/):
 *
 *   musica/intro-loop.mp3        → música de fondo del Estado 1 (Inicio) y Estado 2 (Preparación)
 *   musica/partida-loop.mp3      → música de fondo del Estado 3 (Partida)
 *
 *   sfx/boton.mp3                → click genérico de UI (todos los botones)
 *   sfx/activar-evento.mp3       → al presionar "Invocar Evento"
 *   sfx/victoria.mp3             → pantalla final (quien ganó)
 *   sfx/derrota.mp3              → pantalla final (en línea, quien perdió; si falta, no suena nada)
 *   sfx/nada-ocurre.mp3          → la mayoría de las veces que "no pasa nada"
 *   sfx/notificacion-de-turno.mp3 → en línea, cuando le toca a este jugador
 *   sfx/sala-lista.mp3           → en línea, cuando las 4 razas de la sala quedan ocupadas
 *   sfx/interacciones/kill.mp3       → una ficha se come a otra
 *   sfx/interacciones/guadana.mp3    → la Guadaña Espectral siega una ficha
 *   sfx/interacciones/kill-armor.mp3 → se comen una ficha con Coraza de Hierro (quien come sale herido)
 *   sfx/interacciones/muerte-<raza>.mp3 → grito de la ficha comida, junto al golpe (humanos, elfos, enanos, nomuertos)
 *   sfx/interacciones/formacion-de-escudos.mp3, raices-atrapantes.mp3, tunel.mp3 → al usar esas habilidades
 *   sfx/interacciones/atravesar-muro.mp3 → Agilidad Élfica: una ficha atraviesa un muro o fortaleza
 *
 *   sfx/tipos/celestial-reveal.mp3   → whoosh de revelación SEGÚN EL TIPO (4 archivos)
 *   sfx/tipos/natural-reveal.mp3
 *   sfx/tipos/arcano-reveal.mp3
 *   sfx/tipos/terrenal-reveal.mp3
 *
 *   sfx/eventos/<evento-id>.mp3      → sonido de la ACCIÓN de cada evento normal (uno por
 *                                       evento — ver game/types.ts para los ids; algunos .wav)
 *   sfx/eventos-globales/<id>.mp3    → sonido de la acción de cada evento global
 *
 *   narracion/<evento-id>.mp3        → voz del narrador leyendo ese evento (8 archivos)
 *   narracion/historia.mp3           → voz del narrador leyendo la historia del juego
 *   narracion/raza-<raza-id>.mp3     → voz del narrador describiendo cada raza (4 archivos:
 *                                       raza-humanos, raza-elfos, raza-enanos, raza-nomuertos)
 *   narracion/nada-ocurre.mp3        → voz del narrador cuando "el portal guarda silencio"
 *   narracion/victoria.mp3           → voz del narrador en la pantalla final
 *
 * Mientras un archivo no exista, la función correspondiente falla en silencio
 * (solo un aviso en consola) — así puedes seguir probando la app sin tener
 * todos los audios listos todavía.
 */

let musicaActual: Howl | null = null;
let pistaActual: string | null = null;
let narracionActual: Howl | null = null;
const VOLUMEN_MUSICA_NORMAL = 0.35;
const VOLUMEN_MUSICA_CON_NARRACION = 0.12;
/** El volumen "normal" de LO QUE esté sonando ahora en `musicaActual` (música de
 *  fondo o el sonido de victoria) — para restaurarlo correctamente tras la
 *  narración, en vez de un valor fijo que no respeta el volumen de cada pista. */
let volumenMusicaBase = VOLUMEN_MUSICA_NORMAL;
/** Cuánto baja la música (proporción) mientras habla el narrador. */
const PROPORCION_CON_NARRACION = VOLUMEN_MUSICA_CON_NARRACION / VOLUMEN_MUSICA_NORMAL;
/** Las canciones de la pantalla final bajan menos que la música de fondo (casi todas suenan bajo la voz
 *  del narrador), pero lo justo para que se le entienda: la de victoria es más fuerte, baja más. */
const PROPORCION_VICTORIA_CON_NARRACION = 0.33;
const PROPORCION_DERROTA_CON_NARRACION = 0.7;
/** Cuánto baja lo que suena ahora en el canal de música mientras habla el narrador. */
let proporcionConNarracion = PROPORCION_CON_NARRACION;
const VOLUMEN_NARRACION = 0.95;

/** Volumen de cada canal (0..1), lo controla la pantalla de ajustes. */
const canal = { musica: 1, efectos: 1, voces: 1 };
let narrando = false;

/** Volumen real de la música según el ajuste del jugador (y si habla el narrador). */
const volMusica = (conNarracion = narrando) =>
  volumenMusicaBase * canal.musica * (conNarracion ? proporcionConNarracion : 1);

/** Los eventos globales tienen sus sonidos en su propia carpeta. */
const GLOBALES = new Set(EVENTOS_GLOBALES.map((e) => e.id));
/** Sonidos de evento que vienen en .wav (el resto son .mp3). */
const SFX_WAV = new Set(["cadenas-sagradas", "trance-celestial"]);

/** Ruta del sonido de la acción de un evento (normal o global). */
function rutaSfxEvento(eventoId: string): string {
  const carpeta = GLOBALES.has(eventoId) ? "eventos-globales" : "eventos";
  return `/audio/sfx/${carpeta}/${eventoId}.${SFX_WAV.has(eventoId) ? "wav" : "mp3"}`;
}

const SFX_TIPO: Record<TipoEvento | "global", string> = {
  global: "/audio/sfx/tipos/arcano-reveal.mp3",
  celestial: "/audio/sfx/tipos/celestial-reveal.mp3",
  natural: "/audio/sfx/tipos/natural-reveal.mp3",
  arcano: "/audio/sfx/tipos/arcano-reveal.mp3",
  terrenal: "/audio/sfx/tipos/terrenal-reveal.mp3",
};

function playSafe(src: string, volumen = 0.6) {
  new Howl({
    src: [src],
    volume: volumen * canal.efectos,
    onloaderror: () => console.warn(`[audio] Falta el archivo: ${src}`),
  }).play();
}

/** Sonidos de la pantalla de evento (whoosh de tipo, acción, "no pasa nada").
 *  Se rastrean para poder cortarlos al presionar "Continuar". */
const sfxEventoActivos = new Set<Howl>();

function playSfxRastreado(src: string, volumen = 0.6) {
  const h: Howl = new Howl({
    src: [src],
    volume: volumen * canal.efectos,
    onend: () => sfxEventoActivos.delete(h),
    onstop: () => sfxEventoActivos.delete(h),
    onloaderror: () => {
      sfxEventoActivos.delete(h);
      console.warn(`[audio] Falta el archivo: ${src}`);
    },
  });
  sfxEventoActivos.add(h);
  h.play();
}

/**
 * Elimina la pista de música actual. Se usa unload() y no stop(): si la pista
 * aún está cargando, stop() solo queda "en cola" en Howler y la música podía
 * empezar a sonar después igualmente, encima de la nueva.
 */
function descartarMusica() {
  musicaActual?.unload();
  musicaActual = null;
  pistaActual = null;
}

export const audioManager = {
  setMuted(muted: boolean) {
    Howler.mute(muted);
  },

  /** Aplica los ajustes del jugador: volumen por canal y silencio total. */
  aplicarAjustes(a: { musica: number; efectos: number; voces: number; silenciado: boolean }) {
    canal.musica = a.musica;
    canal.efectos = a.efectos;
    canal.voces = a.voces;
    Howler.mute(a.silenciado);
    musicaActual?.volume(volMusica());
    narracionActual?.volume(VOLUMEN_NARRACION * canal.voces);
  },

  /** Reproduce música de fondo en loop. Si ya es la pista actual, no la reinicia
   *  (evita que la música "salte" al volver de un estado a otro). */
  playMusicaAmbiental(src: string, volumen = VOLUMEN_MUSICA_NORMAL) {
    // Si ya es la pista actual NO se crea otra, aunque todavía esté cargando o
    // esperando a que el navegador permita reproducir audio (antes se comprobaba
    // playing(), que en ese momento es false, y la música terminaba sonando doble).
    if (pistaActual === src && musicaActual) return;
    descartarMusica();
    musicaActual = new Howl({
      src: [src],
      loop: true,
      volume: volumen * canal.musica,
      onloaderror: () => console.warn(`[audio] Falta el archivo de música: ${src}`),
    });
    pistaActual = src;
    volumenMusicaBase = volumen;
    proporcionConNarracion = PROPORCION_CON_NARRACION;
    musicaActual.volume(volMusica());
    musicaActual.play();
  },

  /** Detiene lo que esté sonando en el canal de música/ambiente (incluye el
   *  sonido de victoria, que usa este mismo canal — ver playSfxVictoria). */
  detenerMusica() {
    descartarMusica();
  },

  /** Click genérico — llamar en el onClick de CUALQUIER botón de la app. */
  playSfxBoton() {
    playSafe("/audio/sfx/boton.mp3", 0.5);
  },

  /** Una captura: normal, con la Guadaña Espectral o contra una ficha con coraza. */
  playSfxCaptura(tipo: "captura" | "guadana" | "espinas", victima?: string) {
    const archivo = tipo === "guadana" ? "guadana" : tipo === "espinas" ? "kill-armor" : "kill";
    playSafe(`/audio/sfx/interacciones/${archivo}.mp3`, 0.7);
    if (victima) playSafe(`/audio/sfx/interacciones/muerte-${victima}.mp3`, 0.7);
  },

  /** Sonido de una habilidad (Formación de Escudos, Raíces, Túnel, atravesar un muro). */
  playSfxHabilidad(sonido: string) {
    playSafe(`/audio/sfx/interacciones/${sonido}.mp3`, 0.7);
  },

  /** En línea: las 4 razas de la sala ya tienen jugador o bot (lista para empezar). */
  playSfxSalaLista() {
    playSafe("/audio/sfx/sala-lista.mp3", 0.7);
  },

  /** En línea: avisa a este jugador de que le toca. */
  playSfxTurno() {
    playSafe("/audio/sfx/notificacion-de-turno.mp3", 0.7);
  },

  playSfxActivarEvento() {
    playSafe("/audio/sfx/activar-evento.mp3", 0.6);
  },

  /** El sonido/música de victoria se trata como la "música" de esta pantalla:
   *  usa el mismo canal que playMusicaAmbiental, así se puede detener al salir
   *  (detenerMusica) y baja de volumen automáticamente si habla el narrador.
   *  `alTerminar`: cuando la canción acaba (o si el archivo falta), no si se corta al salir. */
  playSfxVictoria(volumen = 0.6, alTerminar?: () => void, src = "/audio/sfx/victoria.mp3", proporcion = PROPORCION_VICTORIA_CON_NARRACION) {
    descartarMusica();
    musicaActual = new Howl({
      src: [src],
      loop: false,
      volume: volumen * canal.musica,
      onend: () => alTerminar?.(),
      onloaderror: () => {
        console.warn(`[audio] Falta el archivo: ${src}`);
        alTerminar?.();
      },
    });
    pistaActual = src;
    volumenMusicaBase = volumen;
    proporcionConNarracion = proporcion;
    musicaActual.play();
  },

  /**
   * Lo mismo que la victoria, para quien perdió en línea. Empieza a todo volumen
   * (el golpe del comienzo acompaña la animación de ¡DERROTA!) y luego baja al normal.
   */
  playSfxDerrota(volumen = 0.6, alTerminar?: () => void) {
    audioManager.playSfxVictoria(volumen, alTerminar, "/audio/sfx/derrota.mp3", PROPORCION_DERROTA_CON_NARRACION);
    const pista = musicaActual;
    if (!pista) return;
    pista.volume(Math.min(1, canal.musica));
    setTimeout(() => {
      if (musicaActual === pista && !narrando) pista.fade(pista.volume(), volMusica(), 800);
    }, 1500);
  },

  /** Sonido para la mayoría de las veces en que "no pasa nada" — distinto al whoosh de un tipo real. */
  playSfxNadaOcurre() {
    playSfxRastreado("/audio/sfx/nada-ocurre.mp3", 0.5);
  },

  /** Whoosh temático de revelación — depende del TIPO (celestial/natural/arcano/terrenal). */
  playSfxRevelacion(tipo: TipoEvento | "global") {
    playSfxRastreado(SFX_TIPO[tipo], 0.6);
  },

  /** Sonido de la ACCIÓN concreta de ESE evento (no del tipo) — ej. el rugido
   *  del lobo en "Ataque de Bestia", el crujido de rocas en "Derrumbe de Rocas". */
  playSfxEvento(eventoId: string) {
    playSfxRastreado(rutaSfxEvento(eventoId), 0.7);
  },

  /** Corta los sonidos de la pantalla de evento que sigan sonando (llamar al presionar "Continuar"). */
  detenerSfxEvento() {
    sfxEventoActivos.forEach((h) => h.stop());
    sfxEventoActivos.clear();
  },

  /** Narración pre-grabada. Baja el volumen de la música mientras habla
   *  y lo restaura automáticamente al terminar. `alTerminar` se llama cuando
   *  la voz acaba (o si el archivo no existe), no si se corta con detenerNarracion. */
  playNarracion(eventoId: string, alTerminar?: () => void) {
    narracionActual?.stop();
    narrando = true;
    if (musicaActual) musicaActual.fade(musicaActual.volume(), volMusica(true), 500);
    const terminar = () => {
      narrando = false;
      if (musicaActual) musicaActual.fade(musicaActual.volume(), volMusica(false), 700);
      alTerminar?.();
    };
    narracionActual = new Howl({
      src: [`/audio/narracion/${eventoId}.mp3`],
      volume: VOLUMEN_NARRACION * canal.voces,
      onend: terminar,
      onloaderror: () => {
        console.warn(`[audio] Falta el clip de narración para "${eventoId}"`);
        terminar();
      },
    });
    narracionActual.play();
  },

  detenerNarracion() {
    narracionActual?.stop();
    narracionActual = null;
    narrando = false;
    if (musicaActual) musicaActual.fade(musicaActual.volume(), volMusica(false), 500);
  },
};

// En desarrollo, al recargar este archivo en caliente se pierde la referencia a la
// música que estaba sonando; se descarga todo para que no quede sonando duplicada.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    Howler.unload();
  });
}
