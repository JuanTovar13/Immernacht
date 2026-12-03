/* Piezas comunes de las pantallas de cuenta: avatar, botón de amistad, estilos y fondo. */
import { motion } from "framer-motion";
import { useState, type ReactNode } from "react";
import { StarField } from "../StarField";
import { cambiarFoto, urlFoto, useCuenta } from "../../game/cuenta";
import type { RelacionAmistad } from "../../game/online/protocolo";
import { audioManager } from "../../audio/audioManager";

export const BOTON_PRINCIPAL =
  "rounded-sm border border-[color:var(--color-eclipse-gold)]/70 px-5 py-2.5 font-display text-sm tracking-wide text-[color:var(--color-eclipse-gold)] disabled:opacity-40";
export const ESTILO_PRINCIPAL = { background: "linear-gradient(180deg, rgba(232,196,104,0.12) 0%, rgba(232,196,104,0.03) 100%)" };
export const BOTON_SECUNDARIO =
  "rounded-sm border px-4 py-2.5 font-display text-xs tracking-wide text-[color:var(--arcano-glow)] disabled:opacity-40";
export const ESTILO_SECUNDARIO = { borderColor: "color-mix(in srgb, var(--arcano-bright) 60%, transparent)" };
export const CAMPO =
  "w-full min-w-0 rounded-sm border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-[color:var(--color-parchment)] outline-none placeholder:text-[color:var(--color-muted)] focus:border-[color:var(--color-eclipse-gold)]/60";

/** Foto de perfil redonda; sin foto (o si no carga), la inicial del nombre. */
export function Avatar({ foto, nombre, tam, borde }: { foto: string | null | undefined; nombre: string; tam: number; borde?: string }) {
  const [rota, setRota] = useState<string | null>(null);
  const src = urlFoto(foto);
  const estilo = { width: tam, height: tam, border: borde ? `2px solid ${borde}` : "1px solid rgba(255,255,255,0.15)" };
  if (src && rota !== src) {
    return <img src={src} alt="" referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={estilo} onError={() => setRota(src)} />;
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-[color:var(--arcano-deep,#2a1d44)] font-display text-[color:var(--color-parchment)]"
      style={{ ...estilo, fontSize: tam * 0.42 }}
    >
      {nombre.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** Ícono de cámara sobre un avatar (para cambiar la foto). */
export function IconoCamara({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="currentColor" fillOpacity={0.2} />
      <circle cx="12" cy="13" r="3.5" />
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

/** Fondo de las pantallas de cuenta, con el contenido centrado en una columna. */
export function FondoCuenta({ children, esquina }: { children: ReactNode; esquina?: ReactNode }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-noise" style={{ background: "var(--color-void-deep)" }}>
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(130% 90% at 50% 20%, #2b2140 0%, var(--color-void) 55%, var(--color-void-deep) 100%)" }}
      />
      <StarField count={40} />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 140px 40px rgba(0,0,0,0.75)" }} />
      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-none">
        <div className="relative mx-auto flex min-h-full w-full max-w-md flex-col items-center justify-center px-5 pb-10 pt-20">{children}</div>
      </div>
      {esquina}
    </div>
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

/** Avatar con una cámara: al tocarlo se elige una foto nueva. */
export function BotonFoto({ foto, nombre, tam }: { foto: string | null; nombre: string; tam: number }) {
  const [subiendo, setSubiendo] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        audioManager.playSfxBoton();
        setSubiendo(true);
        await cambiarFoto();
        setSubiendo(false);
      }}
      className="relative shrink-0 rounded-full"
      style={{ opacity: subiendo ? 0.5 : 1 }}
      aria-label="Cambiar foto de perfil"
      title="Cambiar foto de perfil"
    >
      <Avatar foto={foto} nombre={nombre} tam={tam} borde="color-mix(in srgb, var(--color-eclipse-gold) 60%, transparent)" />
      <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-[color:var(--color-eclipse-gold)]/70 bg-[#141020] text-[color:var(--color-eclipse-gold)]">
        <IconoCamara />
      </span>
    </button>
  );
}

