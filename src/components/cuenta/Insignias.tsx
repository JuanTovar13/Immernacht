/* Insignias de los logros, el ícono de las Esquirlas Lunares y la vitrina de un perfil. */
import { LOGRO_POR_ID, type DefLogro, type LogroMostrado } from "../../game/logros";

/** Color de la insignia: por dificultad, o azul arcano en los incrementales. */
export function colorLogro(l: DefLogro): string {
  if (l.base !== undefined) return "#86b7ff";
  switch (l.dificultad) {
    case "facil":
      return "#d39a66";
    case "media":
      return "#cfd8e6";
    case "dificil":
      return "#e8c468";
    default:
      return "#b993ff";
  }
}

/** Medallón redondo con el símbolo del logro (y su nivel, si es incremental). */
export function Insignia({ id, nivel = 0, tam = 48, bloqueado = false, oculto = false }: { id: string; nivel?: number; tam?: number; bloqueado?: boolean; oculto?: boolean }) {
  const l = LOGRO_POR_ID[id];
  if (!l) return null;
  const color = bloqueado ? "#6b6f80" : colorLogro(l);
  return (
    <span className="relative inline-flex shrink-0" style={{ width: tam, height: tam }}>
      <span
        className="flex h-full w-full items-center justify-center rounded-full font-display"
        style={{
          border: `2px solid ${color}`,
          background: bloqueado
            ? "radial-gradient(circle at 35% 30%, rgba(80,84,100,0.35), rgba(10,11,18,0.9) 70%)"
            : `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${color} 45%, transparent), rgba(10,11,18,0.92) 72%)`,
          boxShadow: bloqueado ? "none" : `0 0 ${tam / 4}px color-mix(in srgb, ${color} 35%, transparent), inset 0 0 ${tam / 6}px color-mix(in srgb, ${color} 30%, transparent)`,
          color: bloqueado ? "#7d8193" : "#fdf6e3",
          fontSize: tam * 0.46,
          lineHeight: 1,
          opacity: bloqueado ? 0.75 : 1,
          textShadow: bloqueado ? "none" : `0 0 6px ${color}`,
        }}
      >
        {/* ︎: que el símbolo no se dibuje como emoji. */}
        {oculto ? "?" : `${l.simbolo}︎`}
      </span>
      {l.base !== undefined && nivel > 0 && (
        <span
          className="absolute -bottom-1 -right-1 flex items-center justify-center rounded-full font-display tabular-nums"
          style={{
            minWidth: tam * 0.42,
            height: tam * 0.42,
            padding: "0 3px",
            fontSize: tam * 0.24,
            background: "#0b0d18",
            border: `1.5px solid ${color}`,
            color,
          }}
        >
          {nivel}
        </span>
      )}
    </span>
  );
}

/** Esquirla Lunar: un cristal con una media luna. */
export function IconoEsquirla({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient id="esquirla-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e9f1ff" />
          <stop offset="0.55" stopColor="#9fc2ff" />
          <stop offset="1" stopColor="#6f7dff" />
        </linearGradient>
      </defs>
      <path d="M12 1.5 19 9l-7 13.5L5 9z" fill="url(#esquirla-g)" stroke="#dbe7ff" strokeWidth={0.8} strokeLinejoin="round" />
      <path d="M12 1.5 9 9l3 13.5M12 1.5 15 9l-3 13.5M5 9h14" fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={0.6} />
      <path d="M13.6 6.4a2.6 2.6 0 1 0 0 4.2 2.1 2.1 0 1 1 0-4.2z" fill="#fffbe8" />
    </svg>
  );
}

/** Cantidad de esquirlas con su ícono. */
export function Esquirlas({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 font-display tabular-nums text-[#b9d1ff] ${className}`}>
      <IconoEsquirla />
      {n.toLocaleString("es")}
    </span>
  );
}

/** Los logros que un jugador eligió mostrar en su perfil. */
export function Vitrina({ logros, tam = 44 }: { logros: LogroMostrado[]; tam?: number }) {
  if (!logros.length) return null;
  return (
    <div className="flex w-full justify-center gap-3">
      {logros.map((l) => {
        const def = LOGRO_POR_ID[l.id];
        if (!def) return null;
        return (
          <div key={l.id} className="flex w-20 flex-col items-center gap-1 text-center">
            <Insignia id={l.id} nivel={l.nivel} tam={tam} />
            <span className="text-[10px] leading-tight text-[color:var(--color-parchment-dim)]">{def.nombre}</span>
          </div>
        );
      })}
    </div>
  );
}
