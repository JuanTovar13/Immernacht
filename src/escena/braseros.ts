/**
 * Brasero del Santuario en la tarjeta gráfica: pedestal y columna de piedra, cuenco de
 * bronce con el borde encendido, fuego en tres capas con mezcla aditiva, brasas que suben
 * y la luz que deja en el suelo y alrededor.
 */
import { Container, Graphics, GraphicsPath, Sprite, type Texture } from "pixi.js";

interface Brasa {
  s: Sprite;
  vida: number;
  dura: number;
  vx: number;
  vy: number;
}

export interface Brasero {
  vista: Container;
  mover(t: number, dt: number): void;
}

/** El dibujo mide 40×80 unidades con la base en (20, 79); `escala` en píxeles por unidad. */
export function crearBrasero(escala: number, desfase: number, tex: { brillo: Texture; llama: Texture }): Brasero {
  const vista = new Container();
  const dibujo = new Container();
  dibujo.pivot.set(20, 79);
  dibujo.scale.set(escala);
  vista.addChild(dibujo);

  // Luz alrededor y en el suelo (debajo del brasero).
  const halo = new Sprite(tex.brillo);
  halo.anchor.set(0.5);
  halo.tint = 0xe8a048;
  halo.blendMode = "add";
  halo.position.set(20, 30);
  halo.width = halo.height = 150;
  const suelo = new Sprite(tex.brillo);
  suelo.anchor.set(0.5);
  suelo.tint = 0xe8aa50;
  suelo.blendMode = "add";
  suelo.position.set(20, 79);
  suelo.width = 60;
  suelo.height = 8;
  dibujo.addChild(halo, suelo);

  const g = new Graphics();
  // Pedestal
  g.poly([9, 79, 31, 79, 29, 72, 11, 72]).fill(0x0e1122);
  g.poly([20, 79, 31, 79, 29, 72, 20, 72]).fill({ color: 0x05070f, alpha: 0.6 });
  g.moveTo(11, 72).lineTo(29, 72).stroke({ width: 0.6, color: 0xe8c468, alpha: 0.35 });
  // Columna: banda clara al centro-izquierda y sombra a la derecha (volumen de cilindro)
  g.rect(16, 47, 8, 25).fill(0x141834);
  g.rect(17.2, 47, 2.4, 25).fill({ color: 0x262c52, alpha: 0.9 });
  g.rect(21.5, 47, 2.5, 25).fill({ color: 0x05070f, alpha: 0.7 });
  g.moveTo(17.4, 47).lineTo(17.4, 72).stroke({ width: 0.5, color: 0xffc878, alpha: 0.22 });
  // Anillos de bronce
  for (const y of [50, 66]) {
    g.roundRect(15, y, 10, 2, 0.6).fill(0x6e4b22);
    g.rect(15.5, y + 0.2, 3, 0.7).fill({ color: 0xc89a58, alpha: 0.8 });
  }
  // Cuenco de bronce con brillo a la izquierda y sombra a la derecha
  g.path(new GraphicsPath("M6 37 Q8 47 20 48 Q32 47 34 37 Z")).fill(0x5a3d1c);
  g.path(new GraphicsPath("M9 38.5 Q11 45 17 46.5 Q13 43 12.5 38.5 Z")).fill({ color: 0xc89a58, alpha: 0.55 });
  g.path(new GraphicsPath("M24 46.5 Q31 45 33 38 L34 37 Q32 47 20 48 Z")).fill({ color: 0x0b0704, alpha: 0.6 });
  g.path(new GraphicsPath("M8 41 Q20 45 32 41")).stroke({ width: 0.6, color: 0x000000, alpha: 0.35 });
  dibujo.addChild(g);

  // Brasas al rojo dentro del cuenco y su borde encendido.
  const ascuas = new Graphics();
  ascuas.ellipse(20, 37, 14, 2.6).fill(0x7a2a10);
  ascuas.ellipse(20, 36.8, 10, 1.7).fill(0xe8823a);
  ascuas.ellipse(20, 36.6, 5, 0.9).fill(0xffe2a0);
  ascuas.path(new GraphicsPath("M6 37 Q20 34 34 37")).stroke({ width: 0.7, color: 0xffd58a, alpha: 0.85 });
  ascuas.path(new GraphicsPath("M6 37 Q20 40 34 37")).stroke({ width: 0.6, color: 0xb8792e });
  dibujo.addChild(ascuas);

  // Fuego: tres capas (exterior, centro y núcleo) que se mueven a destiempo.
  const capas = [
    { tint: 0xff6a2a, ancho: 24, alto: 34, alfa: 0.85, vel: 1.3 },
    { tint: 0xf2c94c, ancho: 16, alto: 25, alfa: 0.95, vel: 1.7 },
    { tint: 0xfff4d6, ancho: 8, alto: 13, alfa: 1, vel: 2.3 },
  ].map((c) => {
    const s = new Sprite(tex.llama);
    s.anchor.set(0.5, 0.95);
    s.tint = c.tint;
    s.alpha = c.alfa;
    s.blendMode = "add";
    s.position.set(20, 38);
    s.width = c.ancho;
    s.height = c.alto;
    dibujo.addChild(s);
    return { s, ...c, sx: s.scale.x, sy: s.scale.y };
  });

  // Brasas que suben.
  const brasas: Brasa[] = Array.from({ length: 10 }, (_, i) => {
    const s = new Sprite(tex.brillo);
    s.anchor.set(0.5);
    s.tint = 0xffc070;
    s.blendMode = "add";
    s.alpha = 0;
    dibujo.addChild(s);
    return { s, vida: -i * 0.3, dura: 0, vx: 0, vy: 0 };
  });
  const nacer = (b: Brasa) => {
    b.vida = 0;
    b.dura = 1.6 + Math.random() * 1.6;
    b.vx = (Math.random() - 0.5) * 9;
    b.vy = -(14 + Math.random() * 16);
    b.s.position.set(20 + (Math.random() - 0.5) * 9, 34);
    b.s.width = b.s.height = 2.2 + Math.random() * 2;
  };

  return {
    vista,
    mover(t, dt) {
      const u = t + desfase;
      // Parpadeo con varias ondas sumadas: no se repite de forma evidente.
      const parpadeo = (v: number) => Math.sin(u * 7.1 * v) * 0.5 + Math.sin(u * 12.7 * v + 1.3) * 0.3 + Math.sin(u * 3.3 * v + 2.1) * 0.2;
      for (const c of capas) {
        const p = parpadeo(c.vel / 1.5);
        c.s.scale.set(c.sx * (1 - 0.08 * p), c.sy * (1 + 0.16 * p));
        c.s.skew.x = 0.08 * Math.sin(u * 2.9 * c.vel);
        c.s.alpha = c.alfa * (0.88 + 0.12 * p);
      }
      const luz = 0.5 + 0.5 * parpadeo(0.6);
      halo.alpha = 0.32 + 0.12 * luz;
      halo.scale.set((150 / tex.brillo.width) * (1 + 0.05 * luz));
      suelo.alpha = 0.45 + 0.2 * luz;
      for (const b of brasas) {
        b.vida += dt;
        if (b.vida < 0) continue;
        if (b.vida >= b.dura) nacer(b);
        const k = b.vida / b.dura;
        b.s.x += b.vx * dt;
        b.s.y += b.vy * dt;
        b.vx += Math.sin(u * 3 + b.dura * 10) * 6 * dt;
        b.s.alpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      }
    },
  };
}
