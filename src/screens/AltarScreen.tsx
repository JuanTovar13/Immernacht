import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useGameStore } from "../game/store";
import { useCuenta } from "../game/cuenta";
import {
  ECOS_REPETIDO,
  INFO_RAREZA,
  INFO_TIPO,
  OBJETOS,
  OBJETO_POR_ID,
  PRECIO_DIEZ,
  PRECIO_ECOS,
  PRECIO_OFRENDA,
  PROBABILIDAD,
  RAREZAS,
  SUAVE_LEGENDARIO,
  SUBIDA_LEGENDARIO,
  TOPE_EPICO,
  TOPE_LEGENDARIO,
  probabilidadLegendario,
  type Objeto,
  type Rareza,
  type ResultadoOfrenda,
  type TipoObjeto,
} from "../game/objetos";
import { audioManager } from "../audio/audioManager";
import {
  Avatar,
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  BotonVolverEsquina,
  ErrorCuenta,
  ESTILO_PRINCIPAL,
  FondoCuenta,
} from "../components/cuenta/piezas";
import { InfoModal } from "../components/InfoModal";
import { EclipseEmblem } from "../components/EclipseEmblem";
import { Esquirlas } from "../components/cuenta/Insignias";
import { Dado } from "../components/digital/Dice";

const ORDEN_RAREZA: Record<Rareza, number> = { comun: 0, raro: 1, epico: 2, legendario: 3 };
const TIPOS: TipoObjeto[] = ["marco", "titulo", "dado"];
const pct = (p: number) => `${(p * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;

/** Altar del Eclipse como pantalla propia (desde la cuenta y el perfil). */
export function AltarScreen() {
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
    <FondoCuenta esquina={volver} ancho fijo santuario>
      <ContenidoAltar activo />
    </FondoCuenta>
  );
}

/**
 * Ofrendar Esquirlas, ver la colección, canjear con Ecos y equipar. Solo con `activo` se carga
 * del servidor (el panel deslizable del menú lo monta antes de que se abra).
 */
export function ContenidoAltar({ activo }: { activo: boolean }) {
  const irA = useGameStore((s) => s.irA);
  const { usuario, altar, cargarAltar, ofrendar } = useCuenta();
  const [resultados, setResultados] = useState<ResultadoOfrenda[] | null>(null);
  const [ofrendando, setOfrendando] = useState(false);
  const [ventana, setVentana] = useState<"coleccion" | "reglas" | null>(null);

  useEffect(() => {
    if (activo) void cargarAltar();
  }, [activo, cargarAltar]);

  const ofrecer = async (cantidad: 1 | 10) => {
    if (ofrendando) return;
    setOfrendando(true);
    audioManager.playSfxActivarEvento();
    const r = await ofrendar(cantidad);
    setOfrendando(false);
    if (r) setResultados(r);
  };

  if (!usuario) {
    return (
      <div className="flex h-full w-full max-w-md flex-col items-center justify-center gap-5 text-center">
        <TituloAltar />
        <div className="flex min-h-0 w-full flex-1 items-center justify-center" style={{ maxHeight: "13rem" }}>
          <PortalAltar activo={false} />
        </div>
        <p className="text-sm text-[color:var(--color-parchment-dim)]">
          Ofrenda Esquirlas Lunares al Portal y recibe marcos, títulos y dados. Inicia sesión para ofrendar.
        </p>
        <button
          onClick={() => {
            audioManager.playSfxBoton();
            irA("cuenta");
          }}
          className={BOTON_PRINCIPAL}
          style={ESTILO_PRINCIPAL}
        >
          Iniciar sesión
        </button>
      </div>
    );
  }

  const esquirlas = altar?.esquirlas ?? usuario.esquirlas;
  const mios = altar ? OBJETOS.filter((o) => altar.objetos.includes(o.id)).length : 0;
  return (
    <>
      {/* Todo cabe en la pantalla: el eclipse se encoge si falta alto, y la colección y las reglas van en ventanas. */}
      <div className="flex h-full w-full max-w-md flex-col items-center gap-3 sm:gap-4 bajita:max-w-3xl bajita:flex-row bajita:items-stretch bajita:gap-6">
        {/* Arriba (o a la izquierda en un celular acostado): el título, el saldo y el eclipse. */}
        <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-3 sm:gap-4">
          <div className="shrink-0 text-center">
            <TituloAltar />
            <p className="mt-1.5 font-display text-[11px] tracking-[0.18em] text-[color:var(--color-parchment-dim)] sm:text-xs [@media(max-height:620px)]:hidden">
              Ofrenda Esquirlas al Portal
            </p>
          </div>
          <ErrorCuenta />

          <div className="flex w-full shrink-0 items-center justify-around rounded-sm border px-4 py-2" style={PANEL}>
            <div className="flex flex-col items-center">
              <Esquirlas n={esquirlas} className="text-base" />
              <span className="text-[10px] text-[color:var(--color-muted)]">Esquirlas</span>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div className="flex flex-col items-center">
              <span className="font-display text-base" style={{ color: "#bfe0ff" }}>
                ◈ {altar?.ecos ?? 0}
              </span>
              <span className="text-[10px] text-[color:var(--color-muted)]">Ecos</span>
            </div>
          </div>

          <div className="flex min-h-0 w-full flex-1 items-center justify-center">
            <PortalAltar activo={ofrendando} />
          </div>
        </div>

        {/* Abajo (o a la derecha): ofrendar, la piedad y las ventanas de colección y reglas. */}
        <div className="flex w-full shrink-0 flex-col gap-3 sm:gap-4 bajita:flex-1 bajita:justify-center">
          <div className="flex w-full shrink-0 gap-3">
            {([1, 10] as const).map((n) => {
              const precio = n === 10 ? PRECIO_DIEZ : PRECIO_OFRENDA;
              return (
                <button
                  key={n}
                  disabled={!altar || ofrendando || esquirlas < precio}
                  onClick={() => void ofrecer(n)}
                  className={`${BOTON_PRINCIPAL} flex flex-1 flex-col items-center gap-0.5 py-3`}
                  style={{ ...ESTILO_PRINCIPAL, boxShadow: "0 0 24px rgba(232,196,104,0.15)" }}
                >
                  <span>Ofrendar ×{n}</span>
                  <Esquirlas n={precio} className="text-xs" />
                </button>
              );
            })}
          </div>

          {altar && <Piedad sinEpico={altar.piedad.sinEpico} sinLegendario={altar.piedad.sinLegendario} />}

          <div className="flex w-full shrink-0 gap-3">
            <button
              disabled={!altar}
              onClick={() => {
                audioManager.playSfxBoton();
                setVentana("coleccion");
              }}
              className={`${BOTON_SECUNDARIO} flex-1 py-3 text-sm`}
              style={ESTILO_COLECCION}
            >
              Colección · {mios}/{OBJETOS.length}
            </button>
            <button
              onClick={() => {
                audioManager.playSfxBoton();
                setVentana("reglas");
              }}
              className="flex-1 rounded-sm border px-4 py-3 font-display text-xs tracking-wide"
              style={{ borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 45%, transparent)", color: "var(--color-eclipse-gold)", background: "rgba(5,7,15,0.45)" }}
            >
              Probabilidades
            </button>
          </div>
        </div>
      </div>

      {createPortal(
        <>
          <InfoModal open={ventana === "coleccion"} onClose={() => setVentana(null)} capa="z-50" ancho>
            <Coleccion />
          </InfoModal>
          <InfoModal open={ventana === "reglas"} onClose={() => setVentana(null)} capa="z-50">
            <Probabilidades />
          </InfoModal>
        </>,
        document.body,
      )}

      {/* Fuera del contenido: dentro del menú deslizable, "fixed" quedaría atado al panel que se mueve. */}
      {createPortal(
        <AnimatePresence>{resultados && <Revelacion resultados={resultados} onCerrar={() => setResultados(null)} />}</AnimatePresence>,
        document.body,
      )}
    </>
  );
}

/** Fondo de los recuadros del Altar: el de las ventanas del juego, con borde dorado tenue. */
const PANEL = { background: "rgba(9,11,22,0.72)", borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 22%, transparent)" };

/** Igual que "Crear Sala Online" en el inicio. */
const ESTILO_COLECCION = {
  borderColor: "color-mix(in srgb, var(--arcano-bright) 70%, transparent)",
  background: "linear-gradient(180deg, rgba(178,127,232,0.14) 0%, rgba(178,127,232,0.03) 100%)",
};

/** El título con la letra y el dorado del de la portada. */
function TituloAltar() {
  return (
    <h1
      className="text-center text-2xl leading-tight tracking-wide sm:text-3xl"
      style={{
        fontFamily: "var(--font-decorative)",
        background: "linear-gradient(180deg, #fff3d1 0%, var(--color-eclipse-gold) 55%, var(--color-eclipse-gold-soft) 100%)",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        filter: "drop-shadow(0 2px 14px rgba(232,196,104,0.4))",
      }}
    >
      Altar del Eclipse
    </h1>
  );
}

/** El eclipse del altar: se aviva mientras el Portal responde a la ofrenda. */
function PortalAltar({ activo }: { activo: boolean }) {
  return (
    <motion.div
      className="relative flex aspect-square h-full max-h-52 min-h-20 items-center justify-center p-3"
      animate={activo ? { scale: [1, 1.07, 1] } : { scale: 1 }}
      transition={activo ? { duration: 0.9, repeat: Infinity } : { duration: 0.3 }}
    >
      <div
        className="absolute inset-[12%] rounded-full"
        style={{ boxShadow: activo ? "0 0 80px 22px rgba(232,196,104,0.55)" : "0 0 0 0 rgba(232,196,104,0)", transition: "box-shadow 0.4s" }}
      />
      <EclipseEmblem className="h-full w-full" />
    </motion.div>
  );
}

function Piedad({ sinEpico, sinLegendario }: { sinEpico: number; sinLegendario: number }) {
  const faltaEpico = TOPE_EPICO - sinEpico;
  const prob = probabilidadLegendario(sinLegendario);
  const suave = sinLegendario + 1 >= SUAVE_LEGENDARIO;
  return (
    <div className="grid w-full shrink-0 grid-cols-2 gap-2 text-center">
      <div className="rounded-sm border px-2 py-1.5" style={PANEL}>
        <p className="font-display text-sm" style={{ color: INFO_RAREZA.epico.claro }}>
          {faltaEpico <= 1 ? "¡La próxima!" : `en ${faltaEpico}`}
        </p>
        <p className="text-[10px] text-[color:var(--color-muted)]">Épico garantizado</p>
      </div>
      <div className="rounded-sm border px-2 py-1.5" style={PANEL}>
        <p className="font-display text-sm" style={{ color: INFO_RAREZA.legendario.claro }}>
          {sinLegendario}/{TOPE_LEGENDARIO} · {pct(prob)}
        </p>
        <p className="text-[10px] text-[color:var(--color-muted)]">{suave ? "Legendario: ¡el Portal se agita!" : "Ofrendas sin legendario"}</p>
      </div>
    </div>
  );
}

function Probabilidades() {
  return (
    <div className="text-xs text-[color:var(--color-parchment-dim)]">
      <h2 className="font-display text-base tracking-wide text-[color:var(--color-eclipse-gold)]">Probabilidades y reglas</h2>
      <table className="mt-2 w-full text-left">
        <thead>
          <tr className="text-[10px] text-[color:var(--color-muted)]">
            <th className="py-1 font-normal">Rareza</th>
            <th className="font-normal">Probabilidad</th>
            <th className="font-normal">Repetido</th>
            <th className="font-normal">Canje</th>
          </tr>
        </thead>
        <tbody>
          {RAREZAS.map((r) => (
            <tr key={r} className="border-t border-white/5">
              <td className="py-1 font-display" style={{ color: INFO_RAREZA[r].claro }}>
                {INFO_RAREZA[r].nombre}
              </td>
              <td>{pct(PROBABILIDAD[r])}</td>
              <td>+{ECOS_REPETIDO[r]} Ecos</td>
              <td>{PRECIO_ECOS[r]} Ecos</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-3 flex list-disc flex-col gap-1 pl-4 text-[11px] leading-snug">
        <li>Cada {TOPE_EPICO} ofrendas sin un objeto épico o mejor, la siguiente es épica.</li>
        <li>
          Desde la ofrenda {SUAVE_LEGENDARIO} sin legendario, cada ofrenda suma {pct(SUBIDA_LEGENDARIO)} a su probabilidad, y la {TOPE_LEGENDARIO} es legendaria
          segura. Contando esto, sale en promedio un legendario cada ~58 ofrendas.
        </li>
        <li>Dentro de cada rareza, todos los objetos tienen la misma probabilidad.</li>
        <li>Un objeto repetido se convierte en Ecos, y con Ecos puedes canjear el objeto que elijas.</li>
        <li>Todo es estético: nada de esto da ventaja en la partida.</li>
      </ul>
    </div>
  );
}

/** Lo que se ve de cada objeto: el marco con la foto, el título escrito o un dado. */
function VistaObjeto({ o, tam = 56 }: { o: Objeto; tam?: number }) {
  if (o.tipo === "marco") return <Avatar foto={null} nombre={o.nombre} tam={tam} marco={o.id} />;
  if (o.tipo === "dado") {
    return (
      <div style={{ width: tam * 0.85 }}>
        <Dado valor={5} efectivo={5} usado={false} tirada={0} color="#c9b27a" compacto estilo={o.dado} />
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center px-1 text-center font-display leading-tight" style={{ height: tam, fontSize: Math.max(10, tam * 0.2), color: INFO_RAREZA[o.rareza].claro }}>
      «{o.nombre}»
    </div>
  );
}

function Coleccion() {
  const { altar, canjear, equipar } = useCuenta();
  const [tipo, setTipo] = useState<TipoObjeto>("marco");
  const [elegido, setElegido] = useState<string | null>(null);
  const tengo = useMemo(() => new Set(altar?.objetos ?? []), [altar]);
  const lista = useMemo(
    () => OBJETOS.filter((o) => o.tipo === tipo).sort((a, b) => ORDEN_RAREZA[b.rareza] - ORDEN_RAREZA[a.rareza] || a.nombre.localeCompare(b.nombre)),
    [tipo],
  );
  if (!altar) return null;
  const total = OBJETOS.length;
  const mios = OBJETOS.filter((o) => tengo.has(o.id)).length;
  const sel = elegido ? OBJETO_POR_ID[elegido] : null;

  return (
    <section className="flex min-h-0 w-full flex-1 flex-col gap-3 px-4 pt-4">
      <div className="flex shrink-0 items-end justify-between">
        <h2 className="font-display text-base tracking-wide text-[color:var(--color-eclipse-gold)]">Colección</h2>
        <span className="text-[11px] text-[color:var(--color-muted)]">
          {mios}/{total} objetos
        </span>
      </div>
      <div className="flex shrink-0 gap-2">
        {TIPOS.map((t) => (
          <button
            key={t}
            onClick={() => {
              audioManager.playSfxBoton();
              setTipo(t);
              setElegido(null);
            }}
            className="flex-1 rounded-sm border px-2 py-1.5 font-display text-[11px] tracking-wide sm:text-xs"
            style={{
              borderColor: t === tipo ? "rgba(232,196,104,0.7)" : "rgba(255,255,255,0.12)",
              color: t === tipo ? "var(--color-eclipse-gold)" : "var(--color-parchment-dim)",
              background: t === tipo ? "rgba(232,196,104,0.08)" : "transparent",
            }}
          >
            {INFO_TIPO[t].plural} · {OBJETOS.filter((o) => o.tipo === t && tengo.has(o.id)).length}/{OBJETOS.filter((o) => o.tipo === t).length}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-3 gap-2 overflow-y-auto overscroll-contain pb-1 sm:grid-cols-4">
        {lista.map((o) => {
          const lo = tengo.has(o.id);
          const puesto = altar.equipado[o.tipo] === o.id;
          const r = INFO_RAREZA[o.rareza];
          return (
            <button
              key={o.id}
              onClick={() => {
                audioManager.playSfxBoton();
                setElegido(elegido === o.id ? null : o.id);
              }}
              className="relative flex flex-col items-center gap-1 rounded-md border px-1.5 pb-2 pt-3"
              style={{
                borderColor: elegido === o.id ? r.claro : `color-mix(in srgb, ${r.color} ${lo ? 55 : 22}%, transparent)`,
                background: lo ? `radial-gradient(120% 80% at 50% 0%, color-mix(in srgb, ${r.color} 18%, transparent), rgba(0,0,0,0.35))` : "rgba(0,0,0,0.35)",
              }}
            >
              {puesto && (
                <span className="absolute right-1 top-1 rounded-sm bg-black/60 px-1 text-[9px] text-[color:var(--color-eclipse-gold)]">Equipado</span>
              )}
              <div className="flex h-14 items-center justify-center" style={{ opacity: lo ? 1 : 0.35, filter: lo ? undefined : "grayscale(0.85)" }}>
                <VistaObjeto o={o} tam={52} />
              </div>
              {o.tipo !== "titulo" && <span className="line-clamp-2 text-center text-[10px] leading-tight text-[color:var(--color-parchment)]">{o.nombre}</span>}
              <span className="text-[9px]" style={{ color: r.claro }}>
                {r.nombre}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {sel && (
          <motion.div
            key={sel.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-3 flex shrink-0 items-center gap-3 rounded-md border bg-[color:var(--color-panel)]/95 px-3 py-3"
            style={{ borderColor: INFO_RAREZA[sel.rareza].color }}
          >
            <VistaObjeto o={sel} tam={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm text-[color:var(--color-parchment)]">{sel.nombre}</p>
              <p className="text-[10px]" style={{ color: INFO_RAREZA[sel.rareza].claro }}>
                {INFO_TIPO[sel.tipo].nombre} · {INFO_RAREZA[sel.rareza].nombre}
              </p>
            </div>
            {tengo.has(sel.id) ? (
              <button
                onClick={() => {
                  audioManager.playSfxBoton();
                  void equipar(sel.tipo, altar.equipado[sel.tipo] === sel.id ? null : sel.id);
                }}
                className={`${BOTON_PRINCIPAL} shrink-0 px-4 py-2`}
                style={ESTILO_PRINCIPAL}
              >
                {altar.equipado[sel.tipo] === sel.id ? "Quitar" : "Equipar"}
              </button>
            ) : (
              <button
                disabled={altar.ecos < PRECIO_ECOS[sel.rareza]}
                onClick={() => {
                  audioManager.playSfxBoton();
                  void canjear(sel.id);
                }}
                className={`${BOTON_PRINCIPAL} shrink-0 px-3 py-2`}
                style={ESTILO_PRINCIPAL}
                title={altar.ecos < PRECIO_ECOS[sel.rareza] ? `Te faltan ${PRECIO_ECOS[sel.rareza] - altar.ecos} Ecos` : undefined}
              >
                Canjear · ◈ {PRECIO_ECOS[sel.rareza]}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** Sonido de la revelación según la mejor rareza que salió (provisional: los de los eventos). */
function sonarRareza(r: Rareza) {
  if (r === "legendario") audioManager.playSfxRevelacion("global");
  else if (r === "epico") audioManager.playSfxRevelacion("arcano");
  else if (r === "raro") audioManager.playSfxRevelacion("celestial");
  else audioManager.playSfxBoton();
}

/** Lo que devolvió el Portal: las cartas se voltean una a una, con el color de su rareza. */
function Revelacion({ resultados, onCerrar }: { resultados: ResultadoOfrenda[]; onCerrar: () => void }) {
  const mejor = resultados.reduce<Rareza>((m, r) => (ORDEN_RAREZA[r.rareza] > ORDEN_RAREZA[m] ? r.rareza : m), "comun");
  const uno = resultados.length === 1;
  const espera = uno ? 0.5 : 0.35;
  const paso = 0.16;

  useEffect(() => {
    const t = setTimeout(() => sonarRareza(mejor), espera * 1000);
    return () => clearTimeout(t);
  }, [mejor, espera]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 overflow-hidden px-3 py-6 sm:gap-5 bajita:gap-2 bajita:py-2"
      style={{ background: `radial-gradient(circle at 50% 45%, color-mix(in srgb, ${INFO_RAREZA[mejor].color} 30%, #07050d) 0%, rgba(5,7,16,0.97) 65%)` }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.p
        className="text-xl tracking-wide sm:text-2xl"
        style={{ fontFamily: "var(--font-decorative)", color: INFO_RAREZA[mejor].claro, textShadow: `0 0 18px ${INFO_RAREZA[mejor].color}` }}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: espera }}
      >
        {mejor === "legendario" ? "¡El Eclipse te responde!" : "El Portal te devuelve…"}
      </motion.p>
      <div className={uno ? "flex justify-center" : "grid w-full max-w-2xl grid-cols-4 gap-1.5 sm:grid-cols-5 sm:gap-2"}>
        {resultados.map((r, i) => {
          const o = OBJETO_POR_ID[r.objeto];
          const info = INFO_RAREZA[r.rareza];
          if (!o) return null;
          return (
            <motion.div
              key={i}
              className={`flex flex-col items-center gap-1 rounded-md border-2 bg-black/50 ${uno ? "w-48 px-2 py-6" : "w-full px-1 py-2"}`}
              style={{ borderColor: info.color, boxShadow: `0 0 ${ORDEN_RAREZA[r.rareza] >= 2 ? 24 : 10}px color-mix(in srgb, ${info.color} 60%, transparent)` }}
              initial={{ opacity: 0, rotateY: 90, scale: 0.8 }}
              animate={{ opacity: 1, rotateY: 0, scale: 1 }}
              transition={{ delay: espera + i * paso, duration: 0.45, ease: "easeOut" }}
            >
              <div className="flex items-center justify-center" style={{ height: uno ? 96 : 50 }}>
                <VistaObjeto o={o} tam={uno ? 92 : 46} />
              </div>
              {o.tipo !== "titulo" && <span className="text-center font-display text-[11px] leading-tight text-[color:var(--color-parchment)]">{o.nombre}</span>}
              <span className="text-center text-[10px] leading-tight" style={{ color: info.claro }}>
                {uno ? `${info.nombre} · ${INFO_TIPO[o.tipo].nombre}` : info.nombre}
              </span>
              <span className="text-center text-[10px] leading-tight" style={{ color: r.repetido ? "#bfe0ff" : "#ffe9a8" }}>
                {r.repetido ? (uno ? `Repetido · +${r.ecos} Ecos` : `+${r.ecos} ◈`) : "¡Nuevo!"}
              </span>
            </motion.div>
          );
        })}
      </div>
      <motion.button
        onClick={() => {
          audioManager.playSfxBoton();
          onCerrar();
        }}
        className={BOTON_PRINCIPAL}
        style={ESTILO_PRINCIPAL}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: espera + resultados.length * paso + 0.3 }}
      >
        Continuar
      </motion.button>
    </motion.div>
  );
}
