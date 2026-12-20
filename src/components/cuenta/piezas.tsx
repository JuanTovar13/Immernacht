/* Piezas comunes de las pantallas de cuenta: avatar, botón de amistad, estilos y fondo. */
import { motion } from "framer-motion";
import { useId, useState, type ReactNode, useContext } from "react";
import { StarField } from "../StarField";
import { FondoEscena, Vineta, type Escena } from "../EscenasLaterales";
import { PanoramaActivo } from "../../escena/contexto";
import { urlFoto, useCuenta } from "../../game/cuenta";
import type { RelacionAmistad } from "../../game/online/protocolo";
import { audioManager } from "../../audio/audioManager";
import { iconoDe, marcoDe, type EstiloMarco } from "../../game/objetos";

export const BOTON_PRINCIPAL =
  "rounded-sm border border-[color:var(--color-eclipse-gold)]/70 px-5 py-2.5 font-display text-sm tracking-wide text-[color:var(--color-eclipse-gold)] disabled:opacity-40";
export const ESTILO_PRINCIPAL = { background: "linear-gradient(180deg, rgba(232,196,104,0.12) 0%, rgba(232,196,104,0.03) 100%)" };
export const BOTON_SECUNDARIO =
  "rounded-sm border px-4 py-2.5 font-display text-xs tracking-wide text-[color:var(--arcano-glow)] disabled:opacity-40";
export const ESTILO_SECUNDARIO = { borderColor: "color-mix(in srgb, var(--arcano-bright) 60%, transparent)" };
export const CAMPO =
  "w-full min-w-0 rounded-sm border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-[color:var(--color-parchment)] outline-none placeholder:text-[color:var(--color-muted)] focus:border-[color:var(--color-eclipse-gold)]/60";

/**
 * Foto de perfil redonda. Por ahora todos tienen la predeterminada (`foto` llega null);
 * las demás se conseguirán canjeando esquirlas. Si una foto no carga, también la predeterminada.
 */
export function Avatar({
  foto,
  nombre,
  tam,
  borde,
  marco,
  icono,
}: {
  foto: string | null | undefined;
  nombre: string;
  tam: number;
  borde?: string;
  /** Borde de perfil del Altar que lleva equipado (id del objeto): reemplaza al borde. */
  marco?: string | null;
  /** Foto de perfil del Altar que lleva equipada (id del objeto): reemplaza a la foto. */
  icono?: string | null;
}) {
  const estilo = marcoDe(marco);
  const imagen = iconoDe(icono) ?? foto;
  if (estilo?.imagen) return <MarcoImagen estilo={estilo} tam={tam} foto={imagen} nombre={nombre} />;
  if (estilo) {
    return (
      <MarcoAnillo estilo={estilo} tam={tam}>
        <FotoAvatar foto={imagen} nombre={nombre} tam={tam - 2 * grosorMarco(tam)} />
      </MarcoAnillo>
    );
  }
  return <FotoAvatar foto={imagen} nombre={nombre} tam={tam} borde={borde} />;
}

/** Cuánto mide la foto dentro de un borde con arte, frente a una foto sin borde del mismo tamaño. */
export const FOTO_EN_BORDE = 0.8;


/**
 * Borde con arte propio. El elemento crece para que la foto de su hueco mida el
 * 80 % de una foto de perfil normal de ese tamaño; el arte la rodea.
 */
function MarcoImagen({ estilo, tam: base, foto, nombre }: { estilo: EstiloMarco; tam: number; foto: string | null | undefined; nombre: string }) {
  const [fallo, setFallo] = useState(false);
  const arte = estilo.imagen!;
  const tam = Math.round((base * FOTO_EN_BORDE) / arte.hueco);
  if (fallo) {
    return (
      <MarcoAnillo estilo={estilo} tam={base}>
        <FotoAvatar foto={foto} nombre={nombre} tam={base - 2 * grosorMarco(base)} />
      </MarcoAnillo>
    );
  }
  const d = Math.round(tam * arte.hueco);
  return (
    <div className="relative shrink-0" style={{ width: tam, height: tam }}>
      <div className="absolute" style={{ left: (tam - d) / 2, top: tam * arte.centroY - d / 2 }}>
        <FotoAvatar foto={foto} nombre={nombre} tam={d} />
      </div>
      <img
        src={arte.src}
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full max-w-none select-none"
        onError={() => setFallo(true)}
      />
    </div>
  );
}

/** Grosor del anillo de un marco para una foto de ese tamaño. */
export const grosorMarco = (tam: number) => Math.max(2, Math.round(tam * 0.075));

/** Anillo de colores de un marco del Altar, con la foto (o lo que sea) en el centro. */
export function MarcoAnillo({ estilo, tam, children }: { estilo: EstiloMarco; tam: number; children: ReactNode }) {
  const { colores, brillo, giro } = estilo;
  return (
    <div
      className="relative shrink-0 rounded-full"
      style={{ width: tam, height: tam, boxShadow: brillo ? `0 0 ${Math.max(6, tam * 0.2)}px color-mix(in srgb, ${colores[0]} 65%, transparent)` : undefined }}
    >
      <div
        className={`absolute inset-0 rounded-full${giro ? " marco-giro" : ""}`}
        style={{ background: `conic-gradient(${[...colores, colores[0]].join(", ")})` }}
      />
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

function FotoAvatar({ foto, nombre, tam, borde }: { foto: string | null | undefined; nombre: string; tam: number; borde?: string }) {
  const [rota, setRota] = useState<string | null>(null);
  // Las fotos del Altar están en la app (public/altar); las demás, en el servidor.
  const src = foto?.startsWith("/altar/") ? foto : urlFoto(foto);
  const estilo = { width: tam, height: tam, border: borde ? `2px solid ${borde}` : "1px solid rgba(255,255,255,0.15)" };
  if (src && rota !== src) {
    return <img src={src} alt="" referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={estilo} onError={() => setRota(src)} />;
  }
  return <FotoPredeterminada tam={tam} estilo={estilo} titulo={nombre} />;
}

/** La foto de perfil de todos: un viajero encapuchado bajo la luna. */
function FotoPredeterminada({ tam, estilo, titulo }: { tam: number; estilo: React.CSSProperties; titulo: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 64 64" width={tam} height={tam} className="shrink-0 rounded-full" style={estilo} role="img" aria-label={titulo}>
      <defs>
        <radialGradient id={`cielo${id}`} cx="50%" cy="25%" r="85%">
          <stop offset="0%" stopColor="#3a2a5e" />
          <stop offset="60%" stopColor="#1b1533" />
          <stop offset="100%" stopColor="#0b0a18" />
        </radialGradient>
        <linearGradient id={`capa${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4b3a78" />
          <stop offset="100%" stopColor="#1d1636" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill={`url(#cielo${id})`} />
      {/* Luna creciente y estrellas */}
      <circle cx="45" cy="16" r="7" fill="#f1dfa6" opacity="0.95" />
      <circle cx="48.5" cy="13.5" r="6.2" fill="#2a1f47" />
      <circle cx="16" cy="12" r="0.9" fill="#f5efe0" opacity="0.8" />
      <circle cx="24" cy="20" r="0.6" fill="#f5efe0" opacity="0.6" />
      <circle cx="54" cy="28" r="0.7" fill="#f5efe0" opacity="0.7" />
      <circle cx="10" cy="26" r="0.5" fill="#f5efe0" opacity="0.5" />
      {/* Viajero encapuchado */}
      <path d="M32 22c-7.5 0-12 6.2-12 13.5 0 3 .8 5.6 2 7.6C14.5 46 9 52 8 64h48c-1-12-6.5-18-14-20.9 1.2-2 2-4.6 2-7.6C44 28.2 39.5 22 32 22z" fill={`url(#capa${id})`} />
      <path d="M32 27c-4.6 0-7.4 4-7.4 8.6 0 4.5 3.2 8 7.4 8s7.4-3.5 7.4-8c0-4.6-2.8-8.6-7.4-8.6z" fill="#0a0814" />
      <circle cx="29.3" cy="36.5" r="1.1" fill="#e8c468" />
      <circle cx="34.7" cy="36.5" r="1.1" fill="#e8c468" />
    </svg>
  );
}

export function IconoSi({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function IconoNo({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function IconoAgregar({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="9.5" cy="8" r="3.5" />
      <path d="M3 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <path d="M19 8v6M16 11h6" />
    </svg>
  );
}

/** La relación con otra cuenta según la lista de amigos ya cargada. */
export function useRelacion(id: string | null | undefined): RelacionAmistad {
  const yo = useCuenta((s) => s.usuario?.id);
  const amigos = useCuenta((s) => s.amigos);
  if (!id || !yo) return null;
  if (id === yo) return "yo";
  if (amigos.amigos.some((a) => a.id === id)) return "amigo";
  if (amigos.enviadas.some((a) => a.id === id)) return "enviada";
  if (amigos.recibidas.some((a) => a.id === id)) return "recibida";
  return null;
}

/**
 * Botón de solicitud de amistad para la cuenta `id`. Cambia según la relación:
 * agregar, solicitud enviada, aceptar (si te la envió) o ya son amigos.
 */
export function BotonAmistad({ id, compacto = false }: { id: string; compacto?: boolean }) {
  const conSesion = useCuenta((s) => !!s.usuario);
  const solicitar = useCuenta((s) => s.solicitarAmistad);
  const relacion = useRelacion(id);
  const [ocupado, setOcupado] = useState(false);
  if (!conSesion || relacion === "yo") return null;

  const estilos: Record<string, { texto: string; color: string; activo: boolean }> = {
    amigo: { texto: "Amigos", color: "#8fd6a8", activo: false },
    enviada: { texto: "Enviada", color: "var(--color-muted)", activo: false },
    recibida: { texto: "Aceptar", color: "var(--color-eclipse-gold)", activo: true },
    nada: { texto: "Agregar", color: "var(--color-eclipse-gold)", activo: true },
  };
  const e = estilos[relacion ?? "nada"];

  return (
    <motion.button
      type="button"
      disabled={!e.activo || ocupado}
      onClick={async () => {
        audioManager.playSfxBoton();
        setOcupado(true);
        await solicitar(id);
        setOcupado(false);
      }}
      className={`flex items-center justify-center gap-1.5 rounded-sm border font-display tracking-wide ${compacto ? "px-2 py-1 text-[10px]" : "px-3 py-1.5 text-[11px]"}`}
      style={{ color: e.color, borderColor: `color-mix(in srgb, ${e.color} 55%, transparent)`, opacity: ocupado ? 0.5 : 1 }}
      whileTap={e.activo ? { scale: 0.95 } : undefined}
      aria-label={relacion === "amigo" ? "Ya son amigos" : relacion === "enviada" ? "Solicitud de amistad enviada" : "Enviar solicitud de amistad"}
    >
      {relacion === "amigo" || relacion === "enviada" ? <IconoSi className="h-3.5 w-3.5" /> : <IconoAgregar className="h-3.5 w-3.5" />}
      {e.texto}
    </motion.button>
  );
}

/** Botón de volver en la esquina superior izquierda (igual que en las demás pantallas). */
export function BotonVolverEsquina({ onClick, texto = "Menú", etiqueta = "Volver al menú" }: { onClick: () => void; texto?: string; etiqueta?: string }) {
  return (
    <button
      onClick={onClick}
      className="absolute left-3 top-3 z-40 flex h-9 items-center gap-1.5 rounded-sm border border-white/15 bg-black/55 px-3 font-display text-[11px] tracking-wide text-[color:var(--color-parchment-dim)] transition-colors hover:text-[color:var(--color-parchment)] sm:left-5 sm:top-5 sm:h-11 sm:bg-black/30 sm:px-4 sm:text-sm sm:backdrop-blur-sm"
      aria-label={etiqueta}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M15 18l-6-6 6-6" />
      </svg>
      {texto}
    </button>
  );
}

/**
 * En el Altar, el pilar del templo ocupa el borde derecho (clamp(44px, 9vw, 120px), con
 * su capitel algo más ancho). Cuando la pantalla es angosta, el contenido se aparta de él
 * hacia la izquierda (su margen ya cubre una parte); en pantallas anchas no hace falta.
 */
const HOLGURA_PILAR = "max(0px, calc(clamp(44px, 9vw, 120px) * 1.1 - 12px - (100vw - 48rem) / 2))";

/** Fondo de las pantallas de cuenta, con el contenido centrado en una columna (`ancho`: más espacio, p. ej. para dos columnas). */
export function FondoCuenta({
  children,
  esquina,
  ancho = false,
  fijo = false,
  escena,
  unido,
}: {
  children: ReactNode;
  esquina?: ReactNode;
  ancho?: boolean;
  /** El contenido ocupa exactamente la pantalla y nunca hace scroll (lo que no quepa va en ventanas). */
  fijo?: boolean;
  /** Uno de los lados del valle del Santuario (los paneles junto al menú), en lugar del fondo de la cuenta. */
  escena?: Escena;
  /** El lado que toca el menú en el panel deslizable: ahí la viñeta casi no oscurece. */
  unido?: "izquierda" | "derecha";
}) {
  // En el menú deslizable, el valle de WebGL ya pinta el fondo de los paneles con escena.
  const valle = useContext(PanoramaActivo) && !!escena;
  return (
    <div className="relative h-full w-full overflow-hidden bg-noise" style={{ background: valle ? "transparent" : "var(--color-void-deep)" }}>
      {valle ? null : escena ? (
        <FondoEscena escena={escena} />
      ) : (
        <>
          <div
            className="absolute inset-0"
            style={{ background: "radial-gradient(130% 90% at 50% 20%, #2b2140 0%, var(--color-void) 55%, var(--color-void-deep) 100%)" }}
          />
          <StarField count={40} />
        </>
      )}
      <Vineta unidos={unido ? [unido] : []} />
      {fijo ? (
        <div className="absolute inset-0 overflow-hidden" style={valle && escena === "altar" ? { paddingRight: HOLGURA_PILAR } : undefined}>
          <div className={`relative mx-auto flex h-full w-full ${ancho ? "max-w-3xl" : "max-w-md"} flex-col items-center px-5 pb-4 pt-16 sm:pb-6 sm:pt-20 bajita:pb-3 bajita:pt-14`}>{children}</div>
        </div>
      ) : (
        <div className="absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-none">
          <div className={`relative mx-auto flex min-h-full w-full ${ancho ? "max-w-3xl" : "max-w-md"} flex-col items-center justify-center px-5 pb-10 pt-20`}>{children}</div>
        </div>
      )}
      {esquina}
    </div>
  );
}

/** Título de los paneles junto al menú, con la letra decorativa y el dorado del título de la portada. */
export function TituloDorado({ children, className = "text-2xl sm:text-3xl" }: { children: ReactNode; className?: string }) {
  return (
    <h1
      className={`text-center leading-tight tracking-wide ${className}`}
      style={{
        fontFamily: "var(--font-decorative)",
        background: "linear-gradient(180deg, #fff3d1 0%, var(--color-eclipse-gold) 55%, var(--color-eclipse-gold-soft) 100%)",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        filter: "drop-shadow(0 2px 14px rgba(232,196,104,0.4))",
      }}
    >
      {children}
    </h1>
  );
}

/** Mensaje de error de la cuenta (toca para cerrar). */
export function ErrorCuenta() {
  const error = useCuenta((s) => s.error);
  const limpiar = useCuenta((s) => s.limpiarError);
  if (!error) return null;
  return (
    <motion.button
      onClick={limpiar}
      className="mb-4 w-full rounded-sm border border-red-400/40 bg-red-950/40 px-3 py-2 text-left text-xs text-red-200"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {error} <span className="opacity-60">(toca para cerrar)</span>
    </motion.button>
  );
}
