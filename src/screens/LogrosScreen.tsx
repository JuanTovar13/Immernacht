import { useEffect, useMemo, useState } from "react";
import { useGameStore } from "../game/store";
import { useCuenta } from "../game/cuenta";
import {
  BONO_DIARIO,
  CATEGORIAS,
  ESQUIRLAS_DIFICULTAD,
  LOGROS,
  MAX_VITRINA,
  PAGO_PARTIDA,
  PAGO_VICTORIA,
  PARTIDAS_PAGADAS_DIA,
  esquirlasNivel,
  umbral,
  type DefLogro,
  type LogroGanado,
} from "../game/logros";
import { audioManager } from "../audio/audioManager";
import { BotonVolverEsquina, ErrorCuenta, FondoCuenta } from "../components/cuenta/piezas";
import { Esquirlas, IconoEsquirla, Insignia, colorLogro } from "../components/cuenta/Insignias";

/** Pantalla de logros (desde el perfil y Grupos y Amigos). */
export function LogrosScreen() {
  const irA = useGameStore((s) => s.irA);
  const usuario = useCuenta((s) => s.usuario);

  useEffect(() => {
    audioManager.playMusicaAmbiental("/audio/musica/intro-loop.mp3");
  }, []);

  const volver = (
    <BotonVolverEsquina
      texto="Volver"
      etiqueta="Volver"
      onClick={() => {
        audioManager.playSfxBoton();
        irA(usuario ? "perfil" : "cuenta");
      }}
    />
  );

  return (
    <FondoCuenta esquina={volver} ancho>
      <ContenidoLogros activo />
    </FondoCuenta>
  );
}

/**
 * Todos los logros: los ganados, lo que falta para el siguiente nivel y cómo conseguir el resto.
 * Solo con `activo` se cargan del servidor y se marcan como vistos (el panel deslizable del
 * menú lo monta antes de que se abra).
 */
export function ContenidoLogros({ activo }: { activo: boolean }) {
  const { usuario, logros, cargarLogros, guardarVitrina, marcarLogrosVistos } = useCuenta();
  /** Los que eran nuevos al abrir la lista (se siguen marcando aunque ya se avisó al servidor). */
  const [nuevos, setNuevos] = useState<Set<string> | null>(null);
  const [pedidos, setPedidos] = useState(false);

  useEffect(() => {
    if (!activo) return;
    setNuevos(null);
    setPedidos(false);
    void cargarLogros().then(() => setPedidos(true));
  }, [activo, cargarLogros]);

  useEffect(() => {
    if (!activo || !pedidos || !logros || nuevos) return;
    setNuevos(new Set(logros.logros.filter((l) => !l.visto).map((l) => l.id)));
    void marcarLogrosVistos();
  }, [activo, pedidos, logros, nuevos, marcarLogrosVistos]);

  const ganados = useMemo(() => new Map<string, LogroGanado>((logros?.logros ?? []).map((l) => [l.id, l])), [logros]);
  const vitrina = logros?.vitrina ?? [];

  const fijar = (id: string) => {
    audioManager.playSfxBoton();
    const siguiente = vitrina.includes(id) ? vitrina.filter((x) => x !== id) : vitrina.length < MAX_VITRINA ? [...vitrina, id] : null;
    if (siguiente) void guardarVitrina(siguiente);
  };

  return (
    <>
      <h2 className="mb-1 text-center font-display text-xl tracking-wide text-[color:var(--color-eclipse-gold)]">Logros</h2>
      <ErrorCuenta />

      {usuario ? (
        <div className="mb-3 flex flex-col items-center gap-1">
          <Esquirlas n={logros?.esquirlas ?? usuario.esquirlas} className="text-lg" />
          <p className="text-[11px] text-[color:var(--color-muted)]">
            Esquirlas Lunares · {ganados.size} de {LOGROS.length} logros
          </p>
        </div>
      ) : (
        <p className="mb-3 text-center text-xs text-[color:var(--color-parchment-dim)]">Inicia sesión para ganar logros y Esquirlas Lunares.</p>
      )}

      <div className="mb-4 w-full max-w-md rounded-md border border-white/10 bg-black/25 px-3 py-2.5 text-[11px] leading-relaxed text-[color:var(--color-parchment-dim)]">
        Se ganan en partidas <b>en línea</b> con al menos otra persona, jugadas hasta el final. Cada día, la primera partida da{" "}
        <b>{BONO_DIARIO}</b> esquirlas y las primeras {PARTIDAS_PAGADAS_DIA} dan <b>{PAGO_PARTIDA}</b> ({PAGO_VICTORIA} si ganas).
        {usuario && <> Toca la estrella de un logro para mostrarlo en tu perfil (hasta {MAX_VITRINA}).</>}
      </div>

      {usuario && !logros ? (
        <p className="py-6 text-sm text-[color:var(--color-muted)]">Cargando…</p>
      ) : (
        <div className="flex w-full flex-col gap-5">
          {CATEGORIAS.map((c) => (
            <section key={c.id} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <h3 className="text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-eclipse-gold)] sm:col-span-2">{c.nombre}</h3>
              {LOGROS.filter((l) => l.categoria === c.id).map((l) => (
                <TarjetaLogro
                  key={l.id}
                  logro={l}
                  ganado={ganados.get(l.id)}
                  progreso={logros?.progreso[l.id]}
                  nuevo={!!nuevos?.has(l.id)}
                  enVitrina={vitrina.includes(l.id)}
                  puedeFijar={!!usuario && (vitrina.includes(l.id) || vitrina.length < MAX_VITRINA)}
                  onFijar={() => fijar(l.id)}
                  conDatos={!!logros}
                />
              ))}
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function TarjetaLogro({
  logro: l,
  ganado,
  progreso,
  nuevo,
  enVitrina,
  puedeFijar,
  onFijar,
  conDatos,
}: {
  conDatos: boolean;
  logro: DefLogro;
  ganado?: LogroGanado;
  progreso?: number;
  nuevo: boolean;
  enVitrina: boolean;
  puedeFijar: boolean;
  onFijar: () => void;
}) {
  const incremental = l.base !== undefined;
  const nivel = ganado?.nivel ?? 0;
  const oculto = l.dificultad === "secreto" && !ganado;
  const color = colorLogro(l);

  // Incremental: lo que lleva desde el nivel actual hacia el siguiente.
  // De una sola vez: de 0 a la meta (ganado = completo). Sin sesión no hay progreso que mostrar.
  let barra: { desde: number; hasta: number; valor: number } | null = null;
  if (incremental && progreso !== undefined) {
    barra = { desde: umbral(l.base!, nivel), hasta: umbral(l.base!, nivel + 1), valor: progreso };
  } else if (!incremental && l.meta && !oculto && (progreso !== undefined || ganado || conDatos)) {
    barra = { desde: 0, hasta: l.meta, valor: ganado ? l.meta : Math.min(progreso ?? 0, l.meta) };
  }
  const premio = incremental ? esquirlasNivel(nivel + 1) : ESQUIRLAS_DIFICULTAD[l.dificultad ?? "facil"];

  return (
    <div
      className="flex min-w-0 items-center gap-3 rounded-md border px-3 py-2.5"
      style={{
        borderColor: ganado ? `color-mix(in srgb, ${color} 45%, transparent)` : "rgba(255,255,255,0.08)",
        background: ganado ? `linear-gradient(90deg, color-mix(in srgb, ${color} 10%, rgba(10,10,18,0.85)), rgba(8,8,16,0.85))` : "rgba(0,0,0,0.25)",
      }}
    >
      <Insignia id={l.id} nivel={nivel} tam={46} bloqueado={!ganado} oculto={oculto} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 font-display text-sm leading-tight" style={{ color: ganado ? "var(--color-parchment)" : "var(--color-parchment-dim)" }}>
          {oculto ? "Logro secreto" : l.nombre}
          {incremental && nivel > 0 && <span className="text-[10px] tracking-wide" style={{ color }}>Nivel {nivel}</span>}
          {nuevo && <span className="rounded-full bg-[color:var(--color-eclipse-gold)] px-1.5 py-px text-[9px] font-bold uppercase tracking-wider text-[#1a1206]">Nuevo</span>}
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-[color:var(--color-muted)]">{oculto ? "Se revela cuando lo consigues." : l.como}</p>
        {barra && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.min(100, (100 * (barra.valor - barra.desde)) / (barra.hasta - barra.desde))}%`, background: color }}
              />
            </div>
            <span className="shrink-0 text-[10px] tabular-nums text-[color:var(--color-parchment-dim)]">
              {l.record && !ganado ? "Mejor: " : ""}
              {barra.valor} / {barra.hasta}
              {l.unidad ? ` ${l.unidad}` : ""}
            </span>
          </div>
        )}
        {(!ganado || incremental) && (
          <p className="mt-1 flex items-center gap-1 text-[10px] text-[#9fb8e6]">
            <IconoEsquirla className="h-3 w-3" />
            {premio} {incremental ? `al nivel ${nivel + 1}` : ""}
          </p>
        )}
      </div>
      {ganado && (
        <button
          onClick={onFijar}
          disabled={!puedeFijar}
          className="shrink-0 p-1.5 text-lg leading-none disabled:opacity-25"
          style={{ color: enVitrina ? "var(--color-eclipse-gold)" : "rgba(255,255,255,0.35)" }}
          aria-pressed={enVitrina}
          aria-label={enVitrina ? `Quitar ${l.nombre} del perfil` : `Mostrar ${l.nombre} en el perfil`}
          title={enVitrina ? "Quitar del perfil" : "Mostrar en el perfil"}
        >
          {enVitrina ? "★" : "☆"}
        </button>
      )}
    </div>
  );
}
