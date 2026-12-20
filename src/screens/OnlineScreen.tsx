import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { StarField } from "../components/StarField";
import { RAZAS, ORDEN_RAZAS, type RazaId } from "../game/types";
import { useGameStore } from "../game/store";
import { COLOR_TABLERO } from "../game/digital/board";
import { useOnline } from "../game/online/conexion";
import { LARGO_CODIGO, MAX_SALA, SEGUNDOS_CUENTA, codigoValido, type Asiento, type VistaSala } from "../game/online/protocolo";
import { audioManager } from "../audio/audioManager";
import { compartirEnlace } from "../game/portapapeles";
import { SelectorHabilidad } from "../components/habilidades/SelectorHabilidad";
import { habilidadesDe, type HabilidadId } from "../game/habilidades";
import { habilidadPreferida, useHabilidadesElegidas } from "../game/habilidadesElegidas";
import { useCuenta } from "../game/cuenta";
import { InterruptorBot, InterruptorHabilidades } from "../components/InterruptorBot";
import { IcBot, IcCorona, IcJugador, IcOjo } from "../components/Iconos";
import { BotonEmotes, GloboEmote } from "../components/Emotes";
import { BordeTarjeta } from "../components/cuenta/ArteAltar";
import { Avatar } from "../components/cuenta/piezas";
import { tarjetaDe } from "../game/objetos";
import type { PerfilBreve } from "../game/online/protocolo";

/** Código que llegó en el enlace (?sala=ABCD), si lo hay. */
let codigoDelEnlace: string | null = null;
export function leerCodigoDelEnlace(): boolean {
  try {
    const url = new URL(window.location.href);
    const c = url.searchParams.get("sala")?.toUpperCase() ?? null;
    if (c && codigoValido(c)) {
      codigoDelEnlace = c;
      url.searchParams.delete("sala");
      window.history.replaceState(null, "", url.toString());
      return true;
    }
  } catch {
    /* sin URL válida */
  }
  return false;
}

const BOTON_PRINCIPAL =
  "rounded-sm border border-[color:var(--color-eclipse-gold)]/70 px-6 py-3 font-display text-sm tracking-wide text-[color:var(--color-eclipse-gold)] disabled:opacity-40";
const ESTILO_PRINCIPAL = { background: "linear-gradient(180deg, rgba(232,196,104,0.12) 0%, rgba(232,196,104,0.03) 100%)" };

export function OnlineScreen() {
  const irA = useGameStore((s) => s.irA);
  const { sala, conexion, error, nombre, setNombre, crearSala, unirse, salir, salaGuardada, limpiarError, partidaEnCurso, descartarPartidaEnCurso } = useOnline();
  const [codigo, setCodigo] = useState(codigoDelEnlace ?? "");

  useEffect(() => {
    audioManager.playMusicaAmbiental("/audio/musica/intro-loop.mp3");
  }, []);

  // Con la cuenta de Google iniciada, su nombre es el nombre para jugar (si no había otro).
  const nombreCuenta = useCuenta((s) => s.usuario?.nombre);
  useEffect(() => {
    if (nombreCuenta && !useOnline.getState().nombre) setNombre(nombreCuenta);
  }, [nombreCuenta, setNombre]);

  // Cuando la partida empieza, todos pasan al tablero. Si se vuelve desde la
  // pantalla de victoria, la sala regresa a la selección de razas.
  const fasePartida = sala?.partida?.fase;
  useEffect(() => {
    if (!fasePartida) return;
    if (fasePartida === "fin") useOnline.getState().enviar({ t: "volverASala" });
    else irA("digital");
  }, [fasePartida, irA]);

  const volver = () => {
    audioManager.playSfxBoton();
    if (sala || conexion !== "desconectado") salir();
    irA("preparacion");
  };

  return (
    <Fondo
      ancho={!!sala}
      esquina={
        <button
          onClick={volver}
          className="absolute left-3 top-3 z-40 flex h-9 items-center gap-1.5 rounded-sm border border-white/15 bg-black/30 px-3 font-display text-[11px] tracking-wide text-[color:var(--color-parchment-dim)] backdrop-blur-sm transition-colors hover:text-[color:var(--color-parchment)] sm:left-5 sm:top-5 sm:h-11 sm:px-4 sm:text-sm"
          aria-label={sala ? "Salir de la sala y volver al menú" : "Volver al menú"}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 18l-6-6 6-6" />
          </svg>
          {sala ? "Salir" : "Menú"}
        </button>
      }
    >
      {sala ? (
        <SalaDeEspera sala={sala} reconectando={conexion === "reconectando"} />
      ) : (
        <div className="flex w-full max-w-xs flex-col items-stretch gap-5">
          <div className="text-center">
            <h2 className="font-display text-xl tracking-wide text-[color:var(--color-parchment)]">Jugar en línea</h2>
            <p className="mt-2 text-xs text-[color:var(--color-muted)] sm:text-sm">Crea una sala privada y comparte el código con tus amigos.</p>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Tu nombre</span>
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value.slice(0, 20))}
              placeholder="Cómo te verán los demás"
              maxLength={20}
              className="rounded-sm border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-[color:var(--color-parchment)] outline-none placeholder:text-[color:var(--color-muted)] focus:border-[color:var(--color-eclipse-gold)]/60"
            />
          </label>

          <motion.button
            onClick={() => {
              audioManager.playSfxBoton();
              void crearSala();
            }}
            disabled={!nombre.trim() || conexion === "conectando"}
            className={BOTON_PRINCIPAL}
            style={ESTILO_PRINCIPAL}
            whileTap={{ scale: 0.95 }}
          >
            {conexion === "conectando" ? "Conectando…" : "Crear sala privada"}
          </motion.button>

          <div className="flex items-center gap-3 text-[11px] text-[color:var(--color-muted)]">
            <span className="h-px flex-1 bg-white/10" />o únete con un código<span className="h-px flex-1 bg-white/10" />
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!codigoValido(codigo) || !nombre.trim()) return;
              audioManager.playSfxBoton();
              unirse(codigo);
            }}
          >
            <input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, LARGO_CODIGO))}
              placeholder="ABCD"
              aria-label="Código de la sala"
              autoCapitalize="characters"
              className="w-0 flex-1 rounded-sm border border-white/15 bg-black/30 px-3 py-2.5 text-center font-display text-lg tracking-[0.4em] text-[color:var(--color-parchment)] outline-none placeholder:text-white/20 focus:border-[color:var(--color-eclipse-gold)]/60"
            />
            <button
              type="submit"
              disabled={!codigoValido(codigo) || !nombre.trim() || conexion === "conectando"}
              className="rounded-sm border border-white/20 px-4 font-display text-sm tracking-wide text-[color:var(--color-parchment)] disabled:opacity-40"
            >
              Unirse
            </button>
          </form>

          {salaGuardada && (
            <button
              onClick={() => {
                audioManager.playSfxBoton();
                unirse(salaGuardada);
              }}
              className="text-xs text-[color:var(--color-eclipse-gold)] underline-offset-4 hover:underline"
            >
              Volver a la sala {salaGuardada}
            </button>
          )}

          {partidaEnCurso && (
            <div className="rounded-md border border-[color:var(--color-eclipse-gold)]/40 bg-black/40 px-4 py-3 text-center" role="alertdialog" aria-label="Partida en curso">
              <p className="text-sm text-[color:var(--color-parchment)]">
                Ya hay una partida en curso en la sala <strong className="tracking-widest">{partidaEnCurso}</strong>.
              </p>
              <p className="mt-1 text-xs text-[color:var(--color-parchment-dim)]">¿Quieres verla como espectador? Cuando termine podrás elegir raza para la siguiente.</p>
              <div className="mt-3 flex justify-center gap-2">
                <button
                  onClick={() => {
                    audioManager.playSfxBoton();
                    unirse(partidaEnCurso, true);
                  }}
                  className="rounded-sm border border-[color:var(--color-eclipse-gold)]/70 px-4 py-1.5 font-display text-xs tracking-wide text-[color:var(--color-eclipse-gold)]"
                >
                  Ver la partida
                </button>
                <button
                  onClick={() => {
                    audioManager.playSfxBoton();
                    descartarPartidaEnCurso();
                  }}
                  className="rounded-sm border border-white/20 px-4 py-1.5 font-display text-xs tracking-wide text-[color:var(--color-parchment-dim)]"
                >
                  Ahora no
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-sm border border-red-400/30 bg-red-950/30 px-3 py-2 text-center text-xs text-red-200" onClick={limpiarError}>
              {error}
            </p>
          )}
          {!nombre.trim() && <p className="text-center text-[11px] text-[color:var(--color-muted)]">Escribe tu nombre para continuar.</p>}
        </div>
      )}
    </Fondo>
  );
}


function SalaDeEspera({ sala, reconectando }: { sala: VistaSala; reconectando: boolean }) {
  const { jugadorId, enviar, error } = useOnline();
  const guardarPreferida = useHabilidadesElegidas((s) => s.elegir);
  // Al tomar una raza, se juega con la habilidad preferida para ella (la del perfil).
  const miRaza = ORDEN_RAZAS.find((r) => {
    const a = sala.asientos[r];
    return a.tipo === "humano" && a.jugadorId === jugadorId;
  });
  const miAsiento = miRaza ? sala.asientos[miRaza] : null;
  const sinHabilidad = !!miRaza && miAsiento?.tipo === "humano" && !miAsiento.habilidad;
  useEffect(() => {
    if (sinHabilidad && miRaza && !sala.partida) enviar({ t: "elegirHabilidad", raza: miRaza, habilidad: habilidadPreferida(miRaza) });
  }, [sinHabilidad, miRaza, sala.partida, enviar]);
  const soyAnfitrion = sala.anfitrion === jugadorId;
  const conHabilidades = sala.conHabilidades ?? true;
  const [copiado, setCopiado] = useState(false);
  const activos = ORDEN_RAZAS.filter((r) => sala.asientos[r].tipo === "humano" || sala.asientos[r].tipo === "ia");
  const puedeEmpezar = activos.length >= 2;

  // Suena una vez cuando la sala se llena (las 4 razas con jugador o bot), no al entrar a una que ya lo estaba.
  const llena = activos.length === ORDEN_RAZAS.length;
  const estabaLlena = useRef(llena);
  useEffect(() => {
    if (llena && !estabaLlena.current) audioManager.playSfxSalaLista();
    estabaLlena.current = llena;
  }, [llena]);

  const enlace = `${window.location.origin}${window.location.pathname}?sala=${sala.codigo}`;
  const compartir = async () => {
    audioManager.playSfxBoton();
    const texto = `¡Únete a mi partida de Immernacht! Código: ${sala.codigo}`;
    if ((await compartirEnlace(enlace, "Immernacht", texto)) === "copiado") {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    }
  };

  const nombreDe = (id: string) => sala.jugadores.find((j) => j.id === id)?.nombre ?? "Jugador";
  const razaDe = (id: string) =>
    ORDEN_RAZAS.find((r) => {
      const a = sala.asientos[r];
      return a.tipo === "humano" && a.jugadorId === id;
    });
  const listos = sala.listos ?? [];
  const propuestas = sala.propuestas ?? [];
  const recibidas = propuestas.filter((p) => p.a === jugadorId);
  const estoyListo = listos.includes(jugadorId);
  const tengoRaza = !!razaDe(jugadorId);
  const cuenta = useCuentaRegresiva(sala.cuenta ?? null, sala.cuentaRestante);

  // Solo votan quienes tienen raza (los demás mirarán la partida).
  const conectados = sala.jugadores.filter((j) => j.conectado && razaDe(j.id));
  const listosConectados = conectados.filter((j) => listos.includes(j.id)).length;
  const enEspera = cuenta !== null && cuenta > SEGUNDOS_CUENTA;

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="text-center">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-muted)]">Código de la sala</p>
        <p className="mt-1 font-display text-4xl tracking-[0.35em] text-[color:var(--color-eclipse-gold)]" style={{ paddingLeft: "0.35em" }}>
          {sala.codigo}
        </p>
        <button
          onClick={() => void compartir()}
          className="mt-2 rounded-full border border-white/15 px-4 py-1 text-xs text-[color:var(--color-parchment-dim)] hover:text-[color:var(--color-parchment)]"
        >
          {copiado ? "¡Enlace copiado!" : "Compartir invitación"}
        </button>
        <div className="mt-3">
          <InterruptorHabilidades
            activo={conHabilidades}
            onCambiar={(activo) => enviar({ t: "conHabilidades", activo })}
            deshabilitado={!soyAnfitrion || sala.cuenta != null}
            title={!soyAnfitrion ? "Lo decide el anfitrión" : sala.cuenta != null ? "No se puede cambiar durante la cuenta atrás" : undefined}
          />
        </div>
        <p className="mx-auto mt-2 max-w-xs text-[11px] leading-relaxed text-[color:var(--color-muted)]">
          {!puedeEmpezar
            ? soyAnfitrion
              ? "Se necesitan al menos 2 facciones: espera a otro jugador o pon un bot."
              : "Se necesitan al menos 2 facciones para empezar."
            : soyAnfitrion
              ? "Los asientos libres no jugarán. Activa el bot de una raza para llenarla."
              : null}
        </p>
        {reconectando && <p className="mt-2 text-xs text-amber-300">Reconectando…</p>}
      </div>

      {/* Propuestas de intercambio que me hicieron */}
      {recibidas.map((p) => {
        const suya = razaDe(p.de);
        const mia = razaDe(jugadorId);
        return (
          <div key={p.de} className="w-full max-w-lg rounded-md border border-[color:var(--color-eclipse-gold)]/40 bg-black/40 px-4 py-3 text-center">
            <p className="text-sm text-[color:var(--color-parchment)]">
              <strong>{nombreDe(p.de)}</strong>{" "}
              {suya && mia
                ? `quiere cambiar sus ${RAZAS[suya].nombre} por tus ${RAZAS[mia].nombre}.`
                : mia
                  ? `te pide los ${RAZAS[mia].nombre} (si se los cedes, verás la partida como espectador).`
                  : "quiere cambiar de raza contigo."}
            </p>
            <div className="mt-2 flex justify-center gap-2">
              <button
                onClick={() => {
                  audioManager.playSfxBoton();
                  enviar({ t: "responderCambio", de: p.de, aceptar: true });
                }}
                className="rounded-sm border border-emerald-400/60 px-4 py-1.5 font-display text-xs tracking-wide text-emerald-200"
              >
                {suya ? "Intercambiar" : "Ceder"}
              </button>
              <button
                onClick={() => {
                  audioManager.playSfxBoton();
                  enviar({ t: "responderCambio", de: p.de, aceptar: false });
                }}
                className="rounded-sm border border-white/20 px-4 py-1.5 font-display text-xs tracking-wide text-[color:var(--color-parchment-dim)]"
              >
                Rechazar
              </button>
            </div>
          </div>
        );
      })}

      {/* Razas con el botón de listo en el centro; a la derecha, quién está en la sala (debajo en pantallas angostas). */}
      <div className="flex w-full flex-col items-center gap-5 md:flex-row md:items-start md:justify-center">
        <div className="flex w-full max-w-lg flex-col items-center gap-3">
        <div className="relative grid w-full grid-cols-2 gap-3">
          {ORDEN_RAZAS.map((r, i) => {
            const a = sala.asientos[r];
            const ocupante = a.tipo === "humano" ? a.jugadorId : null;
            return (
              <AsientoCard
                key={r}
                raza={r}
                izquierda={i % 2 === 0}
                asiento={a}
                mio={ocupante === jugadorId}
                nombre={ocupante ? nombreDe(ocupante) : ""}
                ocupante={ocupante}
                perfil={ocupante ? sala.jugadores.find((j) => j.id === ocupante)?.perfil : undefined}
                anfitrion={!!ocupante && ocupante === sala.anfitrion}
                conectado={!ocupante || !!sala.jugadores.find((j) => j.id === ocupante)?.conectado}
                listo={!!ocupante && listos.includes(ocupante)}
                soyAnfitrion={soyAnfitrion}
                sinRaza={!tengoRaza}
                propuesta={
                  !ocupante || ocupante === jugadorId
                    ? null
                    : propuestas.some((p) => p.de === jugadorId && p.a === ocupante)
                      ? "enviada"
                      : propuestas.some((p) => p.de === ocupante && p.a === jugadorId)
                        ? "recibida"
                        : null
                }
                onElegir={() => enviar({ t: "elegirRaza", raza: r })}
                onAsiento={(a) => enviar({ t: "cambiarAsiento", raza: r, a })}
                onProponer={() => enviar({ t: "proponerCambio", raza: r })}
                onCancelar={() => enviar({ t: "cancelarCambio" })}
                onSoltar={() => enviar({ t: "soltarRaza" })}
                conHabilidades={conHabilidades}
                onHabilidad={(habilidad) => {
                  if (ocupante === jugadorId && habilidad) guardarPreferida(r, habilidad);
                  enviar({ t: "elegirHabilidad", raza: r, habilidad: habilidad ?? null });
                }}
              />
            );
          })}

          {/* Listo: en el centro de las cuatro razas, a la vista al llegar. */}
          <motion.button
            onClick={() => {
              audioManager.playSfxBoton();
              enviar({ t: "listo", valor: !estoyListo });
            }}
            disabled={!tengoRaza}
            aria-pressed={estoyListo}
            className="absolute left-1/2 top-1/2 z-20 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 font-display tracking-[0.1em] transition-colors disabled:opacity-60 sm:h-28 sm:w-28"
            style={{
              borderColor: estoyListo ? "#34d399" : "color-mix(in srgb, var(--color-eclipse-gold) 80%, transparent)",
              color: estoyListo ? "#d1fae5" : "var(--color-eclipse-gold)",
              background: estoyListo
                ? "radial-gradient(circle at 50% 45%, rgba(16,185,129,0.55) 0%, rgba(6,78,59,0.9) 70%, #04140f 100%)"
                : "radial-gradient(circle at 50% 45%, #2a1f45 0%, #120d22 62%, #08060f 100%)",
              boxShadow: estoyListo
                ? "0 0 0 4px rgba(8,6,15,0.9), 0 0 26px rgba(52,211,153,0.55)"
                : "0 0 0 4px rgba(8,6,15,0.9), 0 0 22px rgba(232,196,104,0.35), inset 0 0 18px rgba(232,196,104,0.18)",
            }}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            whileHover={tengoRaza ? { scale: 1.05 } : undefined}
            whileTap={{ scale: 0.95 }}
            transition={{ type: "spring", stiffness: 320, damping: 20 }}
            title={tengoRaza ? undefined : "Elige una raza para jugar"}
          >
            <span className="text-sm leading-tight sm:text-base">{estoyListo ? "✓ Listo" : "Listo"}</span>
            <span className="mt-0.5 font-sans text-[10px] tracking-normal opacity-80">
              {listosConectados}/{conectados.length} listos
            </span>
          </motion.button>
        </div>

        {!tengoRaza && (
          <p className="max-w-md rounded-md border border-white/10 bg-black/30 px-3 py-2 text-center text-[11px] leading-relaxed text-[color:var(--color-parchment-dim)]">
            Sin raza verás la partida como espectador. Para jugar, elige una raza libre o pide su lugar a un jugador.
          </p>
        )}
        {enEspera && (
          <p className="text-center text-xs text-emerald-200">
            La partida empieza en <span className="font-display text-base">{cuenta}</span> s
          </p>
        )}
        </div>

        <div className="w-full max-w-lg md:w-64 md:shrink-0">
          <ListaJugadores sala={sala} yo={jugadorId} soyAnfitrion={soyAnfitrion} razaDe={razaDe} onSacar={(id) => enviar({ t: "expulsar", jugadorId: id })} />
        </div>
      </div>

      <AnimatePresence>
        {cuenta !== null && cuenta > 0 && cuenta <= SEGUNDOS_CUENTA && (
          <motion.div
            className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <p className="text-xs uppercase tracking-[0.3em] text-[color:var(--color-parchment-dim)]">El Portal se abre en</p>
            <motion.span
              key={cuenta}
              className="font-display text-8xl text-[color:var(--color-eclipse-gold)]"
              style={{ textShadow: "0 0 30px rgba(232,196,104,0.7)" }}
              initial={{ scale: 1.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, ease: "backOut" }}
            >
              {cuenta}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>

      {error && <p className="text-center text-xs text-red-200">{error}</p>}
    </div>
  );
}

/**
 * Segundos que le quedan a la cuenta regresiva del servidor (null sin cuenta).
 * Suena al arrancar una cuenta nueva y luego solo en los últimos 3 segundos.
 */
function useCuentaRegresiva(cuenta: number | null, restante: number | null | undefined): number | null {
  const [seg, setSeg] = useState<{ de: number; s: number } | null>(null);
  const ultimo = useRef<{ de: number; s: number } | null>(null);
  useEffect(() => {
    if (cuenta === null) return;
    // Servidores anteriores no mandan lo que queda: era siempre la cuenta corta.
    const fin = Date.now() + (restante ?? SEGUNDOS_CUENTA * 1000);
    const tick = () => {
      const s = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
      setSeg({ de: cuenta, s });
      const prev = ultimo.current;
      if (prev?.de !== cuenta) {
        if (s > SEGUNDOS_CUENTA) audioManager.playSfxTurno();
        else if (s > 0) audioManager.playSfxBoton();
      } else if (s !== prev.s && s >= 1 && s <= SEGUNDOS_CUENTA) audioManager.playSfxBoton();
      ultimo.current = { de: cuenta, s };
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [cuenta, restante]);
  if (cuenta === null) return null;
  return seg?.de === cuenta ? seg.s : null;
}

/** Enlaces dentro de la tarjeta: por encima del botón que la cubre entera. */
const ENLACE_ASIENTO = "relative z-10 text-[10px] text-[color:var(--color-eclipse-gold)] underline-offset-2 hover:underline";

/** Quién está en la sala (con o sin raza). El anfitrión puede sacar a quien ocupa un lugar sin jugar. */
function ListaJugadores({
  sala,
  yo,
  soyAnfitrion,
  razaDe,
  onSacar,
}: {
  sala: VistaSala;
  yo: string;
  soyAnfitrion: boolean;
  razaDe: (id: string) => RazaId | undefined;
  onSacar: (id: string) => void;
}) {
  const [confirmar, setConfirmar] = useState<string | null>(null);
  return (
    <div className="w-full">
      <p className="mb-1.5 text-center text-[11px] uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
        En la sala ({sala.jugadores.length}/{MAX_SALA})
      </p>
      <ul className="flex flex-col divide-y divide-white/5 rounded-md border border-white/10 bg-black/25">
        {sala.jugadores.map((j) => {
          const raza = razaDe(j.id);
          const puedeSacar = soyAnfitrion && j.id !== yo;
          return (
            <li key={j.id} className="relative flex min-h-11 items-center gap-2.5 px-3 py-1.5 text-sm">
              {!raza && <GloboEmote jugadorId={j.id} tam={36} nombre={j.nombre} className="absolute left-1/2 top-0" />}
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ background: j.conectado ? "#34d399" : "rgba(255,255,255,0.25)" }}
                title={j.conectado ? "Conectado" : "Desconectado"}
              />
              <span className="min-w-0 flex-1 truncate text-[color:var(--color-parchment)]">
                {j.nombre}
                {j.id === sala.anfitrion && <IcCorona className="ml-1 text-[color:var(--color-eclipse-gold)]" titulo="Anfitrión" />}
                {j.id === yo && <span className="text-[color:var(--color-muted)]"> (tú)</span>}
                {!j.conectado && <span className="text-[11px] text-[color:var(--color-muted)]"> · desconectado</span>}
              </span>
              {/* Sin raza no hay tarjeta propia: los emotes van en mi fila. */}
              {!raza && j.id === yo && <BotonEmotes className="h-7 w-7 shrink-0 rounded-full" />}
              <span className="shrink-0 text-[11px]" style={{ color: raza ? `var(${RAZAS[raza].colorVar})` : "var(--color-muted)" }}>
                {raza ? RAZAS[raza].nombre : <span className="inline-flex items-center gap-1"><IcOjo /> Espectador</span>}
              </span>
              {puedeSacar &&
                (confirmar === j.id ? (
                  <span className="flex shrink-0 items-center gap-1.5">
                    <button
                      onClick={() => {
                        audioManager.playSfxBoton();
                        onSacar(j.id);
                        setConfirmar(null);
                      }}
                      className="rounded-sm border border-red-400/60 px-2.5 py-1 text-[11px] text-red-200"
                    >
                      Sacar
                    </button>
                    <button onClick={() => setConfirmar(null)} className="rounded-sm border border-white/15 px-2.5 py-1 text-[11px] text-[color:var(--color-parchment-dim)]">
                      No
                    </button>
                  </span>
                ) : (
                  <button
                    onClick={() => {
                      audioManager.playSfxBoton();
                      setConfirmar(j.id);
                    }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-[color:var(--color-muted)] hover:border-red-400/60 hover:text-red-200"
                    aria-label={`Sacar a ${j.nombre} de la sala`}
                    title="Sacar de la sala"
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                ))}
            </li>
          );
        })}
      </ul>
      {soyAnfitrion && sala.jugadores.length > 1 && (
        <p className="mt-1.5 text-center text-[10.5px] text-[color:var(--color-muted)]">Quien sacas de la sala no puede volver a entrar en ella.</p>
      )}
    </div>
  );
}

function AsientoCard({
  raza,
  izquierda,
  asiento,
  mio,
  nombre,
  ocupante,
  perfil,
  anfitrion,
  conectado,
  listo,
  soyAnfitrion,
  sinRaza,
  propuesta,
  onElegir,
  onAsiento,
  onProponer,
  onCancelar,
  onSoltar,
  conHabilidades,
  onHabilidad,
}: {
  raza: RazaId;
  /** Tarjeta de la columna izquierda: sus controles van a la izquierda, para dejar libre el centro (el botón de listo). */
  izquierda: boolean;
  asiento: Asiento;
  mio: boolean;
  nombre: string;
  /** Jugador que ocupa el asiento (para sus emotes) y lo que lleva equipado del Altar. */
  ocupante: string | null;
  perfil?: PerfilBreve;
  /** Quien ocupa el asiento es el dueño de la sala. */
  anfitrion: boolean;
  conectado: boolean;
  listo: boolean;
  soyAnfitrion: boolean;
  /** Yo no tengo raza: pedir el asiento en lugar de intercambiarlo. */
  sinRaza: boolean;
  /** Intercambio con quien ocupa este asiento: el que yo le propuse o el que me propuso. */
  propuesta: "enviada" | "recibida" | null;
  onElegir: () => void;
  /** Solo el anfitrión, en un asiento sin jugador: libre, bot o cerrado. */
  onAsiento: (a: "libre" | "ia" | "nadie") => void;
  onProponer: () => void;
  onCancelar: () => void;
  onSoltar: () => void;
  /** La sala se juega con habilidades: si no, no se muestran. */
  conHabilidades: boolean;
  /** Cambia la habilidad del asiento (la propia, o la de un bot si soy anfitrión). */
  onHabilidad: (id: HabilidadId | undefined) => void;
}) {
  const conSonido = (fn: () => void) => () => {
    audioManager.playSfxBoton();
    fn();
  };
  const color = COLOR_TABLERO[raza].base;
  const cerrado = asiento.tipo === "nadie";
  const elegible = !mio && (asiento.tipo === "libre" || asiento.tipo === "ia");
  const etiqueta =
    asiento.tipo === "humano" ? `${nombre}${mio ? " (tú)" : ""}${conectado ? "" : " · sin conexión"}` : asiento.tipo === "ia" ? "Bot" : asiento.tipo === "libre" ? "Libre" : "No juega";
  const iconoEtiqueta =
    asiento.tipo === "humano" ? (anfitrion ? <IcCorona className="text-[color:var(--color-eclipse-gold)]" titulo="Anfitrión" /> : <IcJugador />) : asiento.tipo === "ia" ? <IcBot /> : null;

  // Borde de tarjeta del Altar (épico): reemplaza al borde del color de la raza.
  const borde = asiento.tipo === "humano" ? tarjetaDe(perfil?.tarjeta) : null;
  const tarjeta = (
    <div
      className={`group relative flex h-full flex-col items-center gap-2 rounded-md border px-3 py-4 transition-[box-shadow,background,transform] duration-300 ${elegible ? "hover:-translate-y-0.5" : ""}`}
      style={{
        borderColor: borde ? "transparent" : cerrado ? "rgba(255,255,255,0.1)" : mio || listo ? COLOR_TABLERO[raza].claro : `color-mix(in srgb, ${color} 55%, transparent)`,
        background: cerrado
          ? "rgba(255,255,255,0.02)"
          : `linear-gradient(180deg, color-mix(in srgb, ${color} ${listo ? 42 : mio ? 30 : 16}%, transparent), rgba(5,7,15,0.4))`,
        boxShadow: listo ? `0 0 22px color-mix(in srgb, ${color} 70%, transparent), inset 0 0 18px color-mix(in srgb, ${color} 30%, transparent)` : "none",
        opacity: cerrado ? 0.5 : 1,
      }}
    >
      {listo && (
        <motion.span
          className={`absolute top-2 flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold text-white ${izquierda ? "left-2" : "right-2"}`}
          style={{ background: "#10b981", boxShadow: "0 0 10px rgba(16,185,129,0.8)" }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 20 }}
          aria-label="Listo"
        >
          ✓
        </motion.span>
      )}
      {/* Una raza que se puede tomar: toda la tarjeta es el botón. */}
      {elegible && (
        <button
          onClick={conSonido(onElegir)}
          className="absolute inset-0 rounded-md outline-none transition-colors hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-white/50"
          aria-label={`Jugar con ${RAZAS[raza].nombre}`}
        />
      )}
      <img src={RAZAS[raza].logo} alt="" className="pointer-events-none h-12 w-12 object-contain" />
      <span className="pointer-events-none font-display text-sm tracking-wide" style={{ color }}>
        {RAZAS[raza].nombre}
      </span>
      <GloboEmote jugadorId={ocupante} tam={44} color={COLOR_TABLERO[raza].claro} nombre={nombre} className="absolute left-1/2 top-0" />
      {/* Mis emotes, en mi propia tarjeta. */}
      {mio && asiento.tipo === "humano" && <BotonEmotes className={`absolute bottom-2 z-20 h-8 w-8 rounded-full ${izquierda ? "left-2" : "right-2"}`} />}
      <span className="pointer-events-none inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/15 px-3 py-0.5 text-[11px] text-[color:var(--color-parchment-dim)]">
        {perfil && asiento.tipo === "humano" ? <Avatar foto={perfil.foto} icono={perfil.icono} marco={perfil.marco} nombre={nombre} tam={18} /> : iconoEtiqueta}
        <span className="truncate">{etiqueta}</span>
      </span>
      {conHabilidades && (asiento.tipo === "humano" || asiento.tipo === "ia") && (
        <SelectorHabilidad
          raza={raza}
          valor={asiento.habilidad ?? (asiento.tipo === "humano" ? habilidadesDe(raza).pasiva.id : undefined)}
          compacto
          deshabilitado={!(mio || (asiento.tipo === "ia" && soyAnfitrion))}
          permitirAzar={asiento.tipo === "ia"}
          onCambiar={(id) => {
            audioManager.playSfxBoton();
            onHabilidad(id);
          }}
        />
      )}
      {elegible && (
        <span
          className="pointer-events-none rounded-sm border px-4 py-1.5 font-display text-xs tracking-wide transition-colors group-hover:text-white"
          style={{ borderColor: COLOR_TABLERO[raza].claro, color: COLOR_TABLERO[raza].claro, background: `color-mix(in srgb, ${color} 22%, transparent)` }}
        >
          {asiento.tipo === "ia" ? "Reemplazar bot" : "Elegir"}
        </span>
      )}
      {soyAnfitrion && (asiento.tipo === "libre" || asiento.tipo === "ia") && (
        <InterruptorBot raza={raza} activo={asiento.tipo === "ia"} onCambiar={(bot) => onAsiento(bot ? "ia" : "libre")} izquierda={izquierda} />
      )}
      {soyAnfitrion && asiento.tipo === "libre" && (
        <button onClick={conSonido(() => onAsiento("nadie"))} className={ENLACE_ASIENTO}>
          Cerrar asiento
        </button>
      )}
      {soyAnfitrion && cerrado && (
        <button onClick={conSonido(() => onAsiento("libre"))} className={ENLACE_ASIENTO}>
          Abrir asiento
        </button>
      )}
      {mio && (
        <button onClick={conSonido(onSoltar)} className={ENLACE_ASIENTO}>
          Dejar libre
        </button>
      )}
      {asiento.tipo === "humano" && !mio && propuesta === null && (
        <button onClick={conSonido(onProponer)} className={ENLACE_ASIENTO}>
          {sinRaza ? "Pedir su lugar" : "Proponer intercambio"}
        </button>
      )}
      {propuesta === "enviada" && (
        <span className="text-center text-[10px] text-[color:var(--color-muted)]">
          Esperando respuesta ·{" "}
          <button onClick={conSonido(onCancelar)} className={ENLACE_ASIENTO}>
            Cancelar
          </button>
        </span>
      )}
      {propuesta === "recibida" && <span className="text-[10px] text-emerald-300">Te propone un intercambio</span>}
    </div>
  );
  return borde ? (
    <BordeTarjeta estilo={borde} redondeo={7}>
      {tarjeta}
    </BordeTarjeta>
  ) : (
    tarjeta
  );
}

function Fondo({ children, esquina, ancho = false }: { children: ReactNode; esquina?: ReactNode; ancho?: boolean }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-noise" style={{ background: "var(--color-void-deep)" }}>
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(130% 90% at 50% 20%, #241a3c 0%, var(--color-void) 55%, var(--color-void-deep) 100%)" }}
      />
      <StarField count={40} />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 140px 40px rgba(0,0,0,0.75)" }} />
      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-none">
        <div className={`relative mx-auto flex min-h-full w-full ${ancho ? "max-w-4xl" : "max-w-lg"} flex-col items-center justify-center px-5 pb-10 pt-16`}>{children}</div>
      </div>
      {esquina}
    </div>
  );
}
