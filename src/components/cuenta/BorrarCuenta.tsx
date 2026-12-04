/*
 * Borrar la cuenta, con varias comprobaciones para que nadie lo haga por error:
 * 1) leer qué se pierde y marcar que se entiende, 2) demostrar que eres tú
 * (contraseña o volver a entrar con Google), 3) escribir la frase exacta y
 * 4) esperar unos segundos antes de que se active el botón final.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { GOOGLE_CLIENT_ID, cargarGoogle, desviarCredencialGoogle, useCuenta } from "../../game/cuenta";
import { FRASE_BORRAR, MAX_CLAVE } from "../../game/online/protocolo";
import { useGameStore } from "../../game/store";
import { audioManager } from "../../audio/audioManager";
import { CAMPO, IconoSi } from "./piezas";

/** Segundos de espera antes de poder pulsar el botón final. */
const ESPERA = 5;

export function BotonBorrarCuenta() {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        onClick={() => {
          audioManager.playSfxBoton();
          setAbierto(true);
        }}
        className="mt-8 text-[11px] text-red-300/80 underline-offset-2 hover:underline"
      >
        Borrar mi cuenta
      </button>
      <AnimatePresence>{abierto && <Dialogo onCerrar={() => setAbierto(false)} />}</AnimatePresence>
    </>
  );
}

function Dialogo({ onCerrar }: { onCerrar: () => void }) {
  const usuario = useCuenta((s) => s.usuario);
  const borrarCuenta = useCuenta((s) => s.borrarCuenta);
  const error = useCuenta((s) => s.error);
  const limpiarError = useCuenta((s) => s.limpiarError);
  const irA = useGameStore((s) => s.irA);
  const conClave = !!usuario?.usuario;

  const [entiendo, setEntiendo] = useState(false);
  const [clave, setClave] = useState("");
  const [credencial, setCredencial] = useState<string | null>(null);
  const [frase, setFrase] = useState("");
  const [restante, setRestante] = useState(ESPERA);
  const [borrando, setBorrando] = useState(false);

  const identidad = conClave ? clave.length > 0 : !!credencial;
  const todoListo = entiendo && identidad && frase.trim().toUpperCase() === FRASE_BORRAR;

  // La cuenta atrás empieza cuando todo está listo y vuelve a empezar si algo deja de estarlo.
  useEffect(() => {
    if (!todoListo) {
      setRestante(ESPERA);
      return;
    }
    const t = setInterval(() => setRestante((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, [todoListo]);

  useEffect(() => () => limpiarError(), [limpiarError]);

  if (!usuario) return null;

  const borrar = async () => {
    audioManager.playSfxBoton();
    setBorrando(true);
    const ok = await borrarCuenta(conClave ? { clave } : { credential: credencial! }, frase.trim().toUpperCase());
    setBorrando(false);
    if (ok) {
      onCerrar();
      irA("preparacion");
    } else if (!conClave) {
      setCredencial(null); // una credencial de Google sirve una sola vez
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-5 py-8"
      style={{ background: "rgba(2,3,8,0.8)", backdropFilter: "blur(4px)", WebkitBackdropFilter: "blur(4px)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onCerrar}
    >
      <motion.div
        role="dialog"
        aria-label="Borrar la cuenta"
        className="flex w-full max-w-sm flex-col gap-4 rounded-md border border-red-400/50 px-5 py-6"
        style={{ background: "rgba(16,8,12,0.97)" }}
        initial={{ scale: 0.95, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96 }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-center font-display text-lg tracking-wide text-red-300">Borrar tu cuenta</h3>
        <div className="rounded-sm border border-red-400/30 bg-red-950/30 px-3 py-2.5 text-xs leading-relaxed text-red-100">
          Se borrará <b>para siempre</b> la cuenta <b>{usuario.usuario ? `@${usuario.usuario}` : usuario.nombre}</b>:
          <ul className="mt-1 list-disc pl-4">
            <li>tu perfil y tu foto,</li>
            <li>tu lista de amigos y tus solicitudes,</li>
            <li>tus victorias y partidas (desaparecen de los podios),</li>
            <li>tus logros y tus Esquirlas Lunares,</li>
            <li>tu lugar en tus grupos.</li>
          </ul>
          No se puede deshacer ni recuperar.
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[color:var(--color-parchment)]">
          <input type="checkbox" checked={entiendo} onChange={(e) => setEntiendo(e.target.checked)} className="mt-0.5 h-4 w-4 accent-red-400" />
          Entiendo que esto no se puede deshacer.
        </label>

        <div className="flex flex-col gap-1.5" style={{ opacity: entiendo ? 1 : 0.4, pointerEvents: entiendo ? "auto" : "none" }}>
          <span className="text-[11px] text-[color:var(--color-muted)]">
            {conClave ? "Escribe tu contraseña para confirmar que eres tú" : "Vuelve a entrar con Google para confirmar que eres tú"}
          </span>
          {conClave ? (
            <input
              className={CAMPO}
              type="password"
              autoComplete="current-password"
              placeholder="Contraseña"
              maxLength={MAX_CLAVE}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
            />
          ) : credencial ? (
            <p className="flex items-center gap-1.5 text-xs text-emerald-300">
              <IconoSi className="h-3.5 w-3.5" /> Cuenta de Google confirmada
            </p>
          ) : (
            <ConfirmarGoogle onCredencial={setCredencial} />
          )}
        </div>

        <label className="flex flex-col gap-1.5" style={{ opacity: entiendo && identidad ? 1 : 0.4, pointerEvents: entiendo && identidad ? "auto" : "none" }}>
          <span className="text-[11px] text-[color:var(--color-muted)]">
            Escribe <b className="font-display tracking-wide text-red-200">{FRASE_BORRAR}</b>
          </span>
          <input
            className={`${CAMPO} uppercase`}
            autoComplete="off"
            spellCheck={false}
            value={frase}
            maxLength={FRASE_BORRAR.length + 4}
            onChange={(e) => setFrase(e.target.value)}
            onPaste={(e) => e.preventDefault()}
          />
        </label>

        {error && <p className="text-xs text-red-200">{error}</p>}

        <button
          disabled={!todoListo || restante > 0 || borrando}
          onClick={() => void borrar()}
          className="rounded-sm border border-red-400/70 px-4 py-2.5 font-display text-sm tracking-wide text-red-100 transition-colors disabled:opacity-35"
          style={{ background: todoListo && restante === 0 ? "rgba(185,40,60,0.55)" : "rgba(120,20,35,0.25)" }}
        >
          {borrando ? "Borrando…" : todoListo && restante > 0 ? `Espera ${restante} s…` : "Borrar mi cuenta para siempre"}
        </button>
        <button
          onClick={() => {
            audioManager.playSfxBoton();
            onCerrar();
          }}
          className="rounded-sm border border-white/20 px-4 py-2.5 font-display text-xs tracking-wide text-[color:var(--color-parchment)]"
        >
          No, conservar mi cuenta
        </button>
      </motion.div>
    </motion.div>
  );
}

/** Botón de Google cuya credencial no inicia sesión: solo confirma que eres tú. */
function ConfirmarGoogle({ onCredencial }: { onCredencial: (c: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fallo, setFallo] = useState<string | null>(GOOGLE_CLIENT_ID ? null : "El inicio de sesión con Google no está configurado.");

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let vivo = true;
    desviarCredencialGoogle((c) => vivo && onCredencial(c));
    cargarGoogle()
      .then((id) => {
        if (vivo && ref.current) id.renderButton(ref.current, { theme: "filled_black", size: "large", shape: "pill", text: "continue_with", locale: "es", width: 260 });
      })
      .catch((e: Error) => vivo && setFallo(e.message));
    return () => {
      vivo = false;
      desviarCredencialGoogle(null);
    };
  }, [onCredencial]);

  if (fallo) return <p className="text-xs text-red-200">{fallo}</p>;
  return <div ref={ref} className="flex min-h-11 justify-center" />;
}
