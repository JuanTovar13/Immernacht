/**
 * El Portal del Altar del Eclipse en WebGL: un remolino violeta y dorado en dos capas que
 * giran a distinto ritmo, polvo de luz que el Portal va tragando en espiral, el eclipse del
 * centro con su corona, el anillo de runas que se encienden una tras otra, tres esquirlas en
 * órbita y, mientras se ofrenda, relámpagos entre el anillo y el eclipse.
 *
 * Todo se dibuja en unidades de un cuadro de 200×200 centrado (radio 100, como el dibujo SVG
 * de antes) y se escala al tamaño del hueco.
 */
import { Application, Container, Graphics, Sprite, Texture } from "pixi.js";
import { texturaBrillo } from "./texturas";

export interface Portal {
  /** Ofrendando: gira mucho más rápido, brilla más y lanza relámpagos. */
  activo(si: boolean): void;
  /** Cerca del legendario garantizado: el Portal se tiñe de oro y se agita. */
  agitado(si: boolean): void;
  /** Fuera de la vista no se anima (no gasta). */
  visible(si: boolean): void;
  redimensionar(lado: number): void;
  destruir(): void;
}

const VIOLETA = 0xb27fe8;
const ORO = 0xe8c468;

/** Brazos de espiral blancos sobre transparente, con un hueco al centro (se tiñen con `tint`). */
function texturaEspiral(brazos: number, torsion: number, tam = 256): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = tam;
  const g = c.getContext("2d")!;
  const img = g.createImageData(tam, tam);
  const m = tam / 2;
  for (let y = 0; y < tam; y++) {
    for (let x = 0; x < tam; x++) {
      const dx = (x - m) / m;
      const dy = (y - m) / m;
      const r = Math.hypot(dx, dy);
      if (r >= 1 || r < 0.02) continue;
      const a = Math.atan2(dy, dx);
      const brazo = 0.5 + 0.5 * Math.cos(brazos * (a + torsion * Math.log(r)));
      const borde = Math.min(1, (r - 0.28) / 0.22) * Math.min(1, (1 - r) / 0.3);
      const v = Math.max(0, borde) * Math.pow(brazo, 1.6);
      const i = (y * tam + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(255 * v);
    }
  }
  g.putImageData(img, 0, 0);
  return Texture.from(c);
}

export async function crearPortal(contenedor: HTMLElement, lado: number): Promise<Portal> {
  const app = new Application();
  await app.init({
    width: lado,
    height: lado,
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
    preference: "webgl",
    powerPreference: "low-power",
  });
  app.canvas.style.position = "absolute";
  app.canvas.style.inset = "0";
  app.canvas.style.width = "100%";
  app.canvas.style.height = "100%";
  contenedor.appendChild(app.canvas);

  const brillo = texturaBrillo();
  const espiralA = texturaEspiral(3, 2.4);
  const espiralB = texturaEspiral(5, -1.6);

  // El lienzo es más grande que el Portal para que el resplandor no quede cortado: el Portal
  // (radio 100) ocupa el cuadro central de 1/1.7 del lienzo.
  const raiz = new Container();
  app.stage.addChild(raiz);
  const ajustar = (l: number) => {
    raiz.position.set(l / 2, l / 2);
    raiz.scale.set(l / 1.7 / 200);
  };
  ajustar(lado);

  const brilloEn = (tint: number, tam: number, x = 0, y = 0) => {
    const s = new Sprite(brillo);
    s.anchor.set(0.5);
    s.tint = tint;
    s.blendMode = "add";
    s.position.set(x, y);
    s.width = s.height = tam;
    return s;
  };

  // ── Resplandor de fondo ──
  const halo = brilloEn(VIOLETA, 270);
  halo.alpha = 0.45;
  raiz.addChild(halo);

  // ── Remolino: base oscura y dos capas de espiral ──
  // Fondo oscuro del remolino, con el borde difuminado.
  const fondoRemolino = new Sprite(brillo);
  fondoRemolino.anchor.set(0.5);
  fondoRemolino.tint = 0x140c28;
  fondoRemolino.width = fondoRemolino.height = 175;
  fondoRemolino.alpha = 0.95;
  raiz.addChild(fondoRemolino);
  const remolinoA = new Sprite(espiralA);
  remolinoA.anchor.set(0.5);
  remolinoA.width = remolinoA.height = 170;
  remolinoA.tint = 0x9a6ae0;
  remolinoA.blendMode = "add";
  const remolinoB = new Sprite(espiralB);
  remolinoB.anchor.set(0.5);
  remolinoB.width = remolinoB.height = 160;
  remolinoB.tint = ORO;
  remolinoB.alpha = 0.45;
  remolinoB.blendMode = "add";
  raiz.addChild(remolinoA, remolinoB);

  // ── Polvo de luz que cae en espiral hacia el centro ──
  const polvo = Array.from({ length: 70 }, (_, i) => {
    const s = brilloEn(i % 3 === 0 ? ORO : 0xd6b8ff, 5);
    raiz.addChild(s);
    return { s, a: Math.random() * Math.PI * 2, r: 30 + Math.random() * 75, tam: 3 + Math.random() * 5 };
  });

  // ── Centro: una ventana al espacio, con estrellas y nebulosa que giran despacio ──
  const R_CENTRO = 46;
  const borde = brilloEn(0x9a6ae0, R_CENTRO * 2.9);
  borde.alpha = 0.6;
  raiz.addChild(borde);
  const espacio = new Container();
  const fondoEspacio = new Graphics().circle(0, 0, R_CENTRO).fill(0x03040c);
  espacio.addChild(fondoEspacio);
  const cielo = new Container();
  espacio.addChild(cielo);
  for (const [x, y, tam, tint, a] of [
    [-14, -10, 70, 0x5a3a9a, 0.55],
    [16, 14, 60, 0x2a4a8a, 0.5],
    [4, -22, 34, 0xb27fe8, 0.3],
  ] as const) {
    const n = brilloEn(tint, tam, x, y);
    n.alpha = a;
    cielo.addChild(n);
  }
  const estrellas = Array.from({ length: 70 }, () => {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * R_CENTRO;
    const grande = Math.random() < 0.08;
    const e = brilloEn(Math.random() < 0.25 ? 0xcfe0ff : 0xfff3dc, grande ? 6 : 1.6 + Math.random() * 2.2, Math.cos(a) * r, Math.sin(a) * r);
    cielo.addChild(e);
    return { e, base: grande ? 1 : 0.5 + Math.random() * 0.5, fase: Math.random() * 10, vel: 1 + Math.random() * 2 };
  });
  // Sombra hacia el borde: da la sensación de mirar a través de un agujero.
  const vineta = new Graphics();
  for (let k = 0; k < 8; k++) vineta.circle(0, 0, R_CENTRO - k * 1.6).stroke({ width: 1.8, color: 0x000000, alpha: 0.32 - k * 0.035 });
  espacio.addChild(vineta);
  const mascara = new Graphics().circle(0, 0, R_CENTRO).fill(0xffffff);
  espacio.addChild(mascara);
  espacio.mask = mascara;
  raiz.addChild(espacio);

  // ── Relámpagos (solo al ofrendar o con el Portal agitado) ──
  const rayos = new Graphics();
  rayos.blendMode = "add";
  raiz.addChild(rayos);

  // ── Animación ──
  let t = 0;
  let enOfrenda = false;
  let conAgitacion = false;
  let ritmo = 1; // velocidad actual, se acerca poco a poco a la buscada
  let oro = 0; // 0 = violeta, 1 = teñido de oro
  let proximoRayo = 0;
  let vidaRayo = 0;

  const mezclar = (a: number, b: number, k: number) => {
    const ca = [(a >> 16) & 255, (a >> 8) & 255, a & 255];
    const cb = [(b >> 16) & 255, (b >> 8) & 255, b & 255];
    return (Math.round(ca[0] + (cb[0] - ca[0]) * k) << 16) | (Math.round(ca[1] + (cb[1] - ca[1]) * k) << 8) | Math.round(ca[2] + (cb[2] - ca[2]) * k);
  };

  const dibujarRayo = () => {
    rayos.clear();
    const n = enOfrenda ? 2 + Math.floor(Math.random() * 2) : 1;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const puntos: number[] = [];
      const pasos = 7;
      for (let j = 0; j <= pasos; j++) {
        const r = R_CENTRO + ((96 - R_CENTRO) * j) / pasos;
        const desvio = j === 0 || j === pasos ? 0 : (Math.random() - 0.5) * 0.35;
        puntos.push(Math.cos(a + desvio) * r, Math.sin(a + desvio) * r);
      }
      const color = mezclar(0xe3ccff, 0xffe6a8, oro);
      rayos.poly(puntos, false).stroke({ width: 4, color, alpha: 0.25 });
      rayos.poly(puntos, false).stroke({ width: 1.2, color: 0xffffff, alpha: 0.9 });
    }
    vidaRayo = 0.12;
  };

  const mover = (dt: number) => {
    t += dt;
    ritmo += ((enOfrenda ? 7 : conAgitacion ? 2 : 1) - ritmo) * Math.min(1, dt * 2.5);
    oro += ((conAgitacion ? 1 : 0) - oro) * Math.min(1, dt * 1.5);
    const fuerza = (ritmo - 1) / 6; // 0 en calma, 1 ofrendando

    remolinoA.rotation += dt * 0.45 * ritmo;
    remolinoB.rotation -= dt * 0.7 * ritmo;
    remolinoA.tint = mezclar(0x9a6ae0, 0xc89a58, oro * 0.6);
    remolinoB.alpha = 0.4 + 0.25 * oro + 0.2 * fuerza;
    const latido = 0.5 + 0.5 * Math.sin(t * (2 + 4 * fuerza));
    halo.tint = mezclar(VIOLETA, ORO, oro * 0.7);
    halo.alpha = 0.4 + 0.12 * latido + 0.35 * fuerza;
    halo.width = halo.height = 270 * (1 + 0.06 * latido + 0.15 * fuerza);
    borde.alpha = 0.45 + 0.2 * latido + 0.3 * fuerza;
    borde.tint = mezclar(0x9a6ae0, ORO, oro * 0.7);
    cielo.rotation += dt * 0.03 * ritmo;
    for (const e of estrellas) e.e.alpha = e.base * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * e.vel + e.fase)));

    for (const p of polvo) {
      p.r -= dt * (10 + 40 * fuerza) * (60 / (p.r + 20));
      p.a += dt * (0.6 + 2.5 * fuerza) * (90 / (p.r + 25));
      if (p.r < R_CENTRO) {
        p.r = 95 + Math.random() * 15;
        p.a = Math.random() * Math.PI * 2;
      }
      p.s.position.set(Math.cos(p.a) * p.r, Math.sin(p.a) * p.r);
      const k = Math.min(1, (p.r - R_CENTRO) / 16) * Math.min(1, (110 - p.r) / 20);
      p.s.alpha = k * (0.55 + 0.4 * fuerza);
      p.s.width = p.s.height = p.tam * (0.6 + 0.4 * (p.r / 100));
    }

    if (vidaRayo > 0) {
      vidaRayo -= dt;
      rayos.alpha = Math.max(0, vidaRayo / 0.12);
      if (vidaRayo <= 0) rayos.clear();
    }
    proximoRayo -= dt;
    if ((enOfrenda || conAgitacion) && proximoRayo <= 0) {
      dibujarRayo();
      proximoRayo = enOfrenda ? 0.12 + Math.random() * 0.25 : 1.5 + Math.random() * 2.5;
    }
  };

  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  app.ticker.add((tk) => mover(Math.min(tk.deltaMS / 1000, 0.1)));
  mover(0);
  if (quieto) app.ticker.stop();
  app.render();

  return {
    activo(si) {
      enOfrenda = si;
    },
    agitado(si) {
      conAgitacion = si;
    },
    visible(si) {
      if (quieto) return;
      if (si) app.ticker.start();
      else app.ticker.stop();
    },
    redimensionar(l) {
      app.renderer.resize(l, l);
      ajustar(l);
      app.render();
    },
    destruir() {
      app.destroy({ removeView: true }, { children: true, texture: false });
      brillo.destroy(true);
      espiralA.destroy(true);
      espiralB.destroy(true);
    },
  };
}
