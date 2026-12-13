/**
 * Texturas del valle, pintadas una vez con el lienzo 2D del navegador y subidas a la tarjeta
 * gráfica: brillos suaves, llamas, bruma, rayos de luz y el cielo. Así no hace falta ninguna
 * imagen descargada y todo lo que brilla se dibuja con mezcla aditiva sin filtros.
 */
import { Texture } from "pixi.js";

function lienzo(ancho: number, alto: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(ancho));
  c.height = Math.max(1, Math.round(alto));
  return [c, c.getContext("2d")!] as const;
}

/** Círculo de luz blanco que se apaga suavemente hacia el borde (se tiñe con `tint`). */
export function texturaBrillo(tam = 128): Texture {
  const [c, g] = lienzo(tam, tam);
  const r = tam / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.18, "rgba(255,255,255,0.75)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.25)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, tam, tam);
  return Texture.from(c);
}

/** Lengua de fuego: gota alargada, brillante abajo y que se afina hacia la punta. */
export function texturaLlama(): Texture {
  const [c, g] = lienzo(64, 128);
  g.save();
  g.beginPath();
  g.moveTo(32, 2);
  g.bezierCurveTo(44, 40, 62, 70, 58, 96);
  g.bezierCurveTo(54, 122, 10, 122, 6, 96);
  g.bezierCurveTo(2, 70, 20, 40, 32, 2);
  g.closePath();
  g.clip();
  const grad = g.createRadialGradient(32, 98, 2, 32, 86, 70);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.8)");
  grad.addColorStop(0.75, "rgba(255,255,255,0.25)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 128);
  g.restore();
  return Texture.from(c);
}

/** Banco de bruma: elipse ancha y difusa. */
export function texturaNiebla(): Texture {
  const [c, g] = lienzo(256, 64);
  g.translate(128, 32);
  g.scale(4, 1);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 32);
  grad.addColorStop(0, "rgba(255,255,255,0.9)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(-32, -32, 64, 64);
  return Texture.from(c);
}

/** Rayo de luz: franja vertical que se desvanece hacia abajo y hacia los lados. */
export function texturaRayo(): Texture {
  const [c, g] = lienzo(32, 256);
  const lados = g.createLinearGradient(0, 0, 32, 0);
  lados.addColorStop(0, "rgba(255,255,255,0)");
  lados.addColorStop(0.5, "rgba(255,255,255,1)");
  lados.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = lados;
  g.fillRect(0, 0, 32, 256);
  g.globalCompositeOperation = "destination-in";
  const largo = g.createLinearGradient(0, 0, 0, 256);
  largo.addColorStop(0, "rgba(0,0,0,1)");
  largo.addColorStop(0.6, "rgba(0,0,0,0.35)");
  largo.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = largo;
  g.fillRect(0, 0, 32, 256);
  return Texture.from(c);
}

/** Banda vertical de color (para el suelo y otros degradados que se estiran). */
export function texturaDegradado(paradas: [number, string][]): Texture {
  const [c, g] = lienzo(4, 128);
  const grad = g.createLinearGradient(0, 0, 0, 128);
  for (const [p, color] of paradas) grad.addColorStop(p, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  return Texture.from(c);
}

/**
 * El cielo de todo el valle, de izquierda a derecha: violeta sobre el Altar, azul marino sobre
 * el Santuario y azul frío sobre la Bóveda. `centro(p)` da la x (en el lienzo) del centro de
 * cada región: p = -1 el Altar, 0 el Santuario y 1 la Bóveda.
 */
export function texturaCielo(ancho: number, alto: number, centro: (p: number) => number, radio: number): Texture {
  const escala = 0.5; // a media resolución: el cielo es todo degradados suaves
  const [c, g] = lienzo(ancho * escala, alto * escala);
  g.scale(escala, escala);
  const base = g.createLinearGradient(0, 0, 0, alto);
  base.addColorStop(0, "#121731");
  base.addColorStop(0.45, "#0c1023");
  base.addColorStop(0.75, "#0a0d18");
  base.addColorStop(1, "#050710");
  g.fillStyle = base;
  g.fillRect(0, 0, ancho, alto);

  const mancha = (x: number, y: number, r: number, color: string, alfa: number) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color.replace("A", String(alfa)));
    grad.addColorStop(0.45, color.replace("A", String(alfa * 0.45)));
    grad.addColorStop(1, color.replace("A", "0"));
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  mancha(centro(0), alto * 0.15, radio * 1.6, "rgba(30,38,80,A)", 0.9);
  mancha(centro(-1.1), alto * 0.3, radio, "rgba(84,52,150,A)", 0.55);
  mancha(centro(-1.25), alto * 0.5, radio * 0.6, "rgba(232,196,104,A)", 0.08);
  mancha(centro(1.1), alto * 0.2, radio, "rgba(24,80,128,A)", 0.55);
  // Resplandor tenue sobre el horizonte, donde la luz del valle toca la bruma.
  const horizonte = g.createLinearGradient(0, alto * 0.45, 0, alto * 0.75);
  horizonte.addColorStop(0, "rgba(120,110,170,0)");
  horizonte.addColorStop(0.6, "rgba(120,110,170,0.07)");
  horizonte.addColorStop(1, "rgba(120,110,170,0)");
  g.fillStyle = horizonte;
  g.fillRect(0, alto * 0.45, ancho, alto * 0.3);
  return Texture.from(c);
}
