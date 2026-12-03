import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { StarField } from "../components/StarField";
import { useGameStore } from "../game/store";
import { GOOGLE_CLIENT_ID, cargarGoogle, useCuenta } from "../game/cuenta";
import { MAX_NOMBRE_GRUPO, type FilaPodio, type GrupoResumen, type PodioGrupo } from "../game/online/protocolo";
import { compartirEnlace } from "../game/portapapeles";
import { audioManager } from "../audio/audioManager";

const BOTON_PRINCIPAL =
  "rounded-sm border border-[color:var(--color-eclipse-gold)]/70 px-5 py-2.5 font-display text-sm tracking-wide text-[color:var(--color-eclipse-gold)] disabled:opacity-40";
const ESTILO_PRINCIPAL = { background: "linear-gradient(180deg, rgba(232,196,104,0.12) 0%, rgba(232,196,104,0.03) 100%)" };
const BOTON_SECUNDARIO =
  "rounded-sm border px-4 py-2.5 font-display text-xs tracking-wide text-[color:var(--arcano-glow)] disabled:opacity-40";
const ESTILO_SECUNDARIO = { borderColor: "color-mix(in srgb, var(--arcano-bright) 60%, transparent)" };
const CAMPO =
  "w-full min-w-0 rounded-sm border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-[color:var(--color-parchment)] outline-none placeholder:text-[color:var(--color-muted)] focus:border-[color:var(--color-eclipse-gold)]/60";

/** Amigos y podio: inicio de sesión con Google, grupos y clasificación de cada grupo. */
export function CuentaScreen() {
  const irA = useGameStore((s) => s.irA);
  const { usuario, token, cargando, error, cargar, limpiarError } = useCuenta();
  const [grupoAbierto, setGrupoAbierto] = useState<string | null>(null);

  useEffect(() => {
    audioManager.playMusicaAmbiental("/audio/musica/intro-loop.mp3");
    void cargar();
  }, [cargar]);

  const volver = () => {
    audioManager.playSfxBoton();
    if (grupoAbierto) setGrupoAbierto(null);
    else irA("preparacion");
  };

  return (
    <Fondo>
      <button
        onClick={volver}
        className="absolute left-4 top-4 rounded-sm border border-white/15 px-3 py-1.5 font-display text-xs tracking-wide text-[color:var(--color-parchment-dim)]"
      >
        ← Volver
      </button>

      <h2 className="mb-1 text-center font-display text-xl tracking-wide text-[color:var(--color-eclipse-gold)]">Amigos y podio</h2>
      <p className="mb-6 max-w-xs text-center text-xs text-[color:var(--color-muted)]">
        Crea grupos con tus amigos: cada victoria en línea entre miembros del grupo suma en su podio.
      </p>

      <AnimatePresence>
        {error && (
          <motion.button
            onClick={limpiarError}
            className="mb-4 w-full rounded-sm border border-red-400/40 bg-red-950/40 px-3 py-2 text-left text-xs text-red-200"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {error} <span className="opacity-60">(toca para cerrar)</span>
          </motion.button>
        )}
      </AnimatePresence>

      {!token || !usuario ? (
        cargando || token ? (
          <p className="text-sm text-[color:var(--color-muted)]">Cargando…</p>
        ) : (
          <IniciarSesion />
        )
      ) : grupoAbierto ? (
        <VistaPodio id={grupoAbierto} onCerrar={() => setGrupoAbierto(null)} />
      ) : (
        <Panel onAbrir={setGrupoAbierto} />
      )}
    </Fondo>
  );
}

/* ---------------- Sin sesión ---------------- */

function IniciarSesion() {
  return (
    <div className="flex w-full flex-col items-center gap-4 rounded-md border border-white/10 bg-black/25 px-5 py-6">
      <p className="text-center text-sm text-[color:var(--color-parchment)]">Entra con tu cuenta de Google para crear grupos y ver el podio.</p>
      <BotonGoogle />
      <p className="text-center text-[11px] leading-snug text-[color:var(--color-muted)]">
        Es opcional: puedes seguir jugando en línea como invitado. Solo se guarda tu nombre y tu foto de perfil.
      </p>
    </div>
  );
}

function BotonGoogle() {
  const ref = useRef<HTMLDivElement>(null);
  const [fallo, setFallo] = useState<string | null>(GOOGLE_CLIENT_ID ? null : "El inicio de sesión con Google aún no está configurado.");

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let vivo = true;
    cargarGoogle()
      .then((id) => {
        if (!vivo || !ref.current) return;
        id.renderButton(ref.current, { theme: "filled_black", size: "large", shape: "pill", text: "continue_with", locale: "es", width: 260 });
      })
      .catch((e: Error) => vivo && setFallo(e.message));
    return () => {
      vivo = false;
    };
  }, []);

  if (fallo) return <p className="text-center text-xs text-red-200">{fallo}</p>;
  return <div ref={ref} className="flex min-h-11 justify-center" />;
}

/* ---------------- Con sesión: perfil y grupos ---------------- */

function Panel({ onAbrir }: { onAbrir: (id: string) => void }) {
  const { usuario, grupos, grupoPendiente, unirseAGrupo } = useCuenta();

  // Invitación por enlace: se une en cuanto hay sesión y abre el podio del grupo.
  useEffect(() => {
    if (!grupoPendiente) return;
    void unirseAGrupo(grupoPendiente).then((g) => g && onAbrir(g.id));
  }, [grupoPendiente, unirseAGrupo, onAbrir]);

  if (!usuario) return null;
  return (
    <div className="flex w-full flex-col gap-5">
      <Perfil />

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-sm tracking-wide text-[color:var(--color-parchment)]">Tus grupos</h3>
        {grupos.length === 0 ? (
          <p className="rounded-md border border-dashed border-white/15 px-4 py-5 text-center text-xs text-[color:var(--color-muted)]">
            Aún no estás en ningún grupo. Crea uno e invita a tus amigos, o únete con un código.
          </p>
        ) : (
          grupos.map((g) => <TarjetaGrupo key={g.id} grupo={g} onAbrir={() => onAbrir(g.id)} />)
        )}
      </section>

      <NuevoGrupo onCreado={onAbrir} />
    </div>
  );
}

function Perfil() {
  const { usuario, cambiarNombre, cerrarSesion } = useCuenta();
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(usuario?.nombre ?? "");
  if (!usuario) return null;

  const guardar = async () => {
    audioManager.playSfxBoton();
    if (nombre.trim() && nombre.trim() !== usuario.nombre) await cambiarNombre(nombre.trim());
    setEditando(false);
  };

  return (
    <div className="flex items-center gap-3 rounded-md border border-white/10 bg-black/25 px-4 py-3">
      <Avatar foto={usuario.foto} nombre={usuario.nombre} tam={44} />
      <div className="min-w-0 flex-1">
        {editando ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void guardar();
            }}
          >
            <input className={CAMPO} value={nombre} maxLength={20} autoFocus onChange={(e) => setNombre(e.target.value)} />
            <button type="submit" className={BOTON_PRINCIPAL} style={ESTILO_PRINCIPAL}>
              ✓
            </button>
          </form>
        ) : (
          <>
            <p className="truncate font-display text-base text-[color:var(--color-parchment)]">{usuario.nombre}</p>
            <div className="flex gap-3 text-[11px] text-[color:var(--color-muted)]">
              <button
                onClick={() => {
                  setNombre(usuario.nombre);
                  setEditando(true);
                }}
                className="underline-offset-2 hover:underline"
              >
                Cambiar nombre
              </button>
              <button
                onClick={() => {
                  audioManager.playSfxBoton();
                  cerrarSesion();
                }}
                className="underline-offset-2 hover:underline"
              >
                Cerrar sesión
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function TarjetaGrupo({ grupo, onAbrir }: { grupo: GrupoResumen; onAbrir: () => void }) {
  return (
    <motion.button
      onClick={() => {
        audioManager.playSfxBoton();
        onAbrir();
      }}
      className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-black/25 px-4 py-3 text-left"
      whileTap={{ scale: 0.98 }}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="text-xl">🏆</span>
        <span className="min-w-0">
          <span className="block truncate font-display text-sm text-[color:var(--color-parchment)]">{grupo.nombre}</span>
          <span className="text-[11px] text-[color:var(--color-muted)]">
            {grupo.miembros === 1 ? "1 miembro" : `${grupo.miembros} miembros`}
          </span>
        </span>
      </span>
      <span className="text-xs text-[color:var(--color-eclipse-gold)]">Ver podio →</span>
    </motion.button>
  );
}

function NuevoGrupo({ onCreado }: { onCreado: (id: string) => void }) {
  const { crearGrupo, unirseAGrupo } = useCuenta();
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const crear = async () => {
    audioManager.playSfxBoton();
    setOcupado(true);
    const g = await crearGrupo(nombre.trim());
    setOcupado(false);
    if (g) {
      setNombre("");
      onCreado(g.id);
    }
  };
  const unirse = async () => {
    audioManager.playSfxBoton();
    setOcupado(true);
    const g = await unirseAGrupo(codigo.trim());
    setOcupado(false);
    if (g) {
      setCodigo("");
      onCreado(g.id);
    }
  };

  return (
    <section className="flex flex-col gap-3 rounded-md border border-white/10 bg-black/20 px-4 py-4">
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void crear();
        }}
      >
        <label className="text-[11px] tracking-wide text-[color:var(--color-muted)]">Crear un grupo</label>
        <div className="flex gap-2">
          <input className={CAMPO} placeholder="Nombre del grupo" value={nombre} maxLength={MAX_NOMBRE_GRUPO} onChange={(e) => setNombre(e.target.value)} />
          <button type="submit" disabled={!nombre.trim() || ocupado} className={`${BOTON_PRINCIPAL} shrink-0`} style={ESTILO_PRINCIPAL}>
            Crear
          </button>
        </div>
      </form>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void unirse();
        }}
      >
        <label className="text-[11px] tracking-wide text-[color:var(--color-muted)]">Unirse con un código</label>
        <div className="flex gap-2">
          <input
            className={`${CAMPO} uppercase tracking-[0.3em]`}
            placeholder="ABCDEF"
            value={codigo}
            maxLength={10}
            onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
          />
          <button type="submit" disabled={codigo.length < 4 || ocupado} className={`${BOTON_SECUNDARIO} shrink-0`} style={ESTILO_SECUNDARIO}>
            Unirse
          </button>
        </div>
      </form>
    </section>
  );
}

/* ---------------- Podio de un grupo ---------------- */

const MEDALLAS = [
  { color: "#e8c468", alto: 92, etiqueta: "1.º" },
  { color: "#c9d1dc", alto: 68, etiqueta: "2.º" },
  { color: "#d08a52", alto: 52, etiqueta: "3.º" },
];

function VistaPodio({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const { podio, salirDeGrupo, usuario } = useCuenta();
  const [datos, setDatos] = useState<PodioGrupo | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);

  useEffect(() => {
    let vivo = true;
    void podio(id).then((d) => vivo && setDatos(d));
    return () => {
      vivo = false;
    };
  }, [id, podio]);

  if (!datos) return <p className="text-sm text-[color:var(--color-muted)]">Cargando el podio…</p>;
  const { grupo, filas } = datos;
  const conPartidas = filas.some((f) => f.partidas > 0);
  // El podio: 2.º, 1.º, 3.º (el primero en el centro).
  const tres = filas.filter((f) => f.partidas > 0).slice(0, 3);
  const ordenPodio = [tres[1], tres[0], tres[2]].map((f, i) => (f ? { fila: f, puesto: [1, 0, 2][i] } : null));

  const invitar = async () => {
    audioManager.playSfxBoton();
    const enlace = `${window.location.origin}${window.location.pathname}?grupo=${grupo.codigo}`;
    const r = await compartirEnlace(enlace, "Immernacht", `¡Únete a mi grupo "${grupo.nombre}" en Immernacht! Código: ${grupo.codigo}`);
    if (r === "copiado") {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    }
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="text-center">
        <h3 className="font-display text-lg tracking-wide text-[color:var(--color-parchment)]">{grupo.nombre}</h3>
        <p className="mt-1 text-[11px] text-[color:var(--color-muted)]">
          Código <span className="font-display tracking-[0.25em] text-[color:var(--color-eclipse-gold)]">{grupo.codigo}</span> ·{" "}
          {grupo.miembros === 1 ? "1 miembro" : `${grupo.miembros} miembros`}
        </p>
        <button onClick={() => void invitar()} className={`${BOTON_PRINCIPAL} mt-3`} style={ESTILO_PRINCIPAL}>
          {copiado ? "¡Enlace copiado!" : "Invitar amigos"}
        </button>
      </div>

      {conPartidas ? (
        <div className="flex items-end justify-center gap-2 pt-2">
          {ordenPodio.map((x, i) =>
            x ? <Escalon key={x.fila.id} fila={x.fila} puesto={x.puesto} soyYo={x.fila.id === usuario?.id} retraso={i} /> : <div key={i} className="w-24" />,
          )}
        </div>
      ) : (
        <p className="rounded-md border border-dashed border-white/15 px-4 py-5 text-center text-xs leading-relaxed text-[color:var(--color-muted)]">
          Aún no hay partidas entre miembros de este grupo. Cuando dos o más jueguen una partida en línea con la sesión iniciada, aparecerá aquí
          quién gana.
        </p>
      )}

      <div className="overflow-hidden rounded-md border border-white/10">
        <div className="grid grid-cols-[2rem_1fr_4rem_4rem] bg-black/40 px-3 py-2 text-[10px] tracking-wide text-[color:var(--color-muted)]">
          <span>#</span>
          <span>Jugador</span>
          <span className="text-right">Victorias</span>
          <span className="text-right">Partidas</span>
        </div>
        {filas.map((f, i) => (
          <div
            key={f.id}
            className="grid grid-cols-[2rem_1fr_4rem_4rem] items-center border-t border-white/5 px-3 py-2 text-sm"
            style={f.id === usuario?.id ? { background: "rgba(232,196,104,0.07)" } : undefined}
          >
            <span className="text-xs text-[color:var(--color-muted)]">{i + 1}</span>
            <span className="flex min-w-0 items-center gap-2">
              <Avatar foto={f.foto} nombre={f.nombre} tam={24} />
              <span className="truncate text-[color:var(--color-parchment)]">{f.nombre}</span>
            </span>
            <span className="text-right font-display text-[color:var(--color-eclipse-gold)]">{f.victorias}</span>
            <span className="text-right text-xs text-[color:var(--color-parchment-dim)]">{f.partidas}</span>
          </div>
        ))}
      </div>

      <div className="flex justify-center">
        {confirmarSalida ? (
          <div className="flex items-center gap-2 text-xs text-[color:var(--color-parchment-dim)]">
            ¿Salir de este grupo?
            <button
              className="rounded-sm border border-red-400/50 px-3 py-1.5 text-red-200"
              onClick={async () => {
                audioManager.playSfxBoton();
                await salirDeGrupo(grupo.id);
                onCerrar();
              }}
            >
              Sí, salir
            </button>
            <button className="rounded-sm border border-white/15 px-3 py-1.5" onClick={() => setConfirmarSalida(false)}>
              No
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmarSalida(true)} className="text-[11px] text-[color:var(--color-muted)] underline-offset-2 hover:underline">
            Salir del grupo
          </button>
        )}
      </div>
    </div>
  );
}

function Escalon({ fila, puesto, soyYo, retraso }: { fila: FilaPodio; puesto: number; soyYo: boolean; retraso: number }) {
  const m = MEDALLAS[puesto];
  return (
    <motion.div
      className="flex w-24 flex-col items-center gap-1.5"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 * retraso }}
    >
      {puesto === 0 && <span className="text-lg">👑</span>}
      <Avatar foto={fila.foto} nombre={fila.nombre} tam={puesto === 0 ? 52 : 42} borde={m.color} />
      <span className="max-w-full truncate text-xs" style={{ color: soyYo ? "var(--color-eclipse-gold)" : "var(--color-parchment)" }}>
        {fila.nombre}
      </span>
      <div
        className="flex w-full flex-col items-center justify-start rounded-t-sm pt-2"
        style={{
          height: m.alto,
          background: `linear-gradient(180deg, color-mix(in srgb, ${m.color} 38%, transparent) 0%, color-mix(in srgb, ${m.color} 8%, transparent) 100%)`,
          borderTop: `2px solid ${m.color}`,
        }}
      >
        <span className="font-display text-sm" style={{ color: m.color }}>
          {m.etiqueta}
        </span>
        <span className="text-[11px] text-[color:var(--color-parchment-dim)]">
          {fila.victorias} {fila.victorias === 1 ? "victoria" : "victorias"}
        </span>
      </div>
    </motion.div>
  );
}

/* ---------------- Piezas ---------------- */

function Avatar({ foto, nombre, tam, borde }: { foto: string | null; nombre: string; tam: number; borde?: string }) {
  const [rota, setRota] = useState(false);
  const estilo = { width: tam, height: tam, border: borde ? `2px solid ${borde}` : "1px solid rgba(255,255,255,0.15)" };
  if (foto && !rota) {
    return <img src={foto} alt="" referrerPolicy="no-referrer" className="shrink-0 rounded-full object-cover" style={estilo} onError={() => setRota(true)} />;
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

function Fondo({ children }: { children: ReactNode }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-noise" style={{ background: "var(--color-void-deep)" }}>
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(130% 90% at 50% 20%, #2b2140 0%, var(--color-void) 55%, var(--color-void-deep) 100%)" }}
      />
      <StarField count={40} />
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 0 140px 40px rgba(0,0,0,0.75)" }} />
      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-none">
        <div className="relative mx-auto flex min-h-full w-full max-w-md flex-col items-center justify-center px-5 pb-10 pt-16">{children}</div>
      </div>
    </div>
  );
}
