/**
 * Los cuatro héroes que cruzan el Santuario, dibujados con la tarjeta gráfica. Cada silueta
 * tiene dos capas: debajo, todas sus piezas trazadas en el color de la raza (el contorno de
 * luz) y encima, las mismas piezas rellenas de oscuro, que tapan el trazo por dentro. Así el
 * brillo queda solo en el borde exterior, sin filtros.
 */
import { Container, Graphics, GraphicsPath, Sprite, type Texture } from "pixi.js";
import type { RazaId } from "../game/types";

const PASO = 0.65; // segundos por zancada
const CUERPO = 0x0c1022;
const GRADO = Math.PI / 180;

type Animacion = "piernaA" | "piernaB" | "brazo" | "capa" | "tunica" | "orbe";
interface Pieza {
  d?: string;
  rect?: [number, number, number, number, number];
  circulo?: [number, number, number];
  /** Solo trazo (espada, arco, astas…), con su grosor. */
  linea?: number;
  color?: number | "raza";
  alfa?: number;
  /** Si su borde brilla con el color de la raza (por defecto, las piezas del cuerpo). */
  contorno?: boolean;
  pivote?: [number, number];
  anim?: Animacion;
  giro?: number;
}

const pierna = (x: number, cadera: number, ancho: number, anim: "piernaA" | "piernaB", giro: number): Pieza => ({
  rect: [x - ancho / 2, cadera - 0.5, ancho, 40 - cadera + 0.5, ancho / 2],
  pivote: [x, cadera],
  anim,
  giro,
});
const brazo = (x: number, hombro: number, largo: number, giro: number): Pieza => ({
  rect: [x - 1.1, hombro, 2.2, largo, 1.1],
  pivote: [x, hombro + 0.5],
  anim: "brazo",
  giro,
});

const PIEZAS: Record<RazaId, Pieza[]> = {
  humanos: [
    { d: "M9 11 Q4 19 4.5 28 L9.5 26 Z", pivote: [9, 11], anim: "capa" },
    pierna(10.2, 25, 2.8, "piernaA", 24),
    pierna(13.8, 25, 2.8, "piernaB", 24),
    { circulo: [8.6, 18, 3.6] },
    { circulo: [8.6, 18, 1], color: "raza", alfa: 0.75, contorno: false },
    { d: "M8.5 10.5 L15.5 10.5 L16.5 25.5 L7.5 25.5 Z" },
    { d: "M15.5 21 L19 29", linea: 0.9, color: 0x9aa3c7, contorno: false },
    brazo(15, 11, 10, 20),
    { circulo: [12, 7, 3.3] },
    { d: "M8.6 7.2 Q12 2 15.4 7.2 L15 8.6 L9 8.6 Z" },
    { d: "M12 3.6 Q9 0.5 6.5 2.5", linea: 1.1, color: "raza", alfa: 0.9, contorno: false },
  ],
  elfos: [
    { d: "M7 6 Q2.5 16 7.5 28", linea: 0.9, color: 0x5c4a30, contorno: false },
    { d: "M7 6 L7.5 28", linea: 0.3, color: "raza", alfa: 0.7, contorno: false },
    { d: "M9.5 9.5 Q5.5 20 6.5 30 L10 28 Z", pivote: [9.5, 9.5], anim: "capa" },
    pierna(10.6, 26, 2.3, "piernaA", 26),
    pierna(13.4, 26, 2.3, "piernaB", 26),
    { d: "M9.6 9.5 L14.4 9.5 L15.6 26.5 L8.4 26.5 Z" },
    brazo(14, 10, 10.5, 20),
    { circulo: [12, 6, 2.8] },
    { d: "M9.2 6.5 Q10 0 16.5 2.5 Q14 3.5 14.8 7 Z" },
    { d: "M14.4 6 L17.6 4.6 L14.8 7.4 Z" },
  ],
  enanos: [
    { d: "M16.5 22 L9 9", linea: 1.1, color: 0x4a3520, contorno: false },
    { d: "M9.6 10 Q6 6.5 7.5 3.5 Q10.5 6 11.6 8.8 Z", color: 0x8c93b0, alfa: 0.9, contorno: false },
    pierna(9.6, 31, 3.2, "piernaA", 20),
    pierna(14.4, 31, 3.2, "piernaB", 20),
    { d: "M6.5 17.5 L17.5 17.5 L18.5 31.5 L5.5 31.5 Z" },
    { d: "M5.8 26 L18.2 26", linea: 1, color: "raza", alfa: 0.6, contorno: false },
    brazo(17.2, 18, 8, 8),
    { circulo: [12, 14.5, 3.5] },
    { d: "M8.6 15 Q12 25 15.4 15 Z", color: 0x1f2440 },
    { d: "M8.3 14 Q12 9.2 15.7 14 Z" },
    { d: "M8.6 12.6 Q5.2 11.5 5.6 8.2 Q7.2 10.6 9.4 11.4 Z", color: 0xc9bfa4, alfa: 0.9, contorno: false },
    { d: "M15.4 12.6 Q18.8 11.5 18.4 8.2 Q16.8 10.6 14.6 11.4 Z", color: 0xc9bfa4, alfa: 0.9, contorno: false },
  ],
  nomuertos: [
    { d: "M18 7 L17 39", linea: 0.9, color: 0x3a3048, contorno: false },
    { d: "M8.6 9.5 L15.4 9.5 L17.4 33 L15.8 31 L14.2 35 L12.4 31.5 L10.6 35 L8.8 31 L6.8 33.5 Z", pivote: [12, 10], anim: "tunica" },
    { d: "M15.2 12 Q17.5 15 17.6 18", linea: 2.2, color: CUERPO },
    { d: "M8.2 10 Q12 -1 15.8 10 L14.6 11.5 L9.4 11.5 Z" },
    { circulo: [11, 7.6, 0.55], color: "raza", contorno: false },
    { circulo: [13.2, 7.6, 0.55], color: "raza", contorno: false },
    { circulo: [18, 6, 1.7], color: "raza", contorno: false, pivote: [18, 6], anim: "orbe" },
  ],
};

function trazar(g: Graphics, p: Pieza) {
  if (p.d) g.path(new GraphicsPath(p.d));
  else if (p.rect) g.roundRect(...p.rect);
  else if (p.circulo) g.circle(...p.circulo);
}

interface ParteViva {
  g: Graphics;
  pieza: Pieza;
}

export interface Caminante {
  vista: Container;
  /** Avanza la animación: `t` en segundos desde que empezó. */
  mover(t: number): void;
}

/** Un héroe: `escala` en píxeles por unidad del dibujo (40 unidades de alto). */
export function crearCaminante(raza: RazaId, color: number, fase: number, escala: number, brillo: Texture): Caminante {
  const vista = new Container();
  const cuerpo = new Container();
  cuerpo.pivot.set(12, 40);
  cuerpo.scale.set(escala);

  // Sombra en el suelo y halo del color de la raza (los dos con la textura de brillo).
  const sombra = new Sprite(brillo);
  sombra.anchor.set(0.5);
  sombra.tint = 0x000000;
  sombra.alpha = 0.75;
  sombra.width = 13 * escala;
  sombra.height = 2.6 * escala;
  sombra.x = -1.5 * escala;
  const halo = new Sprite(brillo);
  halo.anchor.set(0.5);
  halo.tint = color;
  halo.alpha = 0.22;
  halo.blendMode = "add";
  halo.width = 26 * escala;
  halo.height = 34 * escala;
  halo.y = -20 * escala;
  vista.addChild(sombra, halo, cuerpo);

  const contorno = new Container();
  const relleno = new Container();
  cuerpo.addChild(contorno, relleno);
  const vivas: ParteViva[] = [];
  let orbe: Sprite | null = null;

  for (const pieza of PIEZAS[raza]) {
    const capas: Container[] = [];
    if (pieza.contorno !== false) capas.push(contorno);
    capas.push(relleno);
    for (const capa of capas) {
      const g = new Graphics();
      trazar(g, pieza);
      if (capa === contorno) {
        g.stroke({ width: 1.15, color, alpha: 0.9, join: "round" });
      } else if (pieza.linea) {
        g.stroke({ width: pieza.linea, color: pieza.color === "raza" ? color : (pieza.color ?? CUERPO), alpha: pieza.alfa ?? 1, cap: "round" });
      } else {
        g.fill({ color: pieza.color === "raza" ? color : (pieza.color ?? CUERPO), alpha: pieza.alfa ?? 1 });
      }
      if (pieza.pivote) {
        g.pivot.set(...pieza.pivote);
        g.position.set(...pieza.pivote);
      }
      capa.addChild(g);
      if (pieza.anim) vivas.push({ g, pieza });
    }
    if (pieza.anim === "orbe") {
      orbe = new Sprite(brillo);
      orbe.anchor.set(0.5);
      orbe.tint = color;
      orbe.blendMode = "add";
      orbe.position.set(18, 6);
      orbe.width = orbe.height = 9;
      relleno.addChild(orbe);
    }
  }

  const flota = raza === "nomuertos";
  return {
    vista,
    mover(t) {
      const ciclo = ((t + fase) / PASO) * Math.PI * 2;
      const lento = ((t + fase) / (PASO * 2)) * Math.PI * 2;
      if (flota) {
        const ola = (t / 2.4) * Math.PI * 2;
        cuerpo.y = -1.6 * escala * (0.5 - 0.5 * Math.cos(ola));
        sombra.scale.x = (13 * escala * (1 - 0.15 * (0.5 - 0.5 * Math.cos(ola)))) / sombra.texture.width;
        for (const { g, pieza } of vivas) {
          if (pieza.anim === "tunica") g.skew.x = 0.05 * Math.sin(ola);
          if (pieza.anim === "orbe") g.scale.set(1 + 0.12 * Math.sin(ola * 2));
        }
        if (orbe) orbe.alpha = 0.55 + 0.35 * Math.sin(ola * 2);
        return;
      }
      cuerpo.y = -0.9 * escala * (0.5 - 0.5 * Math.cos(ciclo * 2));
      for (const { g, pieza } of vivas) {
        const giro = (pieza.giro ?? 0) * GRADO;
        if (pieza.anim === "piernaA") g.rotation = -giro * Math.cos(ciclo);
        else if (pieza.anim === "piernaB") g.rotation = giro * Math.cos(ciclo);
        else if (pieza.anim === "brazo") g.rotation = giro * Math.cos(ciclo);
        else if (pieza.anim === "capa") {
          g.rotation = 0.1 * (0.5 - 0.5 * Math.cos(lento));
          g.scale.x = 1 + 0.12 * (0.5 - 0.5 * Math.cos(lento));
        }
      }
    },
  };
}
