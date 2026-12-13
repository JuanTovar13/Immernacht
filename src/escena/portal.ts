/**
 * El Portal del Altar del Eclipse en WebGL: un remolino violeta y dorado en dos capas que
 * giran a distinto ritmo, polvo de luz que el Portal va tragando en espiral, el eclipse del
 * centro con su corona, el anillo de runas que se encienden una tras otra, tres esquirlas en
 * órbita y, mientras se ofrenda, relámpagos entre el anillo y el eclipse.
 *
 * Todo se dibuja en unidades de un cuadro de 200×200 centrado (radio 100, como el dibujo SVG
 * de antes) y se escala al tamaño del hueco.
 */
import { Application, Container, Graphics, GraphicsPath, Sprite, Texture } from "pixi.js";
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

/** Runas del anillo (las mismas del dibujo SVG), en el cuadro de 200×200. */
export const RUNAS_PORTAL = [
  "M100 8 L100 20 M95 11 L105 17",
  "M95 9 L100 19 L105 9",
  "M96 9 L104 9 L96 19 L104 19",
  "M100 8 L100 20 M100 12 L105 9 M100 12 L95 9",
  "M95 9 L105 19 M105 9 L95 19",
  "M100 8 L95 14 L100 20 L105 14 Z",
  "M96 8 L96 20 M96 14 L104 9 M96 14 L104 19",
  "M95 19 L100 8 L105 19 M97 15 L103 15",
];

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
  remolinoA.width = remolinoA.height = 140;
  remolinoA.tint = 0x9a6ae0;
  remolinoA.blendMode = "add";
  const remolinoB = new Sprite(espiralB);
  remolinoB.anchor.set(0.5);
  remolinoB.width = remolinoB.height = 132;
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

  // ── Eclipse del centro ──
  const corona = brilloEn(ORO, 95);
  corona.alpha = 0.7;
  const eclipse = new Graphics();
  eclipse.circle(0, 0, 24).fill(0x05070f);
  eclipse.circle(-4, -5, 17).fill({ color: 0x1c2140, alpha: 0.55 });
  eclipse.circle(0, 0, 24).stroke({ width: 1.6, color: ORO, alpha: 0.85 });
  // Media luna de luz que se desliza por el borde del eclipse.
  const luna = new Graphics().arc(0, 0, 25.5, -1.2, 1.2).stroke({ width: 2.4, color: 0xffe6a8 });
  luna.blendMode = "add";
  raiz.addChild(corona, eclipse, luna);

  // ── Relámpagos (solo al ofrendar o con el Portal agitado) ──
  const rayos = new Graphics();
  rayos.blendMode = "add";
  raiz.addChild(rayos);

  // ── Anillo de runas ──
  const anillo = new Container();
  raiz.addChild(anillo);
  const aros = new Graphics();
  aros.circle(0, 0, 96).stroke({ width: 0.9, color: ORO, alpha: 0.45 });
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    aros.circle(Math.cos(a) * 84, Math.sin(a) * 84, 0.7).fill({ color: VIOLETA, alpha: 0.6 });
  }
  anillo.addChild(aros);
  const runas = RUNAS_PORTAL.map((d, i) => {
    const c = new Container();
    c.rotation = (i / RUNAS_PORTAL.length) * Math.PI * 2;
    const g = new Graphics().path(new GraphicsPath(d)).stroke({ width: 1.3, color: ORO, cap: "round", join: "round" });
    g.position.set(-100, -100);
    const luz = brilloEn(ORO, 26, 0, -86);
    c.addChild(luz, g);
    anillo.addChild(c);
    return { g, luz };
  });

  // ── Esquirlas en órbita ──
  const orbita = new Container();
  raiz.addChild(orbita);
  const esquirlas = [0, 1, 2].map((i) => {
    const c = new Container();
    const a = (i / 3) * Math.PI * 2;
    c.position.set(Math.cos(a) * 88, Math.sin(a) * 88);
    c.rotation = a + Math.PI / 2;
    const luz = brilloEn(VIOLETA, 34);
    const joya = new Graphics().poly([0, -9, 5, -2, 0, 9, -5, -2]).fill(0xe3ccff);
    joya.poly([0, -9, 5, -2, 0, -1]).fill({ color: 0xffffff, alpha: 0.7 });
    c.addChild(luz, joya);
    orbita.addChild(c);
    return { c, luz, joya };
  });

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
        const r = 26 + ((92 - 26) * j) / pasos;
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
    corona.alpha = 0.55 + 0.25 * latido + 0.3 * fuerza;
    luna.rotation = t * 0.5 * ritmo;

    for (const p of polvo) {
      p.r -= dt * (10 + 40 * fuerza) * (60 / (p.r + 20));
      p.a += dt * (0.6 + 2.5 * fuerza) * (90 / (p.r + 25));
      if (p.r < 24) {
        p.r = 95 + Math.random() * 15;
        p.a = Math.random() * Math.PI * 2;
      }
      p.s.position.set(Math.cos(p.a) * p.r, Math.sin(p.a) * p.r);
      const k = Math.min(1, (p.r - 24) / 20) * Math.min(1, (110 - p.r) / 20);
      p.s.alpha = k * (0.55 + 0.4 * fuerza);
      p.s.width = p.s.height = p.tam * (0.6 + 0.4 * (p.r / 100));
    }

    anillo.rotation -= dt * 0.08 * ritmo;
    runas.forEach((r, i) => {
      // Una ola de luz recorre las runas, más rápida al ofrendar.
      const ola = Math.pow(0.5 + 0.5 * Math.sin(t * (1.2 + 3 * fuerza) - i * 0.8), 4);
      r.luz.alpha = 0.15 + 0.85 * ola;
      r.g.alpha = 0.6 + 0.4 * ola;
    });

    orbita.rotation += dt * 0.32 * ritmo;
    esquirlas.forEach((e, i) => {
      const u = t * 2 + i * 2.1;
      e.joya.y = Math.sin(u) * 2;
      e.luz.alpha = 0.55 + 0.35 * Math.sin(u * 1.3);
      e.luz.tint = mezclar(VIOLETA, ORO, oro);
    });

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
