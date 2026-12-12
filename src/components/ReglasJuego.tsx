import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EVENTOS, EVENTOS_GLOBALES, MATRIZ_EFECTOS, RAZAS, TIPOS_EVENTO, type EfectoMatriz, type EventoDef, type RazaId, type TipoEvento } from "../game/types";
import { EFECTO_INFO } from "../game/lore";
import {
  BONO_CAPTURA,
  BONO_META,
  EVENTOS_QUE_FRENAN,
  FORTALEZAS,
  MAX_POR_CASILLA,
  PARES_MAGIA_NEGRA,
  TURNOS_BOTIN,
  EXTRA_BOTIN,
  PROB_EVENTO,
  TURNOS_RESPIRO,
  textoEvento,
  type Segmento,
} from "../game/digital/engine";
import { useAjustes } from "../game/ajustes";
import { audioManager } from "../audio/audioManager";
import { InfoModal } from "./InfoModal";
import {
  IconoEvento,
  IcBandera,
  IcCadena,
  IcCasa,
  IcCastillo,
  IcCiclo,
  IcDado,
  IcDiana,
  IcEscudo,
  IcEspadas,
  IcFlechaAbajo,
  IcFlechas,
  IcMuro,
  IcPergamino,
  IcPortal,
  IcPuerta,
  IcTrofeo,
} from "./Iconos";

type Pestana = "reglas" | "matriz" | "eventos";

const PESTANAS: { id: Pestana; icono: ReactNode; nombre: string }[] = [
  { id: "reglas", icono: <IcPergamino tam={20} />, nombre: "Reglas" },
  { id: "matriz", icono: <IconoEvento id="arcano" tam={20} />, nombre: "Matriz de eventos" },
  { id: "eventos", icono: <IcPortal tam={20} />, nombre: "Eventos" },
];

const SIMBOLO: Record<EfectoMatriz, string> = { positivo: "+1", negativo: "−1", neutral: "—" };

/** Reglas del juego y matriz de eventos, en dos pestañas laterales. */
export function ReglasJuego() {
  const [pestana, setPestana] = useState<Pestana>("reglas");
  return (
    <div className="flex min-h-0 flex-1 text-sm text-[color:var(--color-parchment)]">
      {/* Pestañas laterales */}
      <nav className="flex w-16 shrink-0 flex-col gap-1.5 border-r border-white/10 py-4 pl-2 pr-1.5 sm:w-24" aria-label="Secciones de las reglas">
        {PESTANAS.map((t) => {
          const activa = t.id === pestana;
          return (
            <button
              key={t.id}
              onClick={() => {
                if (activa) return;
                audioManager.playSfxBoton();
                setPestana(t.id);
              }}
              aria-current={activa ? "page" : undefined}
              className="flex flex-col items-center gap-1 rounded-sm border px-1 py-2 text-center font-display text-[10px] leading-tight tracking-wide transition-colors sm:text-[11px]"
              style={{
                borderColor: activa ? "color-mix(in srgb, var(--color-eclipse-gold) 60%, transparent)" : "transparent",
                background: activa ? "color-mix(in srgb, var(--color-eclipse-gold) 12%, transparent)" : "transparent",
                color: activa ? "var(--color-eclipse-gold)" : "var(--color-muted)",
              }}
            >
              <span className="leading-none">{t.icono}</span>
              {t.nombre}
            </button>
          );
        })}
      </nav>

      {/* Contenido */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5">{pestana === "reglas" ? <Reglas /> : pestana === "matriz" ? <Matriz /> : <Eventos />}</div>
    </div>
  );
}

function Titulo({ children }: { children: ReactNode }) {
  return <h3 className="mb-3 font-display text-lg text-[color:var(--color-eclipse-gold)]">{children}</h3>;
}

/** Categoría plegable: se abre y se cierra tocando su título. */
function Desplegable({
  icono,
  titulo,
  color,
  abierta: inicial = false,
  children,
}: {
  icono: ReactNode;
  titulo: ReactNode;
  color?: string;
  abierta?: boolean;
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(inicial);
  return (
    <section className="mb-2 rounded-sm border border-white/10 bg-black/10 last:mb-0">
      <h4>
        <button
          type="button"
          aria-expanded={abierta}
          onClick={() => {
            audioManager.playSfxBoton();
            setAbierta((a) => !a);
          }}
          className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[13px] tracking-wide transition-colors hover:bg-white/[0.04]"
          style={{ color: color ?? "var(--color-parchment)" }}
        >
          <span className="text-base leading-none" style={{ color: color ?? "var(--color-eclipse-gold)" }}>
            {icono}
          </span>
          <span className="flex-1">{titulo}</span>
          <motion.span animate={{ rotate: abierta ? 180 : 0 }} transition={{ duration: 0.2 }} className="text-[color:var(--color-muted)]">
            <IcFlechaAbajo />
          </motion.span>
        </button>
      </h4>
      <AnimatePresence initial={false}>
        {abierta && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <div className="border-t border-white/10 px-3 pb-3 pt-2">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Seccion({ icono, titulo, abierta, children }: { icono: ReactNode; titulo: string; abierta?: boolean; children: ReactNode }) {
  return (
    <Desplegable icono={icono} titulo={titulo} abierta={abierta}>
      <ul className="list-disc space-y-1.5 pl-4 text-[13px] leading-snug text-[color:var(--color-parchment-dim)]">{children}</ul>
    </Desplegable>
  );
}

/** Término clave del juego (casillas especiales, estados, eventos…): en negrita. */
function T({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-[color:var(--color-parchment)]">{children}</strong>;
}

function Reglas() {
  return (
    <>
      <Titulo>Cómo jugar</Titulo>

      <Seccion icono={<IcTrofeo />} titulo="Objetivo" abierta>
        <li>
          Gana quien ubique sus 4 fichas en las 4 casillas de su <T>carril final</T>.
        </li>
      </Seccion>

      <Seccion icono={<IcDado />} titulo="Turnos y dados">
        <li>Los turnos van en sentido antihorario alrededor del tablero.</li>
        <li>Mueve una ficha con la suma de los dados, o dos fichas con un dado cada una.</li>
        <li>
          Con <T>pares</T> vuelves a lanzar.
        </li>
        <li>
          Sacar <T>pares</T> {PARES_MAGIA_NEGRA} veces seguidas delata el uso de <T>magia negra</T>: esa tirada no se juega, tu última ficha
          movida regresa a tu <T>Salida</T> (si está llena, a la <T>base</T>) y tu turno termina. Si esa ficha está en el{" "}
          <T>carril final</T>, está a salvo.
        </li>
        <li>
          Si los {PARES_MAGIA_NEGRA} pares son del <T>mismo número</T>, esquivas el castigo del Portal y juegas esa tirada (sin volver a lanzar: ahí acaba tu turno), pero
          el Portal pone un <T>botín</T> sobre tu raza: todas tus fichas quedan <T>marcadas</T> durante tus próximos {TURNOS_BOTIN} turnos
          (quien coma una gana {BONO_CAPTURA + EXTRA_BOTIN} casillas). En cuanto comen a una, el botín desaparece de las demás.
        </li>
        <li>
          Con teclado: <T>Espacio</T> lanza los dados y <T>E</T> usa tu habilidad activa (o cancela la elección).
        </li>
      </Seccion>

      <Seccion icono={<IcPuerta />} titulo="Sacar fichas">
        <li>
          Para sacar una ficha de la <T>base</T> necesitas un 5: en un dado o sumando los dos. Con <T>doble 5</T> sacas dos fichas.
        </li>
        <li>
          Si no tienes fichas en el <T>recorrido</T> (todas en la <T>base</T> o en el <T>carril final</T>), tienes 3 intentos, y en ellos los{" "}
          <T>pares</T> no dan otro lanzamiento.
        </li>
        <li>
          Si tu <T>Salida</T> está llena, mueve primero con el otro dado y luego saca con el 5.
        </li>
      </Seccion>

      <Seccion icono={<IcEspadas />} titulo="Casillas y capturas">
        <li>Máximo 2 fichas por casilla.</li>
        <li>
          Si caes donde hay fichas rivales, las atacas y vuelven a su <T>base</T>, salvo en una <T>Salida</T> o un <T>Refugio</T>.
        </li>
        <li>
          Al sacar una ficha te comes una ficha rival que esté en tu <T>Salida</T>.
        </li>
        <li>
          Cada ficha que comes te da un <T>premio de {BONO_CAPTURA} casillas</T> para la ficha que elijas (no provoca eventos).
        </li>
        {FORTALEZAS.activo && (
          <li>
            Dos fichas de tu raza en una misma casilla forman una <T>fortaleza</T>: no se pueden comer y nadie puede caer en ella ni cruzarla
            {FORTALEZAS.bloqueaPropia ? "" : " (tus otras fichas sí pueden pasar)"}. En tu siguiente turno debes abandonarla moviendo una de sus
            fichas. No se forma en la <T>Salida</T> de otra raza, y sobre un <T>Derrumbe</T> o unas <T>Cadenas</T> no tiene efecto.
          </li>
        )}
      </Seccion>

      <Seccion icono={<IcBandera />} titulo="Carril final">
        <li>
          Las fichas del <T>carril final</T> están a salvo de ataques y eventos.
        </li>
        <li>
          La primera vez que una ficha llega a una de las 4 casillas de su <T>carril final</T> ganas un <T>premio de {BONO_META} casillas</T>. No
          cuenta la <T>casilla de seguro</T> de la entrada ni moverse dentro del carril.
        </li>
        <li>
          Los <T>movimientos adicionales</T> (como el empujón de un evento o las casillas extra de Paso Firme) nunca hacen entrar una ficha al <T>carril final</T>: como
          mucho la dejan en la entrada. Los <T>premios</T> no son movimientos adicionales, porque los juegas tú: con ellos sí puedes entrar.
        </li>
        <li>
          Si una <T>habilidad</T> hace avanzar una ficha (como Paso Firme o el salto de Agilidad Élfica) y la casilla a la que iba está llena o
          bloqueada, la ficha se queda en la <T>casilla libre más cercana</T> antes de ella.
        </li>
      </Seccion>

      <Seccion icono={<IcPortal />} titulo="Eventos del Portal">
        <li>
          Al terminar tu turno puede ocurrir un <T>evento del Portal</T> sobre tu última ficha movida (si ya llegó al <T>carril final</T>, sobre
          tu ficha más adelantada del <T>recorrido</T>). No hay eventos si no tienes fichas en el <T>recorrido</T>.
        </li>
        <li>
          Un <T>Derrumbe de Rocas</T> o unas <T>Cadenas Sagradas</T> tapan dos casillas durante 2 turnos: nadie puede entrar en ellas y las fichas{" "}
          <T>atrapadas</T> no se mueven. Si cae en tu <T>Salida</T>, puedes seguir sacando fichas, pero se quedan ahí hasta que pase.
        </li>
        <li>
          Hay eventos que otorgan el estado <T>ralentizado</T>: un jugador ralentizado verá el valor de sus dados reducido a la mitad, redondeado
          hacia arriba.
        </li>
        <li>
          Otros estados que dejan los eventos sobre una ficha: <T>congelada</T> (❄ no se mueve en tu próximo turno, pero nadie puede comerla),{" "}
          <T>marcada</T> (diana roja: quien la coma gana más premio), <T>coraza</T> (quien la coma retrocede y no gana premio) y <T>exiliada</T> (no puede
          entrar en un Refugio).
        </li>
        <li>
          Una <T>Muralla de Piedra</T> tapa una casilla: nadie puede cruzarla ni caer en ella, ni siquiera las fichas de su raza. Con la{" "}
          <T>Runa de la Fortuna</T> o la <T>Bendición Estelar</T>, los dados que sacan 1 o 2 cuentan como 3 (✦).
        </li>
        <li>
          Cada raza recibe cada tipo de evento <T>a favor</T>, <T>en contra</T> o <T>sin cambio</T>: lo verás en la pestaña{" "}
          <T>Matriz de eventos</T>.
        </li>
        <li>
          La lista completa de eventos y cómo se combinan con fortalezas, murallas, barreras y refugios está en la pestaña <T>Eventos</T>.
        </li>
      </Seccion>
    </>
  );
}

function Matriz() {
  const tipos = Object.keys(TIPOS_EVENTO) as TipoEvento[];
  const razas = Object.keys(MATRIZ_EFECTOS) as (keyof typeof MATRIZ_EFECTOS)[];
  return (
    <>
      <Titulo>Matriz de eventos</Titulo>
      <p className="mb-3 text-[12px] leading-snug text-[color:var(--color-parchment-dim)]">
        Cada <T>evento del Portal</T> es de un tipo. Según tu raza, ese tipo te llega <T>a favor</T>, <T>en contra</T> o <T>sin cambio</T>.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr>
              <th />
              {tipos.map((t) => (
                <th key={t} className="px-1 pb-1.5 text-center font-normal text-[color:var(--color-muted)]">
                  <div className="flex justify-center text-base leading-none" style={{ color: `var(${TIPOS_EVENTO[t].brightVar})` }}>
                    <IconoEvento id={t} />
                  </div>
                  <div className="mt-1 text-[9px] tracking-wide">{TIPOS_EVENTO[t].nombre}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {razas.map((r) => (
              <tr key={r} className="border-t border-white/5">
                <td className="py-1.5 pr-2">
                  <div className="flex items-center gap-1.5">
                    <img src={RAZAS[r].logo} alt="" className="h-5 w-5 object-contain" />
                    <span className="text-[11px] text-[color:var(--color-parchment-dim)]">{RAZAS[r].nombre}</span>
                  </div>
                </td>
                {tipos.map((t) => {
                  const e = MATRIZ_EFECTOS[r][t];
                  return (
                    <td key={t} className="px-1 text-center font-semibold" style={{ color: EFECTO_INFO[e].color }}>
                      {SIMBOLO[e]}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4 className="mb-2 mt-5 border-b border-white/10 pb-1 font-display text-[13px] tracking-wide">Tipos de evento</h4>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px] text-[color:var(--color-parchment-dim)]">
        {tipos.map((t) => (
          <li key={t} className="flex items-center gap-2">
            <span className="text-base leading-none" style={{ color: `var(${TIPOS_EVENTO[t].brightVar})` }}>
              <IconoEvento id={t} />
            </span>
            {TIPOS_EVENTO[t].nombre}
          </li>
        ))}
      </ul>

      <h4 className="mb-2 mt-5 border-b border-white/10 pb-1 font-display text-[13px] tracking-wide">Qué significa cada símbolo</h4>
      <dl className="space-y-2.5 text-[12px] leading-snug text-[color:var(--color-parchment-dim)]">
        <Convencion e="positivo" nombre="A favor">
          Si el evento te hace avanzar, avanzas 1 casilla más; si te hace retroceder, 1 menos. Si no mueve la ficha (<T>escudos</T> e <T>intercambios</T>), avanzas 1.
          Quedar <T>atrapado</T> o <T>ralentizado</T> dura 1 turno en lugar de 2.
        </Convencion>
        <Convencion e="negativo" nombre="En contra">
          Si el evento te hace avanzar, avanzas 1 casilla menos; si te hace retroceder, 1 más. Si no la mueve (<T>escudos</T>, <T>intercambios</T> y <T>ralentizado</T>), retrocedes 1.
        </Convencion>
        <Convencion e="neutral" nombre="Sin cambio">
          El evento se aplica tal cual.
        </Convencion>
      </dl>
      <p className="mt-3 text-[11px] leading-snug text-[color:var(--color-muted)]">
        En los eventos que afectan a varias fichas, cada una usa la matriz de su propia raza. En la tarjeta del evento los números ya vienen
        ajustados y en color.
      </p>

    </>
  );
}

/* ---------------- Pestaña de eventos ---------------- */

type VistaEventos = "lista" | "interacciones";

/** Lista completa de eventos y guía de cómo se combinan con el resto de reglas. */
function Eventos() {
  const [vista, setVista] = useState<VistaEventos>("lista");
  return (
    <>
      <Titulo>Eventos del Portal</Titulo>
      <div className="mb-4 flex gap-1 rounded-sm border border-white/10 p-0.5" role="tablist">
        {(
          [
            ["lista", "Lista de eventos"],
            ["interacciones", "Interacciones"],
          ] as const
        ).map(([id, texto]) => {
          const activa = vista === id;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={activa}
              onClick={() => {
                if (activa) return;
                audioManager.playSfxBoton();
                setVista(id);
              }}
              className="flex-1 rounded-sm px-2 py-1.5 font-display text-[11px] tracking-wide transition-colors"
              style={{
                background: activa ? "color-mix(in srgb, var(--color-eclipse-gold) 14%, transparent)" : "transparent",
                color: activa ? "var(--color-eclipse-gold)" : "var(--color-muted)",
              }}
            >
              {texto}
            </button>
          );
        })}
      </div>
      {vista === "lista" ? <ListaEventos /> : <Interacciones />}
    </>
  );
}

/** Razas que reciben un tipo de evento con cierto efecto de la matriz. */
const razasCon = (tipo: TipoEvento, e: EfectoMatriz) =>
  (Object.keys(MATRIZ_EFECTOS) as RazaId[]).filter((r) => MATRIZ_EFECTOS[r][tipo] === e).map((r) => RAZAS[r].nombre);

/** Texto de un evento con las partes que cambia la matriz en color. */
function Segmentos({ partes }: { partes: Segmento[] }) {
  return (
    <>
      {partes.map((s, i) =>
        s.e ? (
          <span key={i} className="font-semibold" style={{ color: EFECTO_INFO[s.e].color }}>
            {s.t}
          </span>
        ) : (
          <span key={i}>{s.t}</span>
        )
      )}
    </>
  );
}

/** Eventos en los que cada ficha afectada usa la matriz de su propia raza. */
const POR_FICHA = ["juicio-divino", "estampida", "rafaga-huracanada", "himno-de-los-angeles"];

function TarjetaEvento({ evento }: { evento: EventoDef }) {
  const info = TIPOS_EVENTO[evento.tipo];
  const frena = EVENTOS_QUE_FRENAN.includes(evento.id);
  const variantes = POR_FICHA.includes(evento.id)
    ? []
    : (["positivo", "negativo"] as const).map((e) => ({ e, razas: razasCon(evento.tipo, e), partes: textoEvento(evento, e) }));
  return (
    <li className="rounded-sm border border-white/10 bg-black/15 px-3 py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-display text-[13px] tracking-wide" style={{ color: `var(${info.brightVar})` }}>
          {evento.nombre}
        </span>
        {frena && <span className="shrink-0 text-[10px] text-[color:var(--color-muted)]">frena</span>}
      </div>
      <p className="mt-0.5 text-[11px] italic leading-snug text-[color:var(--color-muted)]">{evento.descripcion}</p>
      <p className="mt-1 text-[12px] leading-snug text-[color:var(--color-parchment-dim)]">{evento.efecto}</p>
      {variantes.length > 0 && (
        <dl className="mt-1.5 space-y-1 border-t border-white/5 pt-1.5 text-[11px] leading-snug text-[color:var(--color-parchment-dim)]">
          {variantes.map((v) => (
            <div key={v.e} className="flex gap-2">
              <dt className="w-6 shrink-0 font-semibold" style={{ color: EFECTO_INFO[v.e].color }}>
                {SIMBOLO[v.e]}
              </dt>
              <dd>
                <span className="text-[color:var(--color-muted)]">{v.razas.join(", ")}: </span>
                <Segmentos partes={v.partes} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {POR_FICHA.includes(evento.id) && (
        <p className="mt-1.5 border-t border-white/5 pt-1.5 text-[11px] leading-snug text-[color:var(--color-muted)]">
          Cada ficha afectada usa la matriz de su propia raza: a favor se mueve 1 casilla mejor y en contra 1 peor.
        </p>
      )}
    </li>
  );
}

function ListaEventos() {
  const tipos = Object.keys(TIPOS_EVENTO) as TipoEvento[];
  return (
    <>
      <p className="mb-3 text-[12px] leading-snug text-[color:var(--color-parchment-dim)]">
        Hay {EVENTOS.length} eventos, {EVENTOS.length / tipos.length} de cada tipo. Debajo de cada uno verás cómo cambia para las razas que lo
        reciben <T>a favor</T> (<span style={{ color: EFECTO_INFO.positivo.color }}>+1</span>) o <T>en contra</T> (
        <span style={{ color: EFECTO_INFO.negativo.color }}>−1</span>). Los marcados con <T>frena</T> ralentizan, atrapan o congelan.
      </p>
      {tipos.map((t) => {
        const info = TIPOS_EVENTO[t];
        return (
          <Desplegable key={t} icono={<IconoEvento id={t} />} titulo={info.nombre} color={`var(${info.brightVar})`}>
            <p className="mb-2 text-[11px] text-[color:var(--color-muted)]">
              <span style={{ color: EFECTO_INFO.positivo.color }}>A favor:</span> {razasCon(t, "positivo").join(", ")} ·{" "}
              <span style={{ color: EFECTO_INFO.negativo.color }}>En contra:</span> {razasCon(t, "negativo").join(", ")}
            </p>
            <ul className="space-y-2">
              {EVENTOS.filter((e) => e.tipo === t).map((e) => (
                <TarjetaEvento key={e.id} evento={e} />
              ))}
            </ul>
          </Desplegable>
        );
      })}

      <Desplegable icono={<IconoEvento id="global" />} titulo="Eventos globales" color="var(--global-bright)">
        <p className="mb-2.5 text-[12px] leading-snug text-[color:var(--color-parchment-dim)]">
          De vez en cuando, el Portal altera aún más el flujo de las leyes naturales y afecta a <T>todos los jugadores</T> a la vez. Nadie sabe
          cuándo ocurrirá, y puede que en toda una partida no ocurra nunca. Durante estos eventos no hay efectos <T>a favor</T> ni{" "}
          <T>en contra</T>: la matriz no se aplica y todos los sufren por igual.
        </p>
        <ul className="space-y-2">
          {EVENTOS_GLOBALES.map((e) => (
            <li key={e.id} className="rounded-sm border border-white/10 bg-black/15 px-3 py-2">
              <span className="font-display text-[13px] tracking-wide" style={{ color: "var(--global-bright)" }}>
                {e.nombre}
              </span>
              <p className="mt-0.5 text-[11px] italic leading-snug text-[color:var(--color-muted)]">{e.descripcion}</p>
              <p className="mt-1 text-[12px] leading-snug text-[color:var(--color-parchment-dim)]">{e.efecto}</p>
            </li>
          ))}
        </ul>
      </Desplegable>
    </>
  );
}

function Interacciones() {
  const frenan = EVENTOS.filter((e) => EVENTOS_QUE_FRENAN.includes(e.id)).map((e) => e.nombre);
  return (
    <>
      <Seccion icono={<IcDiana />} titulo="Cuándo y sobre qué ficha">
        <li>
          Al terminar tu turno hay un {Math.round(PROB_EVENTO * 100)} % de probabilidad de evento, si tienes alguna ficha en el{" "}
          <T>recorrido</T>.
        </li>
        <li>
          Cae sobre tu <T>última ficha movida</T>, también si la moviste con un <T>premio</T>. Si ya llegó al <T>carril final</T> o se la comieron,
          cae sobre tu ficha más adelantada del recorrido.
        </li>
        <li>
          <T>Juicio Divino</T> y <T>Estampida</T> no miran tu ficha: actúan sobre la ficha más adelantada y la más rezagada de todo el tablero
          (hacen falta al menos 2 fichas en el recorrido).
        </li>
        <li>
          Los turnos de un efecto son siempre <T>turnos de su dueño</T>: se descuentan al terminar cada uno de sus turnos.
        </li>
        <li>Un evento que acaba de salir es menos probable durante los 3 eventos siguientes.</li>
        <li>
          Mientras estás ralentizado, atrapado o congelado, y {TURNOS_RESPIRO} turnos después, no te cae ningún evento que frena (
          {frenan.join(", ")}).
        </li>
      </Seccion>

      <Seccion icono={<IcFlechas />} titulo="Cómo mueven los eventos">
        <li>
          Los eventos mueven la ficha sin dados, así que <T>saltan fortalezas y murallas</T>: pueden cruzarlas y dejar la ficha en la casilla de
          una muralla.
        </li>
        <li>
          Nunca la dejan en una casilla tapada por un <T>Derrumbe</T> o unas <T>Cadenas</T>, ni donde ya hay {MAX_POR_CASILLA} fichas: se queda en
          la casilla libre más cercana antes de llegar. Por eso tampoco caen en una fortaleza.
        </li>
        <li>
          Nunca entran al <T>carril final</T>: como mucho llegan a la entrada. Al retroceder pueden quedar hasta 4 casillas detrás de la{" "}
          <T>Salida</T>.
        </li>
        <li>
          Solo <T>Ataque de Bestia</T> y <T>Estallido Rúnico</T> comen al caer. Los demás eventos que mueven nunca capturan.
        </li>
        <li>
          Una ficha <T>atrapada</T> o <T>congelada</T> no se mueve por ningún evento.
        </li>
      </Seccion>

      <Seccion icono={<IcEscudo />} titulo="Escudos, protección y capturas">
        <li>
          <T>Escudo de Luz</T> y <T>Tormenta de Arena</T>: nadie puede comer la ficha hasta el inicio de tu próximo turno. No frenan los eventos
          que la empujan.
        </li>
        <li>
          <T>Simbiosis de Enredaderas</T> y <T>Runa Guardiana</T> dan una <T>protección</T> que se gasta con lo primero que llegue: una captura,
          el empujón de Ataque de Bestia o Estallido Rúnico, o quedar atrapada en un Derrumbe o unas Cadenas (puede salir de ellas).
        </li>
        <li>
          Una ficha <T>congelada</T> no se mueve, pero nadie puede comerla. Tampoco puede elegirse para un intercambio.
        </li>
        <li>
          Una ficha con escudo, protección o congelada sigue ocupando sitio: cuenta para el máximo de {MAX_POR_CASILLA} por casilla.
        </li>
        <li>
          Quien come una ficha <T>marcada</T> gana {BONO_CAPTURA} casillas de premio más el extra de la marca. Quien come una ficha con{" "}
          <T>coraza</T> retrocede (como un empujón de evento) y no gana premio, aunque estuviera marcada. Las dos cosas cuentan en cualquier captura: con los dados, al sacar ficha o
          con un evento.
        </li>
        <li>
          Los <T>premios</T> que gana un evento se juegan al cerrarlo, antes de pasar el turno.
        </li>
      </Seccion>

      {FORTALEZAS.activo && (
        <Seccion icono={<IcCastillo />} titulo="Fortalezas">
          <li>
            Con los dados nadie puede caer en una <T>fortaleza</T> ni cruzarla{FORTALEZAS.bloqueaPropia ? ", tampoco tus propias fichas" : ""}.
            Los eventos sí la cruzan, aunque no pueden caer en ella porque ya tiene {MAX_POR_CASILLA} fichas.
          </li>
          <li>
            Si un evento junta dos fichas tuyas en una casilla, forman una fortaleza; si separa las de una fortaleza, se deshace.
          </li>
          <li>
            No tiene efecto sobre un <T>Derrumbe</T> o unas <T>Cadenas</T>, ni durante la <T>Luna Sangrienta</T>. No se forma en la Salida de otra
            raza.
          </li>
        </Seccion>
      )}

      <Seccion icono={<IcMuro />} titulo="Murallas">
        <li>
          Con los dados nadie puede cruzar una <T>Muralla de Piedra</T> ni caer en ella, ni siquiera las fichas de su raza.
        </li>
        <li>
          Una ficha que ya está en la casilla de la muralla puede salir de ella. Al <T>sacar ficha</T> se puede salir a una Salida con muralla.
        </li>
        <li>Los eventos la ignoran: pueden empujar fichas a través de ella o dejarlas encima.</li>
        <li>
          Dura hasta el final del próximo turno de quien la levantó. No tiene efecto sobre un <T>Derrumbe</T> o unas <T>Cadenas</T>, ni durante
          la <T>Luna Sangrienta</T>.
        </li>
      </Seccion>

      <Seccion icono={<IcCadena />} titulo="Barreras: Derrumbe de Rocas y Cadenas Sagradas">
        <li>
          Tapan la casilla de la ficha y la siguiente durante 2 turnos de quien las provocó. Atrapan a todas las fichas que estén ahí, de
          cualquier raza; cada una usa la matriz de su raza (a favor sale en 1 turno).
        </li>
        <li>
          Nadie puede entrar en esas casillas, ni con los dados ni por un evento. Las fichas atrapadas no se mueven, y como nadie puede caer
          encima, no se las pueden comer con los dados.
        </li>
        <li>
          Una ficha con <T>protección</T> la gasta y puede salir cuando quiera.
        </li>
        <li>
          Si la barrera tapa tu <T>Salida</T>, puedes seguir sacando fichas, pero se quedan atrapadas ahí hasta que pase.
        </li>
        <li>
          Anulan las fortalezas y murallas de las casillas que tapan. Rocas y cadenas pueden coincidir en la misma casilla: basta una para
          retener la ficha.
        </li>
      </Seccion>

      <Seccion icono={<IcCiclo />} titulo="Intercambios">
        <li>
          <T>Intercambio Dimensional</T> y <T>Tromba de Agua</T> cambian tu ficha con la más cercana a 5 casillas o menos, hacia delante o hacia
          atrás. A igual distancia, antes una rival que una tuya.
        </li>
        <li>
          Si tu ficha está atrapada o congelada, no pasa nada. Una ficha congelada no se puede elegir.
        </li>
        <li>
          Sí se puede elegir una ficha <T>atrapada</T>: queda libre y la tuya ocupa su sitio, atrapada los turnos que le quedaban a la barrera.
        </li>
        <li>
          No vale un cambio que haga pasar a una de las dos fichas de la entrada a su carril final. El cambio no come a nadie y no le
          afectan murallas ni fortalezas.
        </li>
      </Seccion>

      <Seccion icono={<IcCasa />} titulo="Refugios, Salidas y exilio">
        <li>
          En las <T>Salidas</T> y los <T>Refugios</T> nadie puede comer: tampoco Ataque de Bestia o Estallido Rúnico al caer en ellos. Al sacar
          ficha (también con Faro de la Aurora o Brote del Bosque) sí te comes una ficha rival que esté en tu Salida.
        </li>
        <li>
          Una ficha <T>exiliada</T> no puede entrar con los dados en un Refugio (sí en una Salida). Si estaba en uno, sale 1 casilla hacia atrás (a
          favor, hacia delante); si por ese lado no hay sitio, sale por el otro.
        </li>
        <li>Un evento que la empuje sí puede dejarla en un Refugio.</li>
      </Seccion>

      <Seccion icono={<IcDado />} titulo="Ralentizado y fortuna">
        <li>
          <T>Ralentizado</T>: cada dado vale la mitad, redondeando hacia arriba. Un 5 sigue sirviendo para sacar ficha y los pares siguen
          contando.
        </li>
        <li>
          <T>Fortuna</T> (Runa de la Fortuna, Bendición Estelar): un dado que saca 1 o 2 cuenta como 3 para mover. Si además estás ralentizado,
          primero cuenta como 3 y luego se divide.
        </li>
      </Seccion>

      <Seccion icono={<IconoEvento id="global" />} titulo="Eventos globales">
        <li>
          <T>Luna Sangrienta</T>: durante 2 rondas no sirven escudos, protecciones, fortalezas, murallas ni Refugios, y una ficha congelada
          sigue sin moverse pero sí puede ser comida. Solo las Salidas siguen protegiendo, y el exilio deja de importar.
        </li>
        <li>
          <T>Niebla Espesa</T>: durante 2 rondas nadie captura, ni con los dados, ni al sacar ficha, ni con un evento.
        </li>
        <li>
          <T>Tornado</T> y <T>Retroceso del Tiempo</T> mueven como cualquier evento (saltan fortalezas y murallas). El Retroceso no mueve las
          fichas que están en una Salida o un Refugio.
        </li>
        <li>
          <T>Llamado del Portal</T> saca una ficha de cada raza que tenga sitio en su Salida, sin comer a nadie.
        </li>
      </Seccion>

      <Seccion icono={<IcBandera />} titulo="Carril final">
        <li>
          Las fichas del <T>carril final</T> están a salvo de todos los eventos, también de los globales.
        </li>
      </Seccion>
    </>
  );
}

function Convencion({ e, nombre, children }: { e: EfectoMatriz; nombre: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-8 shrink-0 text-center text-sm font-semibold" style={{ color: EFECTO_INFO[e].color }}>
        {SIMBOLO[e]}
      </dt>
      <dd>
        <span className="font-semibold" style={{ color: EFECTO_INFO[e].color }}>
          {nombre}.
        </span>{" "}
        {children}
      </dd>
    </div>
  );
}

/** Ventana de reglas compartida por toda la app. */
export function PanelReglas() {
  const abiertas = useAjustes((s) => s.reglasAbiertas);
  const abrir = useAjustes((s) => s.abrirReglas);
  return (
    <InfoModal
      open={abiertas}
      capa="z-50"
      ancho
      onClose={() => {
        audioManager.playSfxBoton();
        abrir(false);
      }}
    >
      <ReglasJuego />
    </InfoModal>
  );
}
