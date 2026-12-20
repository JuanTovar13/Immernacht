import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { INFO_RAREZA, INFO_TIPO, type EstiloMarco, type Objeto, type Rareza, type TipoObjeto } from "../../game/objetos";
import { Avatar } from "./piezas";
import { Dado } from "../digital/Dice";

/** Símbolo de cada tipo en el marcador que se ve mientras falta la imagen. */
const SIMBOLO: Record<TipoObjeto, string> = { icono: "☾", emote: "✦", marco: "◯", dado: "⚄", tarjeta: "▭", tablero: "▦", fichas: "♟" };

/**
 * Imagen de un objeto del Altar (public/altar/…). Si todavía no existe (falta el arte), un
 * marcador con el símbolo del tipo y el color de la rareza, para que la colección se pueda usar.
 */
export function ImagenObjeto({
  src,
  nombre,
  rareza,
  tipo,
  tam,
  redondo = false,
  estilo,
}: {
  src: string;
  nombre: string;
  rareza: Rareza;
  tipo: TipoObjeto;
  tam: number;
  redondo?: boolean;
  estilo?: CSSProperties;
}) {
  const [rota, setRota] = useState<string | null>(null);
  const forma = redondo ? "rounded-full" : "rounded-md";
  if (rota !== src) {
    return <img src={src} alt={nombre} draggable={false} className={`shrink-0 object-contain ${forma}`} style={{ width: tam, height: tam, ...estilo }} onError={() => setRota(src)} />;
  }
  const r = INFO_RAREZA[rareza];
  return (
    <div
      role="img"
      aria-label={`${nombre} (imagen pendiente)`}
      title={`${INFO_TIPO[tipo].nombre}: falta la imagen`}
      className={`flex shrink-0 items-center justify-center border ${forma}`}
      style={{
        width: tam,
        height: tam,
        borderColor: `color-mix(in srgb, ${r.color} 60%, transparent)`,
        borderStyle: "dashed",
        background: `radial-gradient(circle at 50% 35%, color-mix(in srgb, ${r.color} 35%, #120d22), #0b0918)`,
        color: r.claro,
        fontSize: tam * 0.42,
        ...estilo,
      }}
    >
      {SIMBOLO[tipo]}
    </div>
  );
}

/** Borde de la tarjeta de un jugador en la sala de espera (épico): colores que giran y un brillo. */
export function BordeTarjeta({ estilo, children, className = "", redondeo = 6 }: { estilo: EstiloMarco; children: ReactNode; className?: string; redondeo?: number }) {
  const { colores, brillo, giro } = estilo;
  return (
    <div
      className={`relative overflow-hidden p-[2px] ${className}`}
      style={{ borderRadius: redondeo, boxShadow: brillo ? `0 0 14px color-mix(in srgb, ${colores[0]} 55%, transparent)` : undefined }}
    >
      <div
        className={`absolute left-1/2 top-1/2 aspect-square w-[160%] -translate-x-1/2 -translate-y-1/2${giro ? " marco-giro" : ""}`}
        style={{ background: `conic-gradient(${[...colores, colores[0]].join(", ")})` }}
      />
      <div className="relative h-full w-full" style={{ borderRadius: redondeo - 2, background: "var(--color-panel)" }}>
        {children}
      </div>
    </div>
  );
}

/** Lo que se ve de cada objeto en la colección y al revelarlo. */
export function VistaObjeto({ o, tam = 56 }: { o: Objeto; tam?: number }) {
  switch (o.tipo) {
    case "marco": {
      // Con arte propio, el borde crece para que la foto de su hueco mida al menos
      // el 80 % de una foto de perfil normal del mismo tamaño.
      const hueco = o.marco.imagen?.hueco;
      const lado = hueco ? Math.round((tam * 0.8) / hueco) : tam;
      return <Avatar foto={null} nombre={o.nombre} tam={lado} marco={o.id} />;
    }
    case "icono":
      return <ImagenObjeto src={o.imagen} nombre={o.nombre} rareza={o.rareza} tipo={o.tipo} tam={tam} redondo />;
    case "emote":
    case "fichas":
      return <ImagenObjeto src={o.imagen} nombre={o.nombre} rareza={o.rareza} tipo={o.tipo} tam={tam} />;
    case "tablero":
      return (
        <ImagenObjeto
          src={o.tablero.imagen}
          nombre={o.nombre}
          rareza={o.rareza}
          tipo={o.tipo}
          tam={tam}
          estilo={{ outline: `3px solid ${o.tablero.marco}`, outlineOffset: -3, backgroundColor: o.tablero.pista }}
        />
      );
    case "dado":
      return (
        <div style={{ width: tam * 0.85 }}>
          <Dado valor={5} efectivo={5} usado={false} tirada={0} color="#c9b27a" compacto estilo={o.dado} />
        </div>
      );
    case "tarjeta":
      return (
        <BordeTarjeta estilo={o.tarjeta} className="shrink-0" redondeo={5}>
          <div className="flex items-center justify-center gap-1 px-1" style={{ width: tam * 1.1, height: tam * 0.7 }}>
            <Avatar foto={null} nombre={o.nombre} tam={tam * 0.36} />
            <div className="flex flex-col gap-1">
              <span className="block h-1 w-5 rounded-full bg-white/40" />
              <span className="block h-1 w-3 rounded-full bg-white/20" />
            </div>
          </div>
        </BordeTarjeta>
      );
  }
}

/**
 * Las imágenes de esa lista que ya cargaron bien (las que faltan, porque aún no hay arte, se
 * quedan fuera): así un aspecto sin imagen no deja una ficha o un tablero vacíos.
 */
export function useImagenesListas(srcs: (string | null | undefined)[]): Set<string> {
  const clave = srcs.filter(Boolean).sort().join("|");
  const [listas, setListas] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    let vivo = true;
    for (const src of clave ? clave.split("|") : []) {
      const img = new Image();
      img.onload = () => vivo && setListas((s) => (s.has(src) ? s : new Set(s).add(src)));
      img.src = src;
    }
    return () => {
      vivo = false;
    };
  }, [clave]);
  return listas;
}
