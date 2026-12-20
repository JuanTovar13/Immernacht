import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useGameStore } from "../game/store";
import { useCuenta } from "../game/cuenta";
import {
  ECOS_REPETIDO,
  EMOTES_BASICOS,
  GRUPOS_ICONO,
  grupoIcono,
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
  TOPE_EPICO,
  type Objeto,
  type Rareza,
  type ResultadoOfrenda,
  TIPOS,
  type TipoObjeto,
} from "../game/objetos";
import { ImagenObjeto, VistaObjeto } from "../components/cuenta/ArteAltar";
import { Avatar } from "../components/cuenta/piezas";
import { RAZAS } from "../game/types";
import { audioManager } from "../audio/audioManager";
import {
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  BotonVolverEsquina,
  ErrorCuenta,
  ESTILO_PRINCIPAL,
  FondoCuenta,
  TituloDorado,
} from "../components/cuenta/piezas";
import { InfoModal } from "../components/InfoModal";
import { PortalAltar } from "../components/EscenasLaterales";
import { Esquirlas } from "../components/cuenta/Insignias";

const ORDEN_RAREZA: Record<Rareza, number> = { comun: 0, raro: 1, epico: 2, legendario: 3 };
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
    <FondoCuenta esquina={volver} ancho fijo escena="altar">
      <ContenidoAltar activo conVolver />
    </FondoCuenta>
  );
}

/**
 * Ofrendar Esquirlas, ver la colección, canjear con Ecos y equipar. Solo con `activo` se carga
 * del servidor (el panel deslizable del menú lo monta antes de que se abra).
 */
export function ContenidoAltar({ activo, conVolver = false }: { activo: boolean; conVolver?: boolean }) {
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
        <TituloDorado>Altar del Eclipse</TituloDorado>
        <div className="flex min-h-0 w-full flex-1 items-center justify-center" style={{ maxHeight: "13rem" }}>
          <PortalAltar activo={false} visible={activo} />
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
  return (
    <>
      <SaldoAltar esquirlas={esquirlas} ecos={altar?.ecos ?? 0} conVolver={conVolver} />
      {/* Todo cabe en la pantalla: el eclipse se encoge si falta alto, y la colección y las reglas van en ventanas. */}
      <div className="flex h-full w-full max-w-md flex-col items-center gap-3 sm:gap-4 bajita:max-w-3xl bajita:flex-row bajita:items-stretch bajita:gap-6">
        {/* Arriba (o a la izquierda en un celular acostado): el título, el saldo y el eclipse. */}
        <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-3 sm:gap-4">
          <div className="shrink-0 text-center">
            <TituloDorado>Altar del Eclipse</TituloDorado>
            <p className="mt-1.5 font-display text-[11px] tracking-[0.18em] text-[color:var(--color-parchment-dim)] sm:text-xs [@media(max-height:620px)]:hidden">
              Ofrenda Esquirlas al Portal
            </p>
          </div>
          <ErrorCuenta />


          <div className="flex min-h-0 w-full flex-1 items-center justify-center">
            <PortalAltar
              activo={ofrendando}
              visible={activo}
              agitado={!!altar && altar.piedad.sinLegendario + 1 >= SUAVE_LEGENDARIO}
            />
          </div>
        </div>

        {/* Abajo (o a la derecha): ofrendar, la piedad y las ventanas de colección y reglas. */}
        <div className="flex w-full shrink-0 flex-col gap-3 sm:gap-4 bajita:flex-1 bajita:justify-center">
          <div className="flex w-full shrink-0 gap-3">
            {([1, 10] as const).map((n) => {
              const precio = n === 10 ? PRECIO_DIEZ : PRECIO_OFRENDA;
              return (
                <div key={n} className="relative flex flex-1">
                  {/* Diez ofrendas seguidas siempre traen un épico o mejor (la piedad de épico es de 10). */}
                  {n === 10 && (
                    <span
                      className="pointer-events-none absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-display text-[10px] tracking-wide"
                      style={{
                        color: INFO_RAREZA.epico.claro,
                        borderColor: `color-mix(in srgb, ${INFO_RAREZA.epico.color} 70%, transparent)`,
                        background: "rgba(16,10,30,0.92)",
                        boxShadow: `0 0 12px color-mix(in srgb, ${INFO_RAREZA.epico.color} 40%, transparent)`,
                      }}
                    >
                      Ítem Épico Garantizado
                    </span>
                  )}
                  <button
                    disabled={!altar || ofrendando || esquirlas < precio}
                    onClick={() => void ofrecer(n)}
                    className={`${BOTON_PRINCIPAL} flex flex-1 flex-col items-center gap-0.5 py-3`}
                    style={{ ...ESTILO_PRINCIPAL, boxShadow: "0 0 24px rgba(232,196,104,0.15)" }}
                  >
                    <span>Ofrendar ×{n}</span>
                    <Esquirlas n={precio} className="text-xs" />
                  </button>
                </div>
              );
            })}
          </div>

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
              Colección
            </button>
            <button
              onClick={() => {
                audioManager.playSfxBoton();
                setVentana("reglas");
              }}
              className="flex w-12 shrink-0 items-center justify-center rounded-sm border"
              style={{ borderColor: "color-mix(in srgb, var(--color-eclipse-gold) 45%, transparent)", color: "var(--color-eclipse-gold)", background: "rgba(5,7,15,0.45)" }}
              aria-label="Información del Altar: probabilidades y colección"
              title="Información"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                <circle cx={12} cy={12} r={9.5} fill="currentColor" fillOpacity={0.12} />
                <path d="M12 11v6" />
                <circle cx={12} cy={7.5} r={0.6} fill="currentColor" />
              </svg>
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


function Probabilidades() {
  return (
    <div className="text-xs text-[color:var(--color-parchment-dim)]">
      <h2 className="font-display text-base tracking-wide text-[color:var(--color-eclipse-gold)]">Probabilidades</h2>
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
        <li>Dentro de cada rareza, todos los objetos tienen la misma probabilidad.</li>
      </ul>
      <h2 className="mt-4 font-display text-base tracking-wide text-[color:var(--color-eclipse-gold)]">La colección</h2>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-[11px] leading-snug">
        <li>
          <span style={{ color: INFO_RAREZA.comun.claro }}>Comunes</span> y <span style={{ color: INFO_RAREZA.raro.claro }}>raros</span>: fotos de perfil, bordes de perfil y emotes.
        </li>
        <li>
          <span style={{ color: INFO_RAREZA.epico.claro }}>Épicos</span>: dados y bordes de tarjeta para la sala de espera (se ven en tu tarjeta con cualquier raza).
        </li>
        <li>
          <span style={{ color: INFO_RAREZA.legendario.claro }}>Legendarios</span>: tableros (solo los ves tú, también sin conexión) y fichas (las ven todos, en la raza con la que juegas).
        </li>
        <li>Un objeto repetido se convierte en Ecos, y con Ecos puedes canjear el objeto que elijas.</li>
      </ul>
    </div>
  );
}

function Coleccion() {
  const { altar, canjear, equipar } = useCuenta();
  const [tipo, setTipo] = useState<TipoObjeto>("icono");
  const [elegido, setElegido] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // La ventanita del objeto elegido se cierra al tocar fuera de ella (tocar otro objeto lo elige a él).
  useEffect(() => {
    if (!elegido) return;
    const fuera = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || panelRef.current?.contains(t) || t.closest("[data-objeto]")) return;
      setElegido(null);
    };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [elegido]);
  const tengo = useMemo(() => new Set(altar?.objetos ?? []), [altar]);
  const lista = useMemo(
    () => OBJETOS.filter((o) => o.tipo === tipo).sort((a, b) => ORDEN_RAREZA[b.rareza] - ORDEN_RAREZA[a.rareza] || a.nombre.localeCompare(b.nombre)),
    [tipo],
  );
  const grupos = useMemo(() => {
    if (tipo !== "icono") return [{ clave: tipo, titulo: null as string | null, color: "", objetos: lista }];
    return GRUPOS_ICONO.map((g) => ({
      clave: g,
      titulo: g === "reino" ? "Del Reino" : RAZAS[g].nombre,
      color: g === "reino" ? "var(--color-eclipse-gold)" : `var(${RAZAS[g].colorVar})`,
      objetos: lista.filter((o) => grupoIcono(o.id) === g),
    })).filter((g) => g.objetos.length > 0);
  }, [tipo, lista]);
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
      <div className="grid shrink-0 grid-cols-4 gap-1.5 sm:grid-cols-7">
        {TIPOS.map((t) => (
          <button
            key={t}
            onClick={() => {
              audioManager.playSfxBoton();
              setTipo(t);
              setElegido(null);
            }}
            className="flex flex-col items-center rounded-sm border px-1 py-1 font-display text-[10px] leading-tight tracking-wide sm:text-[11px]"
            style={{
              borderColor: t === tipo ? "rgba(232,196,104,0.7)" : "rgba(255,255,255,0.12)",
              color: t === tipo ? "var(--color-eclipse-gold)" : "var(--color-parchment-dim)",
              background: t === tipo ? "rgba(232,196,104,0.08)" : "transparent",
            }}
          >
            <span>{INFO_TIPO[t].plural}</span>
            <span className="text-[9px] opacity-70">
              {OBJETOS.filter((o) => o.tipo === t && tengo.has(o.id)).length}/{OBJETOS.filter((o) => o.tipo === t).length}
            </span>
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 scroll-fino -mr-2 overflow-y-auto overscroll-contain pb-1 pr-2">
        {/* Emotes gratuitos: los tiene todo el mundo y no cuentan en la colección. */}
        {tipo === "emote" && (
          <div className="mb-3">
            <h3 className="mb-1.5 px-0.5 font-display text-[11px] uppercase tracking-[0.18em] text-[color:var(--color-eclipse-gold)]">Gratis</h3>
            <div className="grid auto-rows-max grid-cols-3 gap-2 sm:grid-cols-4">
              {EMOTES_BASICOS.map((e) => (
                <div
                  key={e.id}
                  className="flex flex-col items-center gap-1 rounded-md border px-1.5 pb-2 pt-3"
                  style={{ borderColor: "rgba(232,196,104,0.35)", background: "rgba(0,0,0,0.35)" }}
                >
                  <div className="flex h-14 items-center justify-center">
                    <ImagenObjeto src={e.imagen} nombre={e.nombre} rareza="comun" tipo="emote" tam={52} />
                  </div>
                  <span className="line-clamp-2 text-center text-[10px] leading-tight text-[color:var(--color-parchment)]">{e.nombre}</span>
                  <span className="text-[9px] text-[color:var(--color-muted)]">Gratis</span>
                </div>
              ))}
            </div>
            <h3 className="mb-1.5 mt-3 px-0.5 font-display text-[11px] uppercase tracking-[0.18em] text-[color:var(--color-eclipse-gold)]">Del Altar</h3>
          </div>
        )}
        {grupos.map((g) => (
          <div key={g.clave} className="mb-3 last:mb-0">
            {g.titulo && (
              <div className="mb-1.5 flex items-baseline justify-between px-0.5">
                <h3 className="font-display text-[11px] tracking-[0.18em] uppercase" style={{ color: g.color }}>
                  {g.titulo}
                </h3>
                <span className="text-[9px] text-[color:var(--color-muted)]">
                  {g.objetos.filter((o) => tengo.has(o.id)).length}/{g.objetos.length}
                </span>
              </div>
            )}
            <div className="grid auto-rows-max grid-cols-3 gap-2 sm:grid-cols-4">
              {g.objetos.map((o) => {
              const lo = tengo.has(o.id);
              const puesto = o.tipo !== "emote" && altar.equipado[o.tipo] === o.id;
              const r = INFO_RAREZA[o.rareza];
              return (
                <button
                  key={o.id}
                  data-objeto={o.id}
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
                  <span className="line-clamp-2 text-center text-[10px] leading-tight text-[color:var(--color-parchment)]">{o.nombre}</span>
                  <span className="text-[9px]" style={{ color: r.claro }}>
                    {r.nombre}
                  </span>
                </button>
              );
    
              })}
            </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {sel && (
          <motion.div
            key="objeto-elegido"
            ref={panelRef}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative mb-3 flex shrink-0 items-center gap-3 rounded-md border bg-[color:var(--color-panel)]/95 py-3 pl-3 pr-9"
            style={{ borderColor: INFO_RAREZA[sel.rareza].color }}
          >
            <VistaAmpliable o={sel} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm text-[color:var(--color-parchment)]">{sel.nombre}</p>
              <p className="text-[10px]" style={{ color: INFO_RAREZA[sel.rareza].claro }}>
                {INFO_TIPO[sel.tipo].nombre} · {INFO_RAREZA[sel.rareza].nombre}
              </p>
            </div>
            {tengo.has(sel.id) && sel.tipo === "emote" ? (
              <p className="shrink-0 text-right text-[10px] leading-tight text-[color:var(--color-parchment-dim)]">
                Úsalo en las
                <br />
                salas en línea
              </p>
            ) : tengo.has(sel.id) && sel.tipo !== "emote" ? (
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
            <button
              onClick={() => {
                audioManager.playSfxBoton();
                setElegido(null);
              }}
              aria-label="Cerrar"
              title="Cerrar"
              className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-sm leading-none text-[color:var(--color-parchment-dim)] hover:bg-white/10 hover:text-[color:var(--color-parchment)]"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

const LADO_GRANDE = 220;

/**
 * Vista pequeña del objeto elegido: al pasar el ratón (o al tocarla en el celular) muestra una
 * vista grande encima, para ver el arte con detalle. Los bordes se ven con tu propia foto.
 */
function VistaAmpliable({ o }: { o: Objeto }) {
  const ref = useRef<HTMLButtonElement>(null);
  const [abierta, setAbierta] = useState<{ id: string; caja: DOMRect } | null>(null);
  const caja = abierta?.id === o.id ? abierta.caja : null;
  const setCaja = (c: DOMRect | null) => setAbierta(c ? { id: o.id, caja: c } : null);
  const usuario = useCuenta((st) => st.usuario);
  const abrir = () => ref.current && setCaja(ref.current.getBoundingClientRect());

  let grande;
  if (o.tipo === "marco" && usuario) {
    grande = <Avatar foto={usuario.foto} icono={usuario.icono} nombre={usuario.nombre} tam={LADO_GRANDE} marco={o.id} />;
  } else if (o.tipo === "dado") {
    grande = (
      <div className="my-10" style={{ transform: "scale(2.6)" }}>
        <VistaObjeto o={o} tam={56} />
      </div>
    );
  } else {
    grande = <VistaObjeto o={o} tam={o.tipo === "tarjeta" ? LADO_GRANDE * 0.85 : LADO_GRANDE} />;
  }
  const r = INFO_RAREZA[o.rareza];
  const ancho = LADO_GRANDE + 40;
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={`Ver ${o.nombre} en grande`}
        onPointerEnter={(e) => e.pointerType === "mouse" && abrir()}
        onPointerLeave={(e) => e.pointerType === "mouse" && setCaja(null)}
        onClick={() => (caja ? setCaja(null) : abrir())}
        className="shrink-0 cursor-zoom-in"
      >
        <VistaObjeto o={o} tam={48} />
      </button>
      {caja &&
        createPortal(
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="pointer-events-none fixed z-[300] flex flex-col items-center justify-center gap-2 rounded-lg border bg-[color:var(--color-panel)]/95 p-5 backdrop-blur-sm"
            style={{
              width: ancho,
              left: Math.min(Math.max(8, caja.left + caja.width / 2 - ancho / 2), window.innerWidth - ancho - 8),
              bottom: window.innerHeight - caja.top + 10,
              borderColor: r.color,
              boxShadow: `0 0 32px color-mix(in srgb, ${r.color} 35%, transparent), 0 12px 32px rgba(0,0,0,0.6)`,
            }}
          >
            <div className="flex items-center justify-center" style={{ minHeight: LADO_GRANDE * 0.6 }}>
              {grande}
            </div>
            <p className="text-center font-display text-xs tracking-wide text-[color:var(--color-parchment)]">{o.nombre}</p>
          </motion.div>,
          document.body,
        )}
    </>
  );
}

/**
 * Esquirlas y Ecos, pequeños en la esquina de arriba (a la altura de los botones de la pantalla).
 * Al tocar uno se ve qué es.
 */
function SaldoAltar({ esquirlas, ecos, conVolver }: { esquirlas: number; ecos: number; conVolver: boolean }) {
  const [abierto, setAbierto] = useState<"esquirlas" | "ecos" | null>(null);
  useEffect(() => {
    if (!abierto) return;
    const t = setTimeout(() => setAbierto(null), 2500);
    return () => clearTimeout(t);
  }, [abierto]);
  const pastilla = (clave: "esquirlas" | "ecos", contenido: ReactNode, nombre: string, ayuda: string) => (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          audioManager.playSfxBoton();
          setAbierto(abierto === clave ? null : clave);
        }}
        aria-label={`${nombre}: ${ayuda}`}
        className="flex h-9 items-center rounded-sm border px-2.5 font-display text-sm tabular-nums sm:h-11 sm:px-3 sm:text-base"
        style={PANEL}
      >
        {contenido}
      </button>
      <AnimatePresence>
        {abierto === clave && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute left-0 top-full z-50 mt-1.5 w-44 rounded-sm border px-2.5 py-1.5 text-left"
            style={{ ...PANEL, background: "rgba(9,11,22,0.94)" }}
          >
            <p className="font-display text-xs text-[color:var(--color-parchment)]">{nombre}</p>
            <p className="text-[10px] leading-snug text-[color:var(--color-muted)]">{ayuda}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
  return (
    <div className={`absolute top-3 z-40 flex gap-1.5 sm:top-5 sm:gap-2 ${conVolver ? "left-[6.75rem] sm:left-[8.5rem]" : "left-3 sm:left-5"}`}>
      {pastilla("esquirlas", <Esquirlas n={esquirlas} />, "Esquirlas", "Se ganan jugando. Ofrécelas al Portal.")}
      {pastilla("ecos", <span style={{ color: "#bfe0ff" }}>◈ {ecos}</span>, "Ecos", "Te los da un objeto repetido. Canjéalos en la colección.")}
    </div>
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
              <span className="text-center font-display text-[11px] leading-tight text-[color:var(--color-parchment)]">{o.nombre}</span>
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
