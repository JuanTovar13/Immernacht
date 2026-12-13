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
import { Application, Container, Graphics, GraphicsPath, Sprite, type Texture } from "pixi.js";
import { ORDEN_RAZAS, RAZAS } from "../game/types";
import { crearCaminante, type Caminante } from "./caminantes";
import { crearBrasero, type Brasero } from "./braseros";
import { texturaBrillo, texturaCielo, texturaDegradado, texturaLlama, texturaNiebla, texturaRayo } from "./texturas";

export interface Valle {
  /** Desplazamiento del menú: 0 en el Santuario, +ancho en el Altar y -ancho en la Bóveda. */
  camara(c: number): void;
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

function colorCss(variable: string, defecto: number) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  const m = /^#([0-9a-f]{6})$/i.exec(v);
  return m ? parseInt(m[1], 16) : defecto;
}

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

  const construir = (w: number, h: number) => {
    anchoActual = w;
    mundo?.raiz.destroy({ children: true });
    mundo = construirMundo(w, h, tex);
    app.stage.addChild(mundo.raiz);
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
  const lineaPasos = H - altoEscena * 0.15;
  const razas = {
    humanos: colorCss("--raza-humanos", 0x5aa8f0),
    elfos: colorCss("--raza-elfos", 0x4fbf8a),
    enanos: colorCss("--raza-enanos", 0xe0a050),
    nomuertos: colorCss("--raza-nomuertos", 0xd04a6a),
  };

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
  const azarPicos = semilla(23);
  const crestaMedio: number[] = [];
  let x = m0;
  let arriba = true;
  while (x <= m1 + W * 0.12) {
    const p = region(x, fMedio);
    const hondo = suave(-0.6, -1, p) * suave(-1.4, -1, p); // el paso donde se alza el Altar
    const pico = arribaEscena + altoEscena * (arriba ? 0.37 + azarPicos() * 0.08 : 0.5 + azarPicos() * 0.08);
    crestaMedio.push(x, pico + altoEscena * 0.12 * hondo * (arriba ? 1.4 : 1));
    x += W * (0.05 + azarPicos() * 0.06);
    arriba = !arriba;
  }
  const gMedio = new Graphics();
  gMedio.poly([...crestaMedio, x, H, m0, H]).fill(0x181d38);
  gMedio.poly(crestaMedio, false).stroke({ width: 1, color: 0xb9c6f0, alpha: 0.12 });
  medio.addChild(gMedio);
  // Cúpula del observatorio de la Bóveda, con la rendija encendida.
  const domoX = W / 2 + W * fMedio;
  const domoY = arribaEscena + altoEscena * 0.47;
  const domo = new Graphics();
  domo.rect(domoX - W * 0.07, domoY, W * 0.14, altoEscena * 0.2).fill(0x181d38);
  domo.ellipse(domoX, domoY, W * 0.07, altoEscena * 0.075).fill(0x181d38);
  domo.rect(domoX - 2, domoY - altoEscena * 0.07, 4, altoEscena * 0.07).fill({ color: 0x8fb8e8, alpha: 0.75 });
  medio.addChild(domo);
  const rendija = new Sprite(tex.brillo);
  rendija.anchor.set(0.5);
  rendija.tint = 0x8fb8e8;
  rendija.blendMode = "add";
  rendija.position.set(domoX, domoY - altoEscena * 0.035);
  rendija.width = 34;
  rendija.height = 46;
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

  // ── Suelo ────────────────────────────────────────────────────────────────────────────
  const suelo = capa(1);
  const [s0, s1] = rango(1);
  const texSuelo = texturaDegradado([
    [0, "#0d1024"],
    [1, "#050710"],
  ]);
  raiz.on("destroyed", () => texSuelo.destroy(true));
  const losas = new Sprite(texSuelo);
  losas.position.set(s0, arribaSuelo);
  losas.width = s1 - s0;
  losas.height = H - arribaSuelo;
  suelo.addChild(losas);
  const juntas = new Graphics();
  for (let jx = Math.floor(s0 / 64) * 64; jx < s1; jx += 64) {
    const tinte = colorRegion(region(jx, 1), 0xb27fe8, 0xe8c468, 0x8fb8e8);
    juntas.rect(jx, arribaSuelo, 2, H - arribaSuelo).fill({ color: tinte, alpha: 0.05 });
  }
  for (let jy = arribaSuelo; jy < H; jy += 18) juntas.rect(s0, jy, s1 - s0, 1).fill({ color: 0x000000, alpha: 0.3 });
  juntas.rect(s0, arribaSuelo, s1 - s0, 1).fill({ color: 0x8fa6e0, alpha: 0.12 });
  suelo.addChild(juntas);

  // Luz violeta del Altar derramada sobre las losas.
  const luzAltar = new Sprite(tex.brillo);
  luzAltar.anchor.set(0.5);
  luzAltar.tint = 0x9a6ae0;
  luzAltar.blendMode = "add";
  luzAltar.position.set(-W / 2, arribaSuelo + 4);
  luzAltar.width = W * 0.9;
  luzAltar.height = altoEscena * 0.14;
  luzAltar.alpha = 0.35;
  suelo.addChild(luzAltar);

  // Ruinas, escalinata y montículos del primer plano (dibujos de 400×100 unidades por pantalla).
  const primerPlano = new Container();
  const plano = (desde: number, trazos: string[]) => {
    const g = new Graphics();
    for (const d of trazos) g.path(new GraphicsPath(d)).fill(0x05070f);
    g.position.set(desde, H - altoEscena * 0.42);
    g.scale.set(W / 400, (altoEscena * 0.42) / 100);
    primerPlano.addChild(g);
  };
  plano(-W, ["M150,100 L150,92 L250,92 L250,100 Z", "M166,92 L166,86 L234,86 L234,92 Z", "M0,100 L0,70 Q12,62 26,74 L40,100 Z", "M378,100 L378,86 Q390,80 400,86 L400,100 Z"]);
  plano(0, ["M18,100 L18,30 L30,30 L30,55 L24,62 L30,68 L30,100 Z", "M355,100 L355,22 L369,22 L369,48 L361,58 L369,64 L369,100 Z", "M0,100 L0,86 Q10,80 22,86 L22,100 Z", "M378,100 L378,84 Q390,78 400,84 L400,100 Z"]);
  plano(W, ["M0,100 L0,84 Q10,78 22,84 L22,100 Z", "M372,100 L376,66 L388,58 L400,62 L400,100 Z"]);
  suelo.addChild(primerPlano);

  // Obeliscos del Altar y pedestales de la Bóveda, donde el Santuario tiene los braseros.
  const borde = ancha ? 84 : 52;
  const escalaPieza = ancha ? 2 : 1.65;
  const guardianes = [
    ...[-W + borde, -borde].map((gx, i) => crearGuardian("altar", gx, arribaSuelo + 2, escalaPieza, i, tex)),
    ...[W + borde, 2 * W - borde].map((gx, i) => crearGuardian("boveda", gx, arribaSuelo + 2, escalaPieza, i, tex)),
  ];
  for (const g of guardianes) suelo.addChild(g.vista);

  // Los cuatro héroes cruzan el Santuario.
  const grupo = new Container();
  grupo.y = lineaPasos;
  suelo.addChild(grupo);
  const caminantes: Caminante[] = ORDEN_RAZAS.map((r, i) => {
    const c = crearCaminante(r, razas[r] ?? colorCss(RAZAS[r].colorVar, 0xffffff), i * 0.16, 1.25, tex.brillo);
    c.vista.x = i * 31;
    grupo.addChild(c.vista);
    return c;
  });

  const braseros: Brasero[] = [borde, W - borde].map((bx, i) => {
    const b = crearBrasero(escalaPieza, i * 0.9, tex);
    b.vista.position.set(bx, arribaSuelo + 2);
    suelo.addChild(b.vista);
    return b;
  });

  let camara = 0;
  return {
    raiz,
    camara(c) {
      camara = c;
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
      rendija.alpha = 0.6 + 0.3 * Math.sin(t * 1.3);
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

      const recorrido = ((t % 16) / 16) * W * 1.45 - W * 0.25;
      grupo.x = recorrido;
      for (const c of caminantes) c.mover(t);
      for (const b of braseros) b.mover(t, dt);
      for (const g of guardianes) g.mover(t);
    },
  };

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
  if (altar) {
    g.poly([11, 68, 23, 68, 21, 62, 13, 62]).fill(0x05070f);
    g.poly([13, 62, 15, 30, 17, 26, 19, 30, 21, 62]).fill(0x0d1024).stroke({ width: 0.8, color: luz, alpha: 0.45 });
    g.poly([16, 40, 17, 37, 18, 40, 17, 46]).fill({ color: luz, alpha: 0.7 });
  } else {
    g.poly([9, 68, 25, 68, 23, 62, 11, 62]).fill(0x05070f);
    g.poly([12, 62, 13, 42, 21, 42, 22, 62]).fill(0x0d1024).stroke({ width: 0.8, color: luz, alpha: 0.4 });
    g.poly([10, 42, 24, 42, 22, 38, 12, 38]).fill(0x181d38).stroke({ width: 0.8, color: luz, alpha: 0.3 });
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
