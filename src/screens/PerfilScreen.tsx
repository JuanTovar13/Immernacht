import { useEffect, useState } from "react";
import { useGameStore } from "../game/store";
import { useCuenta } from "../game/cuenta";
import { MAX_CLAVE, MAX_LEMA, MIN_CLAVE, type PerfilPublico } from "../game/online/protocolo";
import { ORDEN_RAZAS, RAZAS, type RazaId } from "../game/types";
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
} from "../components/cuenta/piezas";
import { BotonBorrarCuenta } from "../components/cuenta/BorrarCuenta";
import { Esquirlas, Vitrina } from "../components/cuenta/Insignias";
import { PestanaHabilidades } from "../components/habilidades/PestanaHabilidades";
import { PestanaAspecto } from "../components/cuenta/PestanaAspecto";

/** Tu perfil: foto, nombre, lema, raza favorita, contraseña y cerrar sesión. */
export function PerfilScreen() {
  const irA = useGameStore((s) => s.irA);
  const { usuario, guardarPerfil, cerrarSesion, perfil, cargarLogros, altar, cargarAltar } = useCuenta();
  useEffect(() => {
    if (usuario && !altar) void cargarAltar();
  }, [usuario, altar, cargarAltar]);
  const [nombre, setNombre] = useState(usuario?.nombre ?? "");
  const [lema, setLema] = useState(usuario?.lema ?? "");
  const [raza, setRaza] = useState<RazaId | null>(usuario?.raza ?? null);
  const [guardado, setGuardado] = useState(false);
  const [numeros, setNumeros] = useState<PerfilPublico | null>(null);
  const [pestana, setPestana] = useState<"perfil" | "aspecto" | "habilidades">("perfil");

  useEffect(() => {
    audioManager.playMusicaAmbiental("/audio/musica/intro-loop.mp3");
  }, []);

  const uid = usuario?.id;
  useEffect(() => {
    if (!uid) return;
    let vivo = true;
    void perfil(uid).then((p) => vivo && setNumeros(p));
    // Revisa los logros (amigos, grupos, partidas de antes) y trae las esquirlas al día.
    void cargarLogros();
    return () => {
      vivo = false;
    };
  }, [uid, perfil, cargarLogros]);

  const volver = (
    <BotonVolverEsquina
      onClick={() => {
        audioManager.playSfxBoton();
        irA("preparacion");
      }}
    />
  );

  // Sin sesión (la cerró o caducó) no hay perfil que mostrar.
  if (!usuario) {
    return (
      <FondoCuenta esquina={volver}>
        <p className="text-sm text-[color:var(--color-muted)]">No has iniciado sesión.</p>
      </FondoCuenta>
    );
  }

  const cambios = nombre.trim() !== usuario.nombre || (lema.trim() || null) !== usuario.lema || raza !== usuario.raza;

  const guardar = async () => {
    audioManager.playSfxBoton();
    if (!nombre.trim()) return;
    const ok = await guardarPerfil({ nombre: nombre.trim(), lema: lema.trim() || null, raza });
    if (ok) {
      setGuardado(true);
      setTimeout(() => setGuardado(false), 1800);
    }
  };

  return (
    <FondoCuenta esquina={volver}>
      <h2 className="mb-4 text-center font-display text-xl tracking-wide text-[color:var(--color-eclipse-gold)]">Tu perfil</h2>
      <div className="mb-5 grid w-full grid-cols-3 gap-1 rounded-sm border border-white/10 bg-black/30 p-1" role="tablist">
        {(["perfil", "aspecto", "habilidades"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={pestana === t}
            onClick={() => {
              audioManager.playSfxBoton();
              setPestana(t);
            }}
            className="rounded-sm py-1.5 font-display text-xs tracking-wide transition-colors"
            style={
              pestana === t
                ? { background: "rgba(232,196,104,0.16)", color: "var(--color-eclipse-gold)" }
                : { color: "var(--color-parchment-dim)" }
            }
          >
            {t === "perfil" ? "Perfil" : t === "aspecto" ? "Aspecto" : "Habilidades"}
          </button>
        ))}
      </div>
      {pestana === "habilidades" ? (
        <PestanaHabilidades />
      ) : pestana === "aspecto" ? (
        <PestanaAspecto />
      ) : (
      <>
      <ErrorCuenta />

      <div className="flex w-full flex-col items-center gap-2">
        <Avatar foto={usuario.foto} marco={usuario.marco} icono={usuario.icono} nombre={usuario.nombre} tam={104} borde="color-mix(in srgb, var(--color-eclipse-gold) 60%, transparent)" />
        {usuario.usuario && <p className="text-[11px] text-[color:var(--color-muted)]">Usuario: @{usuario.usuario}</p>}
      </div>

      {numeros && (
        <div className="mt-4 grid w-full grid-cols-2 gap-2 text-center">
          <div className="rounded-sm border border-white/10 bg-black/30 py-2">
            <p className="font-display text-xl text-[color:var(--color-eclipse-gold)]">{numeros.victorias}</p>
            <p className="text-[10px] text-[color:var(--color-muted)]">victorias en línea</p>
          </div>
          <div className="rounded-sm border border-white/10 bg-black/30 py-2">
            <p className="font-display text-xl text-[color:var(--color-parchment)]">{numeros.partidas}</p>
            <p className="text-[10px] text-[color:var(--color-muted)]">partidas en línea</p>
          </div>
        </div>
      )}

      <div className="mt-4 flex w-full flex-col items-center gap-3 rounded-md border border-white/10 bg-black/25 px-4 py-4">
        <div className="flex w-full items-center justify-between">
          <span className="text-[11px] tracking-wide text-[color:var(--color-muted)]">Esquirlas Lunares</span>
          <Esquirlas n={altar?.esquirlas ?? usuario.esquirlas} className="text-base" />
        </div>
        <div className="-mt-1 flex w-full items-center justify-between">
          <span className="text-[11px] tracking-wide text-[color:var(--color-muted)]">Ecos</span>
          <span className="font-display text-base tabular-nums" style={{ color: "#bfe0ff" }}>
            ◈ {(altar?.ecos ?? 0).toLocaleString("es")}
          </span>
        </div>
        {numeros && numeros.vitrina.length > 0 ? (
          <Vitrina logros={numeros.vitrina} />
        ) : (
          <p className="text-center text-[11px] text-[color:var(--color-muted)]">
            {numeros?.logros ? "Elige en tus logros hasta 3 para mostrarlos aquí." : "Aún no tienes logros: juega en línea con otras personas para ganarlos."}
          </p>
        )}
        <button
          onClick={() => {
            audioManager.playSfxBoton();
            irA("logros");
          }}
          className={`${BOTON_SECUNDARIO} w-full`}
          style={ESTILO_SECUNDARIO}
        >
          Ver todos los logros
        </button>
        <button
          onClick={() => {
            audioManager.playSfxBoton();
            irA("altar");
          }}
          className={`${BOTON_PRINCIPAL} w-full`}
          style={ESTILO_PRINCIPAL}
        >
          Altar del Eclipse
        </button>
      </div>

      <form
        className="mt-5 flex w-full flex-col gap-3 rounded-md border border-white/10 bg-black/25 px-4 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          void guardar();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] tracking-wide text-[color:var(--color-muted)]">Nombre (el que ven los demás)</span>
          <input className={CAMPO} value={nombre} maxLength={20} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="flex justify-between text-[11px] tracking-wide text-[color:var(--color-muted)]">
            <span>Lema</span>
            <span className="tabular-nums">
              {lema.length}/{MAX_LEMA}
            </span>
          </span>
          <input className={CAMPO} value={lema} maxLength={MAX_LEMA} placeholder="Una frase para tu perfil" onChange={(e) => setLema(e.target.value)} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] tracking-wide text-[color:var(--color-muted)]">Raza favorita</span>
          <div className="grid grid-cols-4 gap-2">
            {ORDEN_RAZAS.map((r) => {
              const activa = raza === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    audioManager.playSfxBoton();
                    setRaza(activa ? null : r);
                  }}
                  className="flex flex-col items-center gap-1 rounded-sm border px-1 py-2 text-[10px]"
                  style={{
                    borderColor: activa ? `var(${RAZAS[r].colorVar})` : "rgba(255,255,255,0.12)",
                    background: activa ? `color-mix(in srgb, var(${RAZAS[r].colorVar}) 16%, transparent)` : "transparent",
                    color: activa ? `var(${RAZAS[r].colorVar})` : "var(--color-parchment-dim)",
                  }}
                  aria-pressed={activa}
                >
                  <img src={RAZAS[r].logo} alt="" className="h-8 w-8 object-contain" style={{ opacity: activa ? 1 : 0.6 }} />
                  {RAZAS[r].nombre}
                </button>
              );
            })}
          </div>
        </div>
        <button type="submit" disabled={!cambios || !nombre.trim()} className={BOTON_PRINCIPAL} style={ESTILO_PRINCIPAL}>
          {guardado ? "¡Guardado!" : "Guardar cambios"}
        </button>
      </form>

      {usuario.usuario && <CambiarClave />}

      <button
        onClick={() => {
          audioManager.playSfxBoton();
          cerrarSesion();
          irA("preparacion");
        }}
        className="mt-5 rounded-sm border border-white/15 px-5 py-2 font-display text-xs tracking-wide text-[color:var(--color-parchment-dim)]"
      >
        Cerrar sesión
      </button>

      <BotonBorrarCuenta />
      </>
      )}
    </FondoCuenta>
  );
}

function CambiarClave() {
  const cambiarClave = useCuenta((s) => s.cambiarClave);
  const [abierto, setAbierto] = useState(false);
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetir, setRepetir] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [listo, setListo] = useState(false);

  if (!abierto) {
    return (
      <button
        onClick={() => {
          audioManager.playSfxBoton();
          setAbierto(true);
          setListo(false);
        }}
        className={`${BOTON_SECUNDARIO} mt-4`}
        style={ESTILO_SECUNDARIO}
      >
        {listo ? "Contraseña cambiada ✓ (se cerró en tus otros dispositivos)" : "Cambiar contraseña"}
      </button>
    );
  }

  return (
    <form
      className="mt-4 flex w-full flex-col gap-2.5 rounded-md border border-white/10 bg-black/25 px-4 py-4"
      onSubmit={async (e) => {
        e.preventDefault();
        audioManager.playSfxBoton();
        setAviso(null);
        if (nueva.length < MIN_CLAVE) return setAviso(`La contraseña nueva debe tener al menos ${MIN_CLAVE} caracteres.`);
        if (nueva !== repetir) return setAviso("Las contraseñas nuevas no coinciden.");
        if (await cambiarClave(actual, nueva)) {
          setActual("");
          setNueva("");
          setRepetir("");
          setListo(true);
          setAbierto(false);
        }
      }}
    >
      <span className="text-[11px] tracking-wide text-[color:var(--color-muted)]">Cambiar contraseña</span>
      <input className={CAMPO} type="password" placeholder="Contraseña actual" autoComplete="current-password" maxLength={MAX_CLAVE} value={actual} onChange={(e) => setActual(e.target.value)} />
      <input className={CAMPO} type="password" placeholder="Contraseña nueva" autoComplete="new-password" maxLength={MAX_CLAVE} value={nueva} onChange={(e) => setNueva(e.target.value)} />
      <input className={CAMPO} type="password" placeholder="Repite la nueva" autoComplete="new-password" maxLength={MAX_CLAVE} value={repetir} onChange={(e) => setRepetir(e.target.value)} />
      {aviso && <p className="text-xs text-red-200">{aviso}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={!actual || !nueva} className={`${BOTON_PRINCIPAL} flex-1`} style={ESTILO_PRINCIPAL}>
          Cambiar
        </button>
        <button type="button" onClick={() => setAbierto(false)} className="rounded-sm border border-white/15 px-4 text-xs text-[color:var(--color-parchment-dim)]">
          Cancelar
        </button>
      </div>
    </form>
  );
}
