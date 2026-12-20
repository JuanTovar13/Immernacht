/**
 * El valle del Santuario dibujado con WebGL (PixiJS), detrás del menú deslizable: a la
 * izquierda el Altar del Eclipse, al centro el Santuario y a la derecha la Bóveda de las
 * Hazañas, como un solo mundo de tres pantallas de ancho.
 *
 * Coordenadas: x = 0 es el borde izquierdo del Santuario y cada pantalla mide `ancho`; el
 * Altar va de -ancho a 0 y la Bóveda de ancho a 2·ancho. Cada capa se desplaza con la cámara
 * a su propio ritmo (`factor`): el cielo poco, las montañas lejanas algo más y el suelo igual
 * que los paneles, lo que da la profundidad al deslizar.
 */
import { Application, Container, Graphics, Sprite, type Texture } from "pixi.js";
import { crearBrasero, type Brasero } from "./braseros";
import { texturaBrillo, texturaCielo, texturaLlama, texturaNiebla, texturaRayo } from "./texturas";

/** Dónde está el Portal del Altar dentro de su panel (centro y radio en px). */
export interface MarcoPortal {
  x: number;
  y: number;
  r: number;
}

export interface Valle {
  /** Desplazamiento del menú: 0 en el Santuario, +ancho en el Altar y -ancho en la Bóveda. */
  camara(c: number): void;
  /** Coloca el marco de piedra alrededor del Portal del Altar (o lo quita con null). */
  marcoPortal(m: MarcoPortal | null): void;
  redimensionar(ancho: number, alto: number): void;
  destruir(): void;
}

interface Texturas {
  brillo: Texture;
  llama: Texture;
  niebla: Texture;
  rayo: Texture;
}

/** Números pseudoaleatorios repetibles: el paisaje sale igual en cada visita. */
function semilla(n: number) {
  return () => {
    n |= 0;
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruido suave de una dimensión (valores en [-1, 1]). */
function crearRuido(s: number) {
  const azar = semilla(s);
  const tabla = Array.from({ length: 256 }, () => azar() * 2 - 1);
  return (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = tabla[((i % 256) + 256) % 256];
    const b = tabla[(((i + 1) % 256) + 256) % 256];
    const k = (1 - Math.cos(f * Math.PI)) / 2;
    return a * (1 - k) + b * k;
  };
}

const suave = (a: number, b: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Mezcla dos colores 0xRRGGBB. */
function mezcla(a: number, b: number, k: number) {
  const c = (s: number) => [(s >> 16) & 255, (s >> 8) & 255, s & 255];
  const [x, y] = [c(a), c(b)];
  return (Math.round(x[0] + (y[0] - x[0]) * k) << 16) | (Math.round(x[1] + (y[1] - x[1]) * k) << 8) | Math.round(x[2] + (y[2] - x[2]) * k);
}

/** Color de cada región: violeta en el Altar, dorado en el Santuario y azul en la Bóveda. */
function colorRegion(p: number, altar: number, centro: number, boveda: number) {
  return p < 0 ? mezcla(centro, altar, suave(0, -1, p)) : mezcla(centro, boveda, suave(0, 1, p));
}

export interface OpcionesValle {
  /** Dibujarlo una vez y no animarlo (con "reducir movimiento"). */
  quieto?: boolean;
  /** Sin menú que lo mueva: la cámara se mece sola un poco, para que se note la profundidad (portada). */
  deriva?: boolean;
}

export async function crearValle(contenedor: HTMLElement, ancho: number, alto: number, { quieto = false, deriva = false }: OpcionesValle = {}): Promise<Valle> {
  const app = new Application();
  await app.init({
    width: ancho,
    height: alto,
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
    preference: "webgl",
    powerPreference: "low-power",
  });
  app.canvas.style.position = "absolute";
  app.canvas.style.inset = "0";
  contenedor.appendChild(app.canvas);

  const tex: Texturas = { brillo: texturaBrillo(), llama: texturaLlama(), niebla: texturaNiebla(), rayo: texturaRayo() };
  let mundo: Mundo | null = null;
  let camara = 0;
  let t = 0;
  let anchoActual = ancho;
  let marco: MarcoPortal | null = null;

  const construir = (w: number, h: number) => {
    anchoActual = w;
    mundo?.raiz.destroy({ children: true });
    mundo = construirMundo(w, h, tex);
    app.stage.addChild(mundo.raiz);
    mundo.marcoPortal(marco);
    mundo.camara(camara);
    mundo.mover(t, 0);
  };
  construir(ancho, alto);

  if (quieto) {
    app.ticker.stop();
    app.render();
  } else {
    app.ticker.add((tk) => {
      const dt = Math.min(tk.deltaMS / 1000, 0.1);
      t += dt;
      if (deriva) {
        camara = Math.sin(t * 0.09) * anchoActual * 0.06;
        mundo?.camara(camara);
      }
      mundo?.mover(t, dt);
    });
  }

  return {
    camara(c) {
      camara = c;
      mundo?.camara(c);
      if (quieto) app.render();
    },
    marcoPortal(m) {
      marco = m;
      mundo?.marcoPortal(m);
      if (quieto) app.render();
    },
    redimensionar(w, h) {
      app.renderer.resize(w, h);
      construir(w, h);
      if (quieto) app.render();
    },
    destruir() {
      app.destroy({ removeView: true }, { children: true, texture: false });
      for (const x of Object.values(tex)) x.destroy(true);
    },
  };
}

interface Capa {
  c: Container;
  factor: number;
}

interface Mundo {
  raiz: Container;
  camara(c: number): void;
  marcoPortal(m: MarcoPortal | null): void;
  mover(t: number, dt: number): void;
}

function construirMundo(W: number, H: number, tex: Texturas): Mundo {
  const raiz = new Container();
  const capas: Capa[] = [];
  const capa = (factor: number) => {
    const c = new Container();
    raiz.addChild(c);
    capas.push({ c, factor });
    return c;
  };
  // Lo que alcanza a verse de cada capa: de -ancho·factor a ancho·(1+factor), con margen.
  const rango = (f: number, margen = 40): [number, number] => [-W * f - margen, W * (1 + f) + margen];
  /** Región (p = -1 Altar, 0 Santuario, 1 Bóveda) de un punto de una capa. */
  const region = (x: number, f: number) => (x - W / 2) / (W * Math.max(f, 0.01));

  const ancha = W >= 640;
  const altoEscena = H * (ancha ? 0.55 : 0.6);
  const arribaEscena = H - altoEscena;
  const arribaSuelo = H - altoEscena * 0.16;
  /** El Altar está sobre una plataforma de piedra; una escalera baja de ella al césped. */
  const escalon = Math.max(5, altoEscena * 0.022);
  /** El suelo se ve en perspectiva: más estrecho al fondo, hacia el punto de fuga del centro de la pantalla. */
  /** Lo cerca se ensancha (hasta 1 + FUGA) hacia el punto de fuga; la línea del fondo se mueve igual que los paneles. */
  const FUGA = 0.8;
  /** Alto de cada peldaño de la escalera del templo. */
  const peldano = escalon * 2.2;
  const arribaPlataforma = arribaSuelo - peldano * 3;
  const cercaSuelo = H + peldano * 3 * (1 + FUGA) + escalon * 2;
  /** Punto de fuga (en coordenadas del suelo): el centro de la pantalla según la cámara. */
  let fuga = W / 2;
  const encoge = (d: number) => 1 + (1 - d) * FUGA;
  /** Un punto del suelo: x en la línea del fondo, d = profundidad (0 cerca, 1 al fondo) y e = altura. */
  const proy = (xw: number, d: number, e = 0): [number, number] => {
    const k = encoge(d);
    return [fuga + (xw - fuga) * k, cercaSuelo - d * (cercaSuelo - arribaSuelo) - e * k];
  };
  // La escalera queda en el borde izquierdo del inicio, tras el brasero; desde el Altar la tapa la columna.
  const escalera0 = 0;
  const escalera1 = W * 0.17;

  // ── Cielo ────────────────────────────────────────────────────────────────────────────
  const fCielo = 0.5;
  const cielo = capa(fCielo);
  const [c0, c1] = rango(fCielo);
  const texCielo = texturaCielo(c1 - c0, H, (p) => W / 2 + p * W * fCielo - c0, W * 0.55);
  const fondo = new Sprite(texCielo);
  fondo.position.set(c0, 0);
  fondo.width = c1 - c0;
  fondo.height = H;
  cielo.addChild(fondo);
  raiz.on("destroyed", () => texCielo.destroy(true));

  // Estrellas que titilan, con unas pocas más grandes.
  const azar = semilla(7);
  const estrellas = Array.from({ length: Math.round(((c1 - c0) * H) / 5200) }, () => {
    const s = new Sprite(tex.brillo);
    s.anchor.set(0.5);
    const grande = azar() < 0.1;
    s.width = s.height = grande ? 7 + azar() * 4 : 2 + azar() * 2.6;
    s.position.set(c0 + azar() * (c1 - c0), Math.pow(azar(), 1.4) * H * 0.58);
    s.tint = azar() < 0.2 ? 0xcfe0ff : 0xf3e6c8;
    s.blendMode = "add";
    cielo.addChild(s);
    return { s, base: grande ? 0.9 : 0.55 + azar() * 0.4, vel: 0.6 + azar() * 1.6, fase: azar() * 10 };
  });

  // Constelaciones de la Bóveda: aparecen al deslizar hacia ella.
  const constelaciones = new Container();
  cielo.addChild(constelaciones);
  const centroBoveda = W / 2 + W * fCielo;
  const FIGURAS: [number, number][][] = [
    [[40, 30], [62, 18], [88, 26], [104, 12], [126, 22]],
    [[250, 40], [272, 24], [298, 30], [292, 52], [268, 58], [250, 40]],
    [[320, 16], [342, 30], [366, 22], [384, 38]],
    [[150, 60], [176, 48], [200, 56], [214, 40]],
  ];
  const figuras = FIGURAS.map((f, i) => {
    const g = new Graphics();
    const pts = f.map(([x, y]) => [centroBoveda - W / 2 + (x / 400) * W, H * 0.05 + (y / 100) * H * 0.36] as const);
    pts.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke({ width: 1, color: 0x8fb8e8, alpha: 0.5 });
    for (const [x, y] of pts) g.circle(x, y, 1.8).fill(0xe6f0ff);
    constelaciones.addChild(g);
    for (const [x, y] of pts) {
      const s = new Sprite(tex.brillo);
      s.anchor.set(0.5);
      s.tint = 0x8fb8e8;
      s.blendMode = "add";
      s.position.set(x, y);
      s.width = s.height = 14;
      constelaciones.addChild(s);
    }
    return { g, fase: i * 1.3 };
  });

  // Estrella fugaz de vez en cuando.
  const fugaz = new Sprite(tex.rayo);
  fugaz.anchor.set(0.5, 0);
  fugaz.blendMode = "add";
  fugaz.alpha = 0;
  fugaz.width = 2.5;
  fugaz.height = 130;
  cielo.addChild(fugaz);
  let fugazVida = -1;
  let fugazEspera = 3;
  const fugazVel = { x: 0, y: 0 };

  // ── Velo violeta del Altar y rayos del Santuario ─────────────────────────────────────
  const fAurora = 0.35;
  const aurora = capa(fAurora);
  const centroAltar = W / 2 - W * fAurora;
  const velos = [
    { x: -0.2, y: 0.22, w: 1.3, h: 0.3, tint: 0x9a6ae0, a: 0.32 },
    { x: 0.15, y: 0.14, w: 0.9, h: 0.22, tint: 0xb27fe8, a: 0.22 },
    { x: 0.05, y: 0.3, w: 0.8, h: 0.16, tint: 0xe8c468, a: 0.1 },
  ].map((v, i) => {
    const s = new Sprite(tex.niebla);
    s.anchor.set(0.5);
    s.tint = v.tint;
    s.blendMode = "add";
    s.width = W * v.w;
    s.height = H * v.h;
    s.position.set(centroAltar + v.x * W, H * v.y);
    aurora.addChild(s);
    return { s, ...v, fase: i * 2 };
  });

  const fRayos = 0.4;
  const rayosCapa = capa(fRayos);
  const rayos = Array.from({ length: 6 }, (_, i) => {
    const s = new Sprite(tex.rayo);
    s.anchor.set(0.5, 0);
    s.tint = 0xffe2a0;
    s.blendMode = "add";
    s.position.set(W / 2, -H * 0.08);
    s.width = W * (0.12 + 0.08 * (i % 3));
    s.height = H * 0.85;
    rayosCapa.addChild(s);
    return { s, angulo: (-0.42 + (i / 5) * 0.84) * 0.9, fase: i * 1.7, base: 0.05 + 0.03 * (i % 2) };
  });

  // ── Cordillera lejana ────────────────────────────────────────────────────────────────
  const fLejos = 0.5;
  const lejos = capa(fLejos);
  const ruidoLejos = crearRuido(11);
  const [l0, l1] = rango(fLejos);
  const crestaLejos: number[] = [];
  for (let x = l0; x <= l1 + 8; x += 8) {
    const p = region(x, fLejos);
    let y = arribaEscena + altoEscena * (0.33 + 0.08 * ruidoLejos(x / (W * 0.35)) + 0.035 * ruidoLejos(x / (W * 0.09) + 40));
    y -= altoEscena * 0.14 * suave(-0.35, -1.15, p); // acantilados hacia el borde del mundo, tras el Altar
    y += altoEscena * 0.05 * suave(0.4, 1.2, p); // lomas más bajas hacia la Bóveda
    crestaLejos.push(x, y);
  }
  const gLejos = new Graphics();
  gLejos.poly([...crestaLejos, l1 + 8, H, l0, H]).fill({ color: 0x232a4d, alpha: 0.75 });
  gLejos.poly(crestaLejos, false).stroke({ width: 1.2, color: 0x8fa6e0, alpha: 0.18 });
  lejos.addChild(gLejos);

  // ── Bruma alta, entre las dos cordilleras ────────────────────────────────────────────
  const brumaAlta = crearBruma(capa(0.6), 0.6, arribaEscena + altoEscena * 0.45, 7, 0.12);

  // ── Montañas ─────────────────────────────────────────────────────────────────────────
  const fMedio = 0.75;
  const medio = capa(fMedio);
  const [m0, m1] = rango(fMedio);
  const ruidoMedio = crearRuido(23);
  const cresta = (u: number) => 1 - Math.abs(ruidoMedio(u));
  const crestaMedio: number[] = [];
  let x = m0;
  for (; x <= m1 + 6; x += 6) {
    const p = region(x, fMedio);
    const hondo = suave(-0.6, -1, p) * suave(-1.4, -1, p); // el paso donde se alza el Altar
    const alto = 0.62 * cresta(x / (W * 0.26)) ** 2 + 0.26 * cresta(x / (W * 0.09) + 17) ** 2 + 0.06 * ruidoMedio(x / (W * 0.025) + 50);
    crestaMedio.push(x, arribaEscena + altoEscena * (0.6 - 0.25 * alto + 0.1 * hondo));
  }
  const gMedio = new Graphics();
  gMedio.poly([...crestaMedio, x, H, m0, H]).fill(0x181d38);
  gMedio.poly(crestaMedio, false).stroke({ width: 1, color: 0xb9c6f0, alpha: 0.12 });
  medio.addChild(gMedio);
  // Cúpula del observatorio de la Bóveda, con la rendija encendida.
  const domoX = W / 2 + W * fMedio;
  const domoY = arribaEscena + altoEscena * 0.47;
  const domo = new Graphics();
  const rDomo = W * 0.07;
  const altoTambor = altoEscena * 0.2;
  const hDomo = altoEscena * 0.085;
  // Tambor de piedra con hiladas
  domo.rect(domoX - rDomo, domoY, rDomo * 2, altoTambor).fill(0x1a2040);
  domo.rect(domoX + rDomo * 0.2, domoY, rDomo * 0.8, altoTambor).fill({ color: 0x0b0e20, alpha: 0.6 });
  for (let k = 1; k < 5; k++) domo.rect(domoX - rDomo, domoY + (altoTambor * k) / 5, rDomo * 2, 1).fill({ color: 0x000000, alpha: 0.35 });
  for (let k = 0; k < 3; k++) domo.roundRect(domoX - rDomo * 0.75 + k * rDomo * 0.55, domoY + altoTambor * 0.3, rDomo * 0.18, altoTambor * 0.35, 3).fill({ color: 0x8fb8e8, alpha: 0.16 + (k === 1 ? 0.1 : 0) });
  domo.rect(domoX - rDomo * 1.06, domoY - 2, rDomo * 2.12, 4).fill(0x252c52);
  domo.rect(domoX - rDomo * 1.06, domoY - 2, rDomo * 2.12, 1).fill({ color: 0xb9c6f0, alpha: 0.3 });
  // Cúpula con nervios
  domo.ellipse(domoX, domoY - 1, rDomo, hDomo).fill(0x1c2346);
  domo.ellipse(domoX + rDomo * 0.25, domoY - 1, rDomo * 0.75, hDomo * 0.95).fill({ color: 0x0b0e20, alpha: 0.45 });
  for (const k of [-0.6, -0.3, 0.3, 0.6]) {
    domo.moveTo(domoX + rDomo * k, domoY - 1).quadraticCurveTo(domoX + rDomo * k * 0.6, domoY - hDomo * 0.9, domoX, domoY - hDomo).stroke({ width: 1, color: 0xb9c6f0, alpha: 0.14 });
  }
  // Rendija abierta, con el telescopio asomando
  domo.poly([domoX - 3, domoY - 1, domoX + 3, domoY - 1, domoX + 2, domoY - hDomo + 1, domoX - 2, domoY - hDomo + 1]).fill(0x05070f);
  domo.poly([domoX - 1, domoY - hDomo * 0.35, domoX + 5, domoY - hDomo * 1.05, domoX + 7, domoY - hDomo * 0.95, domoX + 1.6, domoY - hDomo * 0.25]).fill(0x3a4470);
  domo.circle(domoX + 6, domoY - hDomo, 1.6).fill(0xcfe0ff);
  medio.addChild(domo);
  const rendija = new Sprite(tex.brillo);
  rendija.anchor.set(0.5);
  rendija.tint = 0x8fb8e8;
  rendija.blendMode = "add";
  rendija.position.set(domoX + 6, domoY - hDomo);
  rendija.width = 16;
  rendija.height = 16;
  medio.addChild(rendija);

  // ── Bruma baja y luciérnagas ─────────────────────────────────────────────────────────
  const brumaBaja = crearBruma(capa(0.85), 0.85, arribaSuelo - altoEscena * 0.04, 6, 0.1);
  const fLuz = 0.9;
  const luces = capa(fLuz);
  const [f0, f1] = rango(fLuz);
  const azarLuz = semilla(41);
  const luciernagas = Array.from({ length: 46 }, () => {
    const s = new Sprite(tex.brillo);
    s.anchor.set(0.5);
    s.blendMode = "add";
    const p = { s, x: f0 + azarLuz() * (f1 - f0), y: arribaEscena + altoEscena * (0.25 + azarLuz() * 0.6), fase: azarLuz() * 10, vel: 6 + azarLuz() * 10, tam: 3 + azarLuz() * 5 };
    s.tint = colorRegion(region(p.x, fLuz), 0xc9a0ff, 0xf2c94c, 0x9fd0ff);
    s.width = s.height = p.tam;
    luces.addChild(s);
    return p;
  });

  const borde0 = ancha ? 84 : 52;

  // ── Ruinas del templo, detrás del Altar ──────────────────────────────────────────────
  const fRuinas = 0.88;
  const ruinas = capa(fRuinas);
  const centroRuinas = W / 2 - W * fRuinas;
  dibujarRuinas(ruinas, centroRuinas);

  // ── Suelo ────────────────────────────────────────────────────────────────────────────
  const suelo = capa(1);
  const [s0, s1] = rango(1);
  const dibujarPiedra = dibujarSuelo(suelo, s0, s1);
  const dibujarRocasSueltas = dibujarRocas(suelo, escalera1 + W * 0.12, s1);
  dibujarPiedra(0);
  dibujarRocasSueltas();

  // Luz violeta del Altar derramada sobre las losas.
  const luzAltar = new Sprite(tex.brillo);
  luzAltar.anchor.set(0.5);
  luzAltar.tint = 0x9a6ae0;
  luzAltar.blendMode = "add";
  luzAltar.position.set(-W / 2, arribaPlataforma + 4);
  luzAltar.width = W * 0.9;
  luzAltar.height = altoEscena * 0.14;
  luzAltar.alpha = 0.35;
  suelo.addChild(luzAltar);

  // Marco de piedra del Portal (se coloca cuando se sabe dónde está el Portal).
  const marco = new Container();
  suelo.addChild(marco);

  // Obeliscos del Altar y pedestales de la Bóveda, donde el Santuario tiene los braseros.
  const borde = ancha ? 84 : 52;
  const escalaPieza = ancha ? 2 : 1.65;
  const guardianes = [
    ...[-W + borde, -W * 0.24].map((gx, i) => crearGuardian("altar", gx, arribaPlataforma + 2, escalaPieza, i, tex)),
    ...[W + borde, 2 * W - borde].map((gx, i) => crearGuardian("boveda", gx, arribaSuelo + 2, escalaPieza, i, tex)),
  ];
  for (const g of guardianes) suelo.addChild(g.vista);

  // Los braseros están un poco por delante de la línea del fondo: se colocan en perspectiva,
  // sobre el peldaño o el césped que tienen debajo, para que acompañen al suelo al deslizar.
  const D_BRASERO = 0.88;
  const alturaEn = (xw: number) => {
    const paso = (escalera1 - escalera0) / 2;
    return xw < escalera0 ? peldano * 3 : xw < escalera0 + paso ? peldano * 2 : xw < escalera1 ? peldano : 0;
  };
  const braseros = [borde, W - borde].map((bx, i) => {
    const b = crearBrasero(escalaPieza, i * 0.9, tex);
    const xw = W / 2 + (bx - W / 2) / encoge(D_BRASERO);
    const e = alturaEn(xw);
    suelo.addChild(b.vista);
    return {
      ...b,
      colocar() {
        const [x, y] = proy(xw, D_BRASERO, e);
        b.vista.position.set(x, y + 2);
      },
    } satisfies Brasero & { colocar(): void };
  });
  for (const b of braseros) b.colocar();

  let camara = 0;
  return {
    raiz,
    marcoPortal(m) {
      marco.removeChildren().forEach((c) => c.destroy());
      if (m) dibujarMarco(marco, -W + m.x, m.y, m.r);
    },
    camara(c) {
      camara = c;
      dibujarPiedra(c);
      dibujarRocasSueltas();
      for (const b of braseros) b.colocar();
      for (const { c: cont, factor } of capas) cont.x = c * factor;
      const haciaAltar = Math.max(0, Math.min(1, c / W));
      const haciaBoveda = Math.max(0, Math.min(1, -c / W));
      constelaciones.alpha = 0.15 + 0.85 * haciaBoveda;
      aurora.alpha = 0.25 + 0.75 * haciaAltar;
      rayosCapa.alpha = 1 - 0.8 * Math.max(haciaAltar, haciaBoveda);
    },
    mover(t, dt) {
      for (const e of estrellas) e.s.alpha = e.base * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * e.vel + e.fase)));
      for (const f of figuras) f.g.alpha = 0.55 + 0.45 * Math.sin(t * 0.7 + f.fase);
      for (const v of velos) {
        v.s.alpha = v.a * (0.7 + 0.3 * Math.sin(t * 0.35 + v.fase));
        v.s.x = centroAltar + v.x * W + Math.sin(t * 0.12 + v.fase) * W * 0.05;
      }
      for (const r of rayos) {
        r.s.rotation = r.angulo + Math.sin(t * 0.15 + r.fase) * 0.04;
        r.s.alpha = r.base * (0.6 + 0.4 * Math.sin(t * 0.4 + r.fase));
      }
      rendija.alpha = 0.35 + 0.25 * Math.sin(t * 1.3);
      brumaAlta(t);
      brumaBaja(t);
      for (const l of luciernagas) {
        l.y -= l.vel * dt * 0.6;
        if (l.y < arribaEscena + altoEscena * 0.15) l.y = arribaSuelo - 4;
        l.s.position.set(l.x + Math.sin(t * 0.8 + l.fase) * 14, l.y + Math.sin(t * 1.3 + l.fase) * 4);
        l.s.alpha = 0.25 + 0.6 * Math.max(0, Math.sin(t * 1.6 + l.fase));
      }

      // Estrella fugaz: cada pocos segundos, en la parte del cielo que se ve.
      fugazEspera -= dt;
      if (fugazVida < 0 && fugazEspera <= 0) {
        const visible0 = -camara * fCielo;
        const dir = Math.random() < 0.5 ? -1 : 1;
        fugaz.position.set(visible0 + W * (0.2 + Math.random() * 0.6), H * (0.04 + Math.random() * 0.2));
        fugazVel.x = dir * 520;
        fugazVel.y = 300;
        fugaz.rotation = Math.atan2(fugazVel.x, -fugazVel.y);
        fugazVida = 0;
        fugazEspera = 5 + Math.random() * 7;
      }
      if (fugazVida >= 0) {
        fugazVida += dt;
        fugaz.x += fugazVel.x * dt;
        fugaz.y += fugazVel.y * dt;
        fugaz.alpha = fugazVida < 0.1 ? fugazVida * 10 : Math.max(0, 1 - (fugazVida - 0.1) / 0.6);
        if (fugazVida > 0.7) fugazVida = -1;
      }

      for (const b of braseros) b.mover(t, dt);
      for (const g of guardianes) g.mover(t);
    },
  };

  /** Losas de la plataforma del Altar, la escalera y el césped con rocas hasta la Bóveda. */
  function dibujarSuelo(c: Container, x0: number, x1: number) {
    const paso = (escalera1 - escalera0) / 2;
    // Césped bajo todo el valle: la piedra del templo está construida encima
    const cesped = new Graphics();
    const ruido = crearRuido(61);
    const desde = x0;
    const borde: number[] = [];
    for (let px = desde; px <= x1; px += 3) borde.push(px, arribaSuelo - 1.5 - Math.abs(ruido(px / 9)) * 4 - Math.max(0, ruido(px / 2.3 + 9)) * 3);
    cesped.poly([desde, H, ...borde, x1, H]).fill(0x0f2426);
    cesped.poly(borde, false).stroke({ width: 1.4, color: 0x7fd0a8, alpha: 0.32 });
    for (let ly = arribaSuelo + 10; ly < H; ly += 12) cesped.rect(desde, ly, x1 - desde, 6).fill({ color: 0x000000, alpha: 0.12 });
    c.addChild(cesped);
    const brillo = new Sprite(tex.niebla);
    brillo.anchor.set(0, 0.5);
    brillo.tint = 0x4fbf8a;
    brillo.alpha = 0.08;
    brillo.position.set(desde, arribaSuelo + 6);
    brillo.width = x1 - desde;
    brillo.height = altoEscena * 0.1;
    c.addChild(brillo);

    // Piedra del templo (plataforma, escalera y losas sueltas), redibujada en perspectiva según la cámara
    const piedra = new Graphics();
    c.addChild(piedra);
    const azarL = semilla(131);
    // Losas sueltas que se adentran en el césped, cada vez más espaciadas
    const losasSueltas = Array.from({ length: 16 }, (_, k) => {
      const u = Math.pow(azarL(), 1.6);
      return { x: escalera1 + paso * 0.15 + u * W * 0.45, d: 0.05 + azarL() * 0.9, rx: (16 + azarL() * 22) * (1 - u * 0.5), rd: 0.06 + azarL() * 0.07, giro: azarL() * 3, k };
    });
    const mechones = Array.from({ length: 22 }, () => ({ i: Math.floor(azarL() * 3), d: azarL(), alto: 3 + azarL() * 5 }));

    return (cam: number) => {
      fuga = W / 2 - cam;
      const P = proy;
      const quad = (pts: [number, number][]) => pts.flat();
      const g = piedra;
      g.clear();
      const E = [peldano * 3, peldano * 2, peldano, 0];
      const R = [escalera0, escalera0 + paso, escalera1];
      const vx0 = -cam - 60;
      // Plataforma
      if (vx0 < escalera0) {
        const a = Math.min(vx0 - W * 1.5, escalera0);
        g.poly(quad([P(a, 0, E[0]), P(escalera0, 0, E[0]), P(escalera0, 1, E[0]), P(a, 1, E[0])])).fill(0x16172d);
        for (let lx = Math.ceil(a / 58) * 58; lx < escalera0; lx += 58) {
          const [p, q] = [P(lx, 0, E[0]), P(lx, 1, E[0])];
          g.moveTo(p[0], p[1]).lineTo(q[0], q[1]).stroke({ width: 1.4, color: 0x000000, alpha: 0.42 });
        }
        for (const d of [0.1, 0.22, 0.36, 0.52, 0.7, 0.88]) {
          const [p, q] = [P(a, d, E[0]), P(escalera0, d, E[0])];
          g.moveTo(p[0], p[1]).lineTo(q[0], q[1]).stroke({ width: 1, color: 0x000000, alpha: 0.32 });
        }
        const [f0, f1] = [P(a, 1, E[0]), P(escalera0, 1, E[0])];
        g.moveTo(f0[0], f0[1]).lineTo(f1[0], f1[1]).stroke({ width: 1.5, color: 0xb9a6f0, alpha: 0.28 });
      }
      // Escalera: tabicas (miran hacia el inicio) y huellas
      for (let i = 0; i < 3; i++) {
        const xr = R[i];
        if (fuga > xr) {
          g.poly(quad([P(xr, 0, E[i]), P(xr, 1, E[i]), P(xr, 1, E[i + 1]), P(xr, 0, E[i + 1])])).fill(i % 2 ? 0x34325a : 0x3b3964);
          for (const d of [0.3, 0.62]) {
            const [p, q] = [P(xr, d, E[i]), P(xr, d, E[i + 1])];
            g.moveTo(p[0], p[1]).lineTo(q[0], q[1]).stroke({ width: 1, color: 0x000000, alpha: 0.4 });
          }
        }
        const [p, q] = [P(xr, 0, E[i]), P(xr, 1, E[i])];
        g.moveTo(p[0], p[1]).lineTo(q[0], q[1]).stroke({ width: 1.4, color: 0xe0cfff, alpha: 0.35 });
        if (i < 2) {
          const xb = R[i + 1];
          g.poly(quad([P(xr, 0, E[i + 1]), P(xb, 0, E[i + 1]), P(xb, 1, E[i + 1]), P(xr, 1, E[i + 1])])).fill(i % 2 ? 0x1c1c36 : 0x20203c);
          for (const d of [0.25, 0.55, 0.82]) {
            const [m, n] = [P(xr, d, E[i + 1]), P(xb, d, E[i + 1])];
            g.moveTo(m[0], m[1]).lineTo(n[0], n[1]).stroke({ width: 1, color: 0x000000, alpha: 0.3 });
          }
        }
      }
      // Mechones de hierba que asoman entre los peldaños y al pie de la escalera
      for (const m of mechones) {
        const [bx, by] = P(R[m.i] + 2, m.d, E[m.i + 1]);
        const k = encoge(m.d);
        g.poly([bx - 3 * k, by, bx - 1 * k, by - m.alto * k, bx, by - 1, bx + 1.5 * k, by - m.alto * 0.8 * k, bx + 3 * k, by]).fill({ color: 0x3f8a64, alpha: 0.75 });
      }
      // Losas sueltas sobre el césped
      for (const l of losasSueltas) {
        const pts: number[] = [];
        for (let j = 0; j < 7; j++) {
          const a = l.giro + (j / 7) * Math.PI * 2;
          const r = 0.75 + ((j * 37 + l.k * 11) % 10) / 30;
          const [px, py] = P(l.x + Math.cos(a) * l.rx * r, l.d + Math.sin(a) * l.rd * r);
          pts.push(px, py);
        }
        g.poly(pts).fill(0x2f2f4e).stroke({ width: 1.2, color: 0x0a0a16, alpha: 0.75 });
        const [cx, cy] = P(l.x - l.rx * 0.3, l.d + l.rd * 0.4);
        g.ellipse(cx, cy, l.rx * 0.35 * encoge(l.d), 1.2).fill({ color: 0xc9b0ff, alpha: 0.12 });
        const [hx, hy] = P(l.x + l.rx * 0.8, l.d - l.rd * 0.6);
        g.ellipse(hx, hy, 4, 1.5).fill({ color: 0x3f8a64, alpha: 0.6 });
      }
    };
  }

  /** Rocas pequeñas esparcidas por el valle (sobre el césped). */
  function dibujarRocas(c: Container, desde: number, x1: number) {
    // Rocas pequeñas esparcidas por el valle, sobre el suelo en perspectiva
    const azar = semilla(77);
    const datos: { x: number; d: number; tam: number; r: number[]; color: number }[] = [];
    for (let rx = desde + 30; rx < x1; rx += 40 + azar() * 90) {
      if (Math.abs(rx - borde0) < 40 || Math.abs(rx - (W - borde0)) < 40) continue; // no tapar los braseros
      const tam = 3 + azar() * (azar() < 0.2 ? 9 : 5);
      const d = 1 - azar() * 0.55;
      datos.push({ x: rx, d, tam, r: Array.from({ length: 6 }, () => 0.75 + azar() * 0.35), color: mezcla(0x252b44, 0x2f3652, azar()) });
    }
    const rocas = new Graphics();
    c.addChild(rocas);
    return () => {
      rocas.clear();
      for (const r of datos) {
        const [rx, ry] = proy(r.x, r.d);
        const tam = r.tam * encoge(r.d) * 0.85;
        const pts: number[] = [];
        for (let k = 0; k < 6; k++) {
          const a = Math.PI + (k / 5) * Math.PI;
          pts.push(rx + Math.cos(a) * tam * r.r[k] * 1.4, ry + Math.sin(a) * tam * r.r[k]);
        }
        rocas.poly(pts).fill(r.color);
        rocas.poly(pts.slice(2, 8), false).stroke({ width: 1, color: 0xc6d2f5, alpha: 0.3 });
        rocas.ellipse(rx, ry + 0.5, tam * 1.5, tam * 0.3).fill({ color: 0x000000, alpha: 0.35 });
      }
    };
  }

  /** Restos del templo tras el Altar: columnas rotas y un arco caído, en silueta. */
  function dibujarRuinas(c: Container, cx: number) {
    const g = new Graphics();
    const base = arribaPlataforma - escalon * 0.2;
    const color = 0x151731;
    const filo = { width: 1, color: 0xb27fe8, alpha: 0.22 };
    const col = (x: number, alto: number, ancho: number, roto: number) => {
      const arriba = base - alto;
      g.rect(x - ancho / 2, arriba, ancho, alto).fill(color);
      // remate roto
      g.poly([x - ancho / 2, arriba, x - ancho * 0.1, arriba - roto, x + ancho * 0.2, arriba - roto * 0.4, x + ancho / 2, arriba - roto * 0.8, x + ancho / 2, arriba]).fill(color);
      g.rect(x - ancho * 0.65, base - ancho * 0.35, ancho * 1.3, ancho * 0.35).fill(color);
      g.moveTo(x - ancho / 2, base).lineTo(x - ancho / 2, arriba).stroke(filo);
      g.moveTo(x, base); // que el trazo siguiente no salga de aquí
    };
    const a = altoEscena;
    // Arco en pie a la izquierda: dos pilares y medio arco que se rompe hacia la derecha
    const p0 = cx - W * 0.42;
    const p1 = cx - W * 0.26;
    const altoArco = a * 0.6;
    const ancho = W * 0.045;
    col(p0, altoArco, ancho, 0);
    col(p1, a * 0.34, ancho, a * 0.05);
    const ax = (p0 + p1) / 2;
    const ar = (p1 - p0) / 2;
    const ay = base - altoArco;
    const grosor = ancho * 0.9;
    const pts: number[] = [];
    const fin = Math.PI * 1.62;
    for (let k = 0; k <= 14; k++) {
      const t = Math.PI + ((fin - Math.PI) * k) / 14;
      pts.push(ax + Math.cos(t) * (ar + grosor / 2), ay + Math.sin(t) * (ar + grosor / 2));
    }
    for (let k = 14; k >= 0; k--) {
      const t = Math.PI + ((fin - Math.PI) * k) / 14;
      pts.push(ax + Math.cos(t) * (ar - grosor / 2), ay + Math.sin(t) * (ar - grosor / 2));
    }
    g.poly(pts).fill(color);
    g.moveTo(pts[0], pts[1]);
    for (let k = 2; k < 30; k += 2) g.lineTo(pts[k], pts[k + 1]);
    g.stroke(filo);
    // Columna rota a la derecha del Portal
    col(cx + W * 0.3, a * 0.44, ancho, a * 0.06);
    // Bloques caídos
    g.roundRect(cx + W * 0.36, base - 10, 22, 10, 2).fill(color);
    g.roundRect(cx - W * 0.2, base - 7, 16, 7, 2).fill(color);
    c.addChild(g);
  }

  /** Marco de piedra del Portal: un anillo de dovelas sobre un pedestal que baja hasta las losas. */
  function dibujarMarco(c: Container, x: number, y: number, r: number) {
    const g = new Graphics();
    const piedra = 0x23223b;
    const sombra = 0x121224;
    const filo = 0xc9b0ff;
    const R0 = r * 1.0;
    const R1 = r * 1.17;
    // Pedestal: del anillo a la plataforma, más ancho abajo, con dos escalones
    const piso = arribaPlataforma;
    const arriba = y + R0 * 0.7;
    if (piso > arriba + 4) {
      const w0 = R1 * 0.62;
      const w1 = R1 * 0.95;
      g.poly([x - w0, arriba, x + w0, arriba, x + w1, piso - escalon * 2, x - w1, piso - escalon * 2]).fill(piedra);
      g.poly([x + w0 * 0.2, arriba, x + w0, arriba, x + w1, piso - escalon * 2, x + w1 * 0.3, piso - escalon * 2]).fill({ color: sombra, alpha: 0.7 });
      g.rect(x - R1 * 1.15, piso - escalon * 2, R1 * 2.3, escalon).fill(piedra);
      g.rect(x - R1 * 1.35, piso - escalon, R1 * 2.7, escalon).fill(sombra);
      g.rect(x - R1 * 1.15, piso - escalon * 2, R1 * 2.3, 1.2).fill({ color: filo, alpha: 0.3 });
      g.rect(x - R1 * 1.35, piso - escalon, R1 * 2.7, 1.2).fill({ color: filo, alpha: 0.2 });
      // Canto iluminado del pedestal y una placa de bronce con runa
      g.moveTo(x - w0, arriba).lineTo(x - w1, piso - escalon * 2).stroke({ width: 1, color: filo, alpha: 0.25 });
      // Hilada de bloques en el pedestal
      for (let k = 1; k < 4; k++) {
        const yy = arriba + ((piso - escalon * 2 - arriba) * k) / 4;
        const ww = w0 + (w1 - w0) * (k / 4);
        g.rect(x - ww, yy, ww * 2, 1).fill({ color: 0x000000, alpha: 0.4 });
      }
    }
    // Anillo de dovelas
    const n = 16;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2 + 0.012;
      const a1 = ((k + 1) / n) * Math.PI * 2 - 0.012;
      const pts: number[] = [];
      for (let j = 0; j <= 4; j++) {
        const a = a0 + ((a1 - a0) * j) / 4;
        pts.push(x + Math.cos(a) * R1, y + Math.sin(a) * R1);
      }
      for (let j = 4; j >= 0; j--) {
        const a = a0 + ((a1 - a0) * j) / 4;
        pts.push(x + Math.cos(a) * R0, y + Math.sin(a) * R0);
      }
      // Luz desde arriba a la izquierda (la luna y el Portal)
      const luz = Math.max(0, Math.cos((a0 + a1) / 2 + Math.PI * 0.75));
      g.poly(pts).fill(mezcla(sombra, 0x34314f, 0.35 + 0.65 * luz));
      // Bisel interior claro y runa tallada en cada dovela
      const am = (a0 + a1) / 2;
      const rb = R0 + (R1 - R0) * 0.18;
      g.moveTo(x + Math.cos(a0) * rb, y + Math.sin(a0) * rb).arc(x, y, rb, a0, a1).stroke({ width: 1, color: 0xd9c6ff, alpha: 0.08 + 0.22 * luz });
      g.moveTo(x + Math.cos(a0) * (R1 - 1), y + Math.sin(a0) * (R1 - 1)).arc(x, y, R1 - 1, a0, a1).stroke({ width: 1.2, color: 0x000000, alpha: 0.35 });
      const rx = x + Math.cos(am) * (R0 + R1) / 2;
      const ry = y + Math.sin(am) * (R0 + R1) / 2;
      const tam = (R1 - R0) * 0.22;
      g.moveTo(rx - Math.sin(am) * tam, ry + Math.cos(am) * tam).lineTo(rx + Math.sin(am) * tam, ry - Math.cos(am) * tam).stroke({ width: 1, color: 0xb27fe8, alpha: 0.35 });
      g.circle(rx + Math.cos(am) * tam * 0.6, ry + Math.sin(am) * tam * 0.6, 0.9).fill({ color: 0xb27fe8, alpha: 0.4 });
    }
    // Aro de bronce con remaches entre la piedra y el Portal
    g.circle(x, y, R0 + 1.5).stroke({ width: 2.4, color: 0x6e4b22 });
    g.moveTo(x + Math.cos(Math.PI * 1.05) * (R0 + 1.5), y + Math.sin(Math.PI * 1.05) * (R0 + 1.5)).arc(x, y, R0 + 1.5, Math.PI * 1.05, Math.PI * 1.6).stroke({ width: 1, color: 0xc89a58, alpha: 0.8 });
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      g.circle(x + Math.cos(a) * (R0 + 1.5), y + Math.sin(a) * (R0 + 1.5), 1.3).fill(0xc89a58);
    }
    g.circle(x, y, R1).stroke({ width: 1.4, color: filo, alpha: 0.3 });
    g.circle(x, y, R0).stroke({ width: 1.2, color: 0x000000, alpha: 0.6 });
    // Clave del arco, arriba
    g.poly([x - r * 0.1, y - R1 - r * 0.05, x + r * 0.1, y - R1 - r * 0.05, x + r * 0.07, y - R0 + r * 0.02, x - r * 0.07, y - R0 + r * 0.02]).fill(0x3a365a).stroke({ width: 1, color: filo, alpha: 0.4 });
    c.addChild(g);
    // Resplandor del Portal sobre la piedra
    const halo = new Sprite(tex.brillo);
    halo.anchor.set(0.5);
    halo.tint = 0x9a6ae0;
    halo.blendMode = "add";
    halo.alpha = 0.28;
    halo.position.set(x, y);
    halo.width = halo.height = R1 * 2.6;
    c.addChild(halo);
  }

  /** Bancos de bruma que se desplazan despacio, del color de cada región. */
  function crearBruma(c: Container, f: number, y: number, cuantos: number, alfa: number) {
    const [b0, b1] = rango(f, W * 0.4);
    const bancos = Array.from({ length: cuantos }, (_, i) => {
      const s = new Sprite(tex.niebla);
      s.anchor.set(0.5);
      s.width = W * (0.9 + (i % 3) * 0.25);
      s.height = altoEscena * (0.1 + (i % 2) * 0.05);
      s.y = y + ((i % 3) - 1) * altoEscena * 0.03;
      s.alpha = alfa;
      c.addChild(s);
      return { s, x0: b0 + ((b1 - b0) * i) / cuantos, vel: 6 + (i % 4) * 3 };
    });
    return (t: number) => {
      for (const b of bancos) {
        const x = b0 + ((((b.x0 - b0 + t * b.vel) % (b1 - b0)) + (b1 - b0)) % (b1 - b0));
        b.s.x = x;
        b.s.tint = colorRegion(region(x, f), 0xa88ae0, 0x9aa6d8, 0x8fb8e8);
      }
    };
  }
}

/** Obelisco con una esquirla que flota (Altar) o pedestal con una estrella que gira (Bóveda). */
function crearGuardian(tipo: "altar" | "boveda", x: number, base: number, escala: number, i: number, tex: Texturas) {
  const vista = new Container();
  vista.position.set(x, base);
  const dibujo = new Container();
  dibujo.pivot.set(17, 68);
  dibujo.scale.set(escala);
  vista.addChild(dibujo);
  const altar = tipo === "altar";
  const luz = altar ? 0xb27fe8 : 0x8fb8e8;
  const g = new Graphics();
  const piedra = 0x1a1b33;
  const claro = 0x2e2c4c;
  const oscuro = 0x07080f;
  const bronce = 0x6e4b22;
  const brilloBronce = 0xc89a58;
  // Zócalo de dos escalones, común a los dos (con el mismo bronce que los braseros)
  g.poly([7, 68, 27, 68, 26, 64, 8, 64]).fill(0x0e1122);
  g.poly([17, 68, 27, 68, 26, 64, 17, 64]).fill({ color: oscuro, alpha: 0.6 });
  g.poly([9, 64, 25, 64, 24, 61, 10, 61]).fill(piedra);
  g.moveTo(9, 64).lineTo(25, 64).stroke({ width: 0.5, color: luz, alpha: 0.35 });
  g.roundRect(10, 60, 14, 1.6, 0.5).fill(bronce);
  g.rect(10.5, 60.2, 4, 0.6).fill({ color: brilloBronce, alpha: 0.8 });
  if (altar) {
    // Obelisco: cara iluminada a la izquierda y en sombra a la derecha, con punta piramidal
    g.poly([11.5, 60, 15.2, 30, 17, 30, 17, 60]).fill(claro);
    g.poly([17, 60, 17, 30, 18.8, 30, 22.5, 60]).fill(piedra);
    g.poly([18.5, 60, 18.8, 30, 22.5, 60]).fill({ color: oscuro, alpha: 0.5 });
    g.moveTo(11.5, 60).lineTo(15.2, 30).stroke({ width: 0.5, color: 0xd9c6ff, alpha: 0.35 });
    g.poly([15.2, 30, 17, 25.5, 17, 30]).fill(0x3a3760);
    g.poly([17, 25.5, 18.8, 30, 17, 30]).fill(piedra);
    for (const y of [38, 50]) g.rect(13, y, 8.5, 0.5).fill({ color: oscuro, alpha: 0.6 });
    // Runa grabada que brilla
    g.poly([16.3, 46, 17, 41.5, 17.7, 46, 17, 44.6]).fill({ color: luz, alpha: 0.85 });
    g.rect(16.8, 41.5, 0.4, 7).fill({ color: luz, alpha: 0.6 });
    g.circle(17, 34, 0.9).fill({ color: luz, alpha: 0.7 });
  } else {
    // Pedestal: columna estriada con anillo de bronce y un capitel
    g.rect(12, 42, 10, 18).fill(piedra);
    g.rect(12.6, 42, 2.6, 18).fill(claro);
    g.rect(19.5, 42, 2.5, 18).fill({ color: oscuro, alpha: 0.65 });
    for (const xx of [15.4, 17.2, 19]) g.rect(xx, 43, 0.4, 16).fill({ color: oscuro, alpha: 0.5 });
    g.roundRect(11.5, 50, 11, 1.6, 0.5).fill(bronce);
    g.rect(12, 50.2, 3.5, 0.6).fill({ color: brilloBronce, alpha: 0.8 });
    g.poly([9.5, 42, 24.5, 42, 23, 38.5, 11, 38.5]).fill(claro);
    g.poly([17, 42, 24.5, 42, 23, 38.5, 17, 38.5]).fill({ color: oscuro, alpha: 0.45 });
    g.moveTo(11, 38.5).lineTo(23, 38.5).stroke({ width: 0.5, color: luz, alpha: 0.45 });
    // Esfera armilar: dos aros de bronce alrededor de la estrella
    g.ellipse(17, 26, 9, 3).stroke({ width: 0.7, color: brilloBronce, alpha: 0.55 });
    g.ellipse(17, 26, 3, 9).stroke({ width: 0.7, color: bronce, alpha: 0.8 });
    g.moveTo(17, 35).lineTo(17, 38.5).stroke({ width: 0.9, color: bronce });
  }
  const halo = new Sprite(tex.brillo);
  halo.anchor.set(0.5);
  halo.tint = luz;
  halo.blendMode = "add";
  halo.position.set(17, altar ? 20 : 26);
  halo.width = halo.height = 60;
  const joya = new Graphics();
  if (altar) joya.poly([0, -9, 5, -2, 0, 9, -5, -2]).fill(0xe3ccff);
  else joya.poly([0, -9, 2.4, -2.4, 9, 0, 2.4, 2.4, 0, 9, -2.4, 2.4, -9, 0, -2.4, -2.4]).fill(0xe6f0ff);
  joya.position.set(17, altar ? 20 : 26);
  joya.scale.set(0.75);
  const chispa = new Sprite(tex.brillo);
  chispa.anchor.set(0.5);
  chispa.tint = luz;
  chispa.blendMode = "add";
  chispa.position.copyFrom(joya.position);
  chispa.width = chispa.height = 18;
  dibujo.addChild(halo, g, chispa, joya);
  return {
    vista,
    mover(t: number) {
      const u = t + i * 1.1;
      if (altar) {
        joya.y = 20 - 2 * (0.5 - 0.5 * Math.cos(u * 2.1));
        joya.rotation = 0.14 * Math.sin(u * 2.1);
      } else {
        joya.rotation = u * 0.26;
      }
      chispa.y = joya.y;
      halo.alpha = 0.45 + 0.3 * (0.5 + 0.5 * Math.sin(u * (altar ? 2.6 : 2)));
    },
  };
}
