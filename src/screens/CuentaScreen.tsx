import { motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useGameStore } from "../game/store";
import { GOOGLE_CLIENT_ID, cargarGoogle, useCuenta } from "../game/cuenta";
import { MAX_CLAVE, MAX_NOMBRE_GRUPO, MIN_CLAVE, type FilaPodio, type GrupoResumen, type PerfilBreve, type PodioGrupo } from "../game/online/protocolo";
import { compartirEnlace } from "../game/portapapeles";
import { audioManager } from "../audio/audioManager";
import {
  Avatar,
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  BotonVolverEsquina,
  CAMPO,
  ESTILO_PRINCIPAL,
  ESTILO_SECUNDARIO,
  ErrorCuenta,
  FondoCuenta,
  IconoNo,
  IconoSi,
} from "../components/cuenta/piezas";
import { ModalPerfil } from "../components/cuenta/ModalPerfil";
import { IcCorona, IcTrofeo } from "../components/Iconos";

type Pestana = "amigos" | "grupos";

/** Grupos y Amigos (o, sin sesión, la pantalla de iniciar sesión). */
export function CuentaScreen() {
  const irA = useGameStore((s) => s.irA);
  const { usuario, token, cargando, cargar, grupoPendiente } = useCuenta();
  const [grupoAbierto, setGrupoAbierto] = useState<string | null>(null);
  const [pestana, setPestana] = useState<Pestana>(grupoPendiente ? "grupos" : "amigos");
  const [perfilAbierto, setPerfilAbierto] = useState<string | null>(null);

  useEffect(() => {
    audioManager.playMusicaAmbiental("/audio/musica/intro-loop.mp3");
    void cargar();
  }, [cargar]);

  const volver = () => {
    audioManager.playSfxBoton();
    if (grupoAbierto) setGrupoAbierto(null);
    else irA("preparacion");
  };

  const conSesion = !!(token && usuario);

  // Al iniciar sesión aquí se vuelve al inicio (salvo si se llegó con un enlace de invitación a un grupo).
  const sinSesionAlEntrar = useRef(!conSesion);
  useEffect(() => {
    if (conSesion && sinSesionAlEntrar.current && !grupoPendiente) irA("preparacion");
  }, [conSesion, grupoPendiente, irA]);

  return (
    <FondoCuenta
      esquina={<BotonVolverEsquina onClick={volver} texto={grupoAbierto ? "Grupos" : "Menú"} etiqueta={grupoAbierto ? "Volver a tus grupos" : "Volver al menú"} />}
    >
      <h2 className="mb-1 text-center font-display text-xl tracking-wide text-[color:var(--color-eclipse-gold)]">
        {conSesion ? "Grupos y Amigos" : "Iniciar sesión"}
      </h2>
      <p className="mb-6 max-w-xs text-center text-xs text-[color:var(--color-muted)]">
        {conSesion
          ? "Tus amigos y tus grupos: cada victoria en línea entre miembros de un grupo suma en su podio."
          : "Con una cuenta puedes tener amigos, crear grupos y llevar el podio de tus victorias en línea."}
      </p>

      <ErrorCuenta />

      {!conSesion ? (
        cargando || token ? (
          <p className="text-sm text-[color:var(--color-muted)]">Cargando…</p>
        ) : (
          <IniciarSesion />
        )
      ) : grupoAbierto ? (
        <VistaPodio id={grupoAbierto} onCerrar={() => setGrupoAbierto(null)} onVerPerfil={setPerfilAbierto} />
      ) : (
        <div className="flex w-full flex-col gap-5">
          <MiTarjeta />
          <div className="grid grid-cols-2 rounded-sm border border-white/10 bg-black/30 p-1">
            {(["amigos", "grupos"] as const).map((p) => (
              <button
                key={p}
                onClick={() => {
                  audioManager.playSfxBoton();
                  setPestana(p);
                }}
                className="rounded-sm py-2 font-display text-xs tracking-wide transition-colors"
                style={
                  pestana === p
                    ? { background: "rgba(232,196,104,0.14)", color: "var(--color-eclipse-gold)" }
                    : { color: "var(--color-parchment-dim)" }
                }
                aria-pressed={pestana === p}
              >
                {p === "amigos" ? "Amigos" : "Grupos"}
              </button>
            ))}
          </div>
          {pestana === "amigos" ? <PanelAmigos onVerPerfil={setPerfilAbierto} /> : <PanelGrupos onAbrir={setGrupoAbierto} />}
        </div>
      )}

      <ModalPerfil id={perfilAbierto} onCerrar={() => setPerfilAbierto(null)} />
    </FondoCuenta>
  );
}

/* ---------------- Sin sesión ---------------- */

function IniciarSesion() {
  const [modo, setModo] = useState<"entrar" | "registro">("entrar");
  const { entrarConClave, registrarse, cargando, limpiarError } = useCuenta();
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  const enviar = async () => {
    audioManager.playSfxBoton();
    setAviso(null);
    const u = usuario.trim().toLowerCase();
    if (modo === "registro") {
      if (!/^[a-z0-9_.]{3,20}$/.test(u)) return setAviso("El usuario debe tener de 3 a 20 letras, números, puntos o guiones bajos (sin espacios ni tildes).");
      if (clave.length < MIN_CLAVE) return setAviso(`La contraseña debe tener al menos ${MIN_CLAVE} caracteres.`);
      if (clave !== repetir) return setAviso("Las contraseñas no coinciden.");
      await registrarse(u, clave);
    } else {
      await entrarConClave(u, clave);
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-4 rounded-md border border-white/10 bg-black/25 px-5 py-6">
      <BotonGoogle />

      <div className="flex w-full items-center gap-3 text-[11px] text-[color:var(--color-muted)]">
        <span className="h-px flex-1 bg-white/10" />o con usuario y contraseña<span className="h-px flex-1 bg-white/10" />
      </div>

      <div className="grid w-full grid-cols-2 rounded-sm border border-white/10 bg-black/30 p-1">
        {(["entrar", "registro"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setModo(m);
              setAviso(null);
              limpiarError();
            }}
            className="rounded-sm py-1.5 font-display text-[11px] tracking-wide"
            style={modo === m ? { background: "rgba(232,196,104,0.14)", color: "var(--color-eclipse-gold)" } : { color: "var(--color-parchment-dim)" }}
            aria-pressed={modo === m}
          >
            {m === "entrar" ? "Entrar" : "Crear cuenta"}
          </button>
        ))}
      </div>

      <form
        className="flex w-full flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
      >
        <input
          className={CAMPO}
          placeholder="Usuario"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={usuario}
          maxLength={20}
          onChange={(e) => setUsuario(e.target.value.replace(/\s/g, ""))}
        />
        <input
          className={CAMPO}
          type="password"
          placeholder="Contraseña"
          autoComplete={modo === "registro" ? "new-password" : "current-password"}
          value={clave}
          maxLength={MAX_CLAVE}
          onChange={(e) => setClave(e.target.value)}
        />
        {modo === "registro" && (
          <input
            className={CAMPO}
            type="password"
            placeholder="Repite la contraseña"
            autoComplete="new-password"
            value={repetir}
            maxLength={MAX_CLAVE}
            onChange={(e) => setRepetir(e.target.value)}
          />
        )}
        {aviso && <p className="text-xs text-red-200">{aviso}</p>}
        <button type="submit" disabled={!usuario || !clave || cargando} className={BOTON_PRINCIPAL} style={ESTILO_PRINCIPAL}>
          {cargando ? "…" : modo === "entrar" ? "Entrar" : "Crear cuenta"}
        </button>
      </form>

      <p className="text-center text-[11px] leading-snug text-[color:var(--color-muted)]">
        {modo === "registro"
          ? "Guarda bien tu contraseña: sin correo no hay forma de recuperarla."
          : "Es opcional: puedes seguir jugando en línea como invitado."}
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

/* ---------------- Con sesión ---------------- */

/** Tu foto, tu nombre y los enlaces a tu perfil y tus logros. */
function MiTarjeta() {
  const usuario = useCuenta((s) => s.usuario);
  const irA = useGameStore((s) => s.irA);
  if (!usuario) return null;
  return (
    <div className="flex items-center gap-3 rounded-md border border-white/10 bg-black/25 px-4 py-3">
      <Avatar foto={usuario.foto} marco={usuario.marco} icono={usuario.icono} nombre={usuario.nombre} tam={56} borde="color-mix(in srgb, var(--color-eclipse-gold) 60%, transparent)" />
      {/* El nombre arriba y los botones debajo: así el nombre no se queda sin espacio en pantallas estrechas. */}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="min-w-0">
          <p className="truncate font-display text-base text-[color:var(--color-parchment)]">{usuario.nombre}</p>
          {usuario.lema && <p className="truncate text-[11px] italic text-[color:var(--color-parchment-dim)]">“{usuario.lema}”</p>}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              audioManager.playSfxBoton();
              irA("perfil");
            }}
            className={`${BOTON_SECUNDARIO} flex-1 px-3 py-1.5`}
            style={ESTILO_SECUNDARIO}
          >
            Perfil
          </button>
          <button
            onClick={() => {
              audioManager.playSfxBoton();
              irA("logros");
            }}
            className={`${BOTON_SECUNDARIO} flex-1 px-3 py-1.5`}
            style={ESTILO_SECUNDARIO}
          >
            Logros
          </button>
        </div>
      </div>
    </div>
  );
}

function FilaPersona({ p, onVer, children }: { p: PerfilBreve; onVer: () => void; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-t border-white/5 px-3 py-2 first:border-t-0">
      <button
        onClick={() => {
          audioManager.playSfxBoton();
          onVer();
        }}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <Avatar foto={p.foto} marco={p.marco} icono={p.icono} nombre={p.nombre} tam={34} />
        <span className="truncate text-sm text-[color:var(--color-parchment)]">{p.nombre}</span>
      </button>
      {children}
    </div>
  );
}

function PanelAmigos({ onVerPerfil }: { onVerPerfil: (id: string) => void }) {
  const { amigos, cargarAmigos, responderSolicitud, quitarAmigo } = useCuenta();

  useEffect(() => {
    void cargarAmigos();
  }, [cargarAmigos]);

  return (
    <div className="flex flex-col gap-4">
      {amigos.recibidas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-sm tracking-wide text-[color:var(--color-eclipse-gold)]">Solicitudes</h3>
          <div className="overflow-hidden rounded-md border border-[color:var(--color-eclipse-gold)]/30 bg-black/25">
            {amigos.recibidas.map((p) => (
              <FilaPersona key={p.id} p={p} onVer={() => onVerPerfil(p.id)}>
                <button
                  onClick={() => void responderSolicitud(p.id, true)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-400/60 text-emerald-300"
                  aria-label={`Aceptar a ${p.nombre}`}
                >
                  <IconoSi />
                </button>
                <button
                  onClick={() => void responderSolicitud(p.id, false)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-red-400/50 text-red-300"
                  aria-label={`Rechazar a ${p.nombre}`}
                >
                  <IconoNo />
                </button>
              </FilaPersona>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="font-display text-sm tracking-wide text-[color:var(--color-parchment)]">
          Tus amigos {amigos.amigos.length > 0 && <span className="text-[color:var(--color-muted)]">({amigos.amigos.length})</span>}
        </h3>
        {amigos.amigos.length === 0 ? (
          <p className="rounded-md border border-dashed border-white/15 px-4 py-5 text-center text-xs leading-relaxed text-[color:var(--color-muted)]">
            Aún no tienes amigos. Al terminar una partida en línea puedes enviar una solicitud de amistad a los demás jugadores.
          </p>
        ) : (
          <div className="overflow-hidden rounded-md border border-white/10 bg-black/25">
            {amigos.amigos.map((p) => (
              <FilaPersona key={p.id} p={p} onVer={() => onVerPerfil(p.id)}>
                <span className="text-[11px] text-[color:var(--color-muted)]">Ver →</span>
              </FilaPersona>
            ))}
          </div>
        )}
      </section>

      {amigos.enviadas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-xs tracking-wide text-[color:var(--color-muted)]">Solicitudes enviadas</h3>
          <div className="overflow-hidden rounded-md border border-white/10 bg-black/20">
            {amigos.enviadas.map((p) => (
              <FilaPersona key={p.id} p={p} onVer={() => onVerPerfil(p.id)}>
                <button onClick={() => void quitarAmigo(p.id)} className="shrink-0 text-[11px] text-[color:var(--color-muted)] underline-offset-2 hover:underline">
                  Cancelar
                </button>
              </FilaPersona>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PanelGrupos({ onAbrir }: { onAbrir: (id: string) => void }) {
  const { usuario, grupos, grupoPendiente, unirseAGrupo } = useCuenta();

  // Invitación por enlace: se une en cuanto hay sesión y abre el podio del grupo.
  useEffect(() => {
    if (!grupoPendiente) return;
    void unirseAGrupo(grupoPendiente).then((g) => g && onAbrir(g.id));
  }, [grupoPendiente, unirseAGrupo, onAbrir]);

  if (!usuario) return null;
  return (
    <div className="flex w-full flex-col gap-5">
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
        <IcTrofeo tam={22} className="text-[color:var(--color-eclipse-gold)]" />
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

function VistaPodio({ id, onCerrar, onVerPerfil }: { id: string; onCerrar: () => void; onVerPerfil: (id: string) => void }) {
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
          <button
            key={f.id}
            onClick={() => {
              audioManager.playSfxBoton();
              onVerPerfil(f.id);
            }}
            className="grid w-full grid-cols-[2rem_1fr_4rem_4rem] items-center border-t border-white/5 px-3 py-2 text-left text-sm"
            style={f.id === usuario?.id ? { background: "rgba(232,196,104,0.07)" } : undefined}
          >
            <span className="text-xs text-[color:var(--color-muted)]">{i + 1}</span>
            <span className="flex min-w-0 items-center gap-2">
              <Avatar foto={f.foto} marco={f.marco} icono={f.icono} nombre={f.nombre} tam={24} />
              <span className="truncate text-[color:var(--color-parchment)]">{f.nombre}</span>
            </span>
            <span className="text-right font-display text-[color:var(--color-eclipse-gold)]">{f.victorias}</span>
            <span className="text-right text-xs text-[color:var(--color-parchment-dim)]">{f.partidas}</span>
          </button>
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
      {puesto === 0 && <IcCorona tam={20} className="text-[color:var(--color-eclipse-gold)]" />}
      <Avatar foto={fila.foto} marco={fila.marco} icono={fila.icono} nombre={fila.nombre} tam={puesto === 0 ? 52 : 42} borde={m.color} />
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
