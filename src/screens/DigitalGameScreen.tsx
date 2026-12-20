import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { StarField } from "../components/StarField";
import { InfoModal } from "../components/InfoModal";
import { Board } from "../components/digital/Board";
import { Dado } from "../components/digital/Dice";
import { ALTO_FRANJA, FranjaDados, type DadosRaza } from "../components/digital/DadosTablero";
import { EventOverlay } from "../components/digital/EventOverlay";
import { AtmosferaGlobal } from "../components/digital/AtmosferaGlobal";
import { EVENTOS_GLOBALES, ORDEN_RAZAS, RAZAS, type RazaId } from "../game/types";
import { useGameStore } from "../game/store";
import { useDigitalStore } from "../game/digital/store";
import { COLOR_TABLERO, CUARTO, REL_ENTRADA, REL_META_INI, giroParaRaza, loopIndex } from "../game/digital/board";
import {
  BONO_CAPTURA,
  fichasDe,
  jugadorActual,
  movimientosLegales,
  movimientosBloqueados,
  premioActual,
  debeRomper,
  puedeSacar,
  fortalezasActivas,
  salidaBloqueada,
  activaDisponible,
  seleccionHabilidad,
  type Ficha,
  type Jugador,
  type Movimiento,
  type ResultadoEvento,
} from "../game/digital/engine";
import { elegirAccion } from "../game/digital/bot";
import { trasLosDados, useDados3D } from "../game/dados3d";
import { CapaDados3D } from "../components/digital/CapaDados3D";
import { audioManager } from "../audio/audioManager";
import { useAjustes } from "../game/ajustes";
import { useOnline } from "../game/online/conexion";
import type { Asiento } from "../game/online/protocolo";
import { dadoDe, fichasDe as imagenFichasDe, tableroDe, type PiezaFicha } from "../game/objetos";
import { useCuenta } from "../game/cuenta";
import { useImagenesListas } from "../components/cuenta/ArteAltar";
import { BotonEmotes, GloboEmote } from "../components/Emotes";
import { calcularHitos, type HitoFinal } from "../game/digital/hitos";
import { COLOR_DEBILITADO, IconoDebilitado } from "../components/digital/IconoDebilitado";
import { IconoHabilidad } from "../components/habilidades/IconoHabilidad";
import { HABILIDADES, type HabilidadId } from "../game/habilidades";
import { IcBot, IcJugador, IcLuna, IcOjo } from "../components/Iconos";

const RETRASO_IA = 850;
/** Un aviso de "objetivo no válido" como mucho cada tantos ms (aunque se toque muchas veces). */
const PAUSA_AVISO_OBJETIVO = 3000;

/** Qué elegir en cada paso de una habilidad activa. */
const PIDE: Record<HabilidadId, [string, string?]> = {
  "formacion-de-escudos": ["Elige una ficha tuya: ella y las cercanas quedan con escudo"],
  "raices-atrapantes": ["Elige la ficha tuya que lanza las raíces", "Elige la ficha rival que quedará atrapada"],
  tunel: ["Elige la ficha tuya que entra al túnel", "Elige con qué ficha cambia de lugar"],
  "guadana-espectral": ["Elige la ficha tuya que siega", "Elige la ficha rival que segará"],
  "paso-firme": [""],
  "agilidad-elfica": [""],
  "murallas-de-granito": [""],
  "regreso-de-la-tumba": [""],
};

export function DigitalGameScreen() {
  const partida = useDigitalStore((s) => s.partida);
  const { tirar, sacar, mover, usarHabilidad, cerrarEvento, abandonar, modo, misRazas, nombres } = useDigitalStore();
  const enLinea = modo === "online";
  const irA = useGameStore((s) => s.irA);
  const partidaTerminada = useGameStore((s) => s.partidaTerminada);

  const [seleccion, setSeleccion] = useState<string | null>(null);
  /** Eligiendo objetivo de la habilidad activa (con `primera`, ya se eligió la ficha propia). */
  const [apuntando, setApuntando] = useState<{ primera?: string; objetivo?: string } | null>(null);
  const ultimoAvisoObjetivo = useRef(0);
  const [eventoVisible, setEventoVisible] = useState(false);
  const [salirAbierto, setSalirAbierto] = useState(false);
  /** Avisos en cola: se muestran de uno en uno en la franja central del tablero. */
  const [avisos, setAvisos] = useState<AvisoTablero[]>([]);
  const empujarAviso = (a: Omit<AvisoTablero, "id">) => setAvisos((c) => [...c, { ...a, id: ++idAviso }]);
  /** El evento que muestra ESTA pantalla. Cada jugador lo cierra en la suya cuando quiere:
   *  en línea se queda abierto aunque quien tiene el turno ya lo haya cerrado (y aplicado). */
  const [eventoMostrado, setEventoMostrado] = useState<{ id: number; resultado: ResultadoEvento } | null>(null);

  useEffect(() => {
    audioManager.playMusicaAmbiental("/audio/musica/partida-loop.mp3", 0.3);
  }, []);

  // Sin partida (p. ej. al recargar) → volver a la configuración.
  // Solo al abrir la pantalla: al salir a propósito la partida también queda vacía
  // mientras la pantalla se desvanece, y eso no debe cambiar a dónde se va.
  useEffect(() => {
    if (!useDigitalStore.getState().partida) irA(useDigitalStore.getState().modo === "online" ? "online" : "configDigital");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fase = partida?.fase;
  const turnoIdx = partida?.turno;

  // Paso Firme: la jugada llega de una vez (dado + salto), pero se muestra en dos tiempos.
  // Mientras no termina la pausa, las fichas del salto se ven donde las dejó el dado; se
  // decide al dibujar (no en un efecto) para que nunca se vea un instante la casilla final.
  const salto = partida?.pasoFirmeSalto ?? null;
  /** Último salto ya mostrado entero (al entrar en una partida, el que tuviera no se repite). */
  const [saltoListo, setSaltoListo] = useState(salto?.id);
  const enPausa = salto !== null && salto.id !== saltoListo;
  /** Último salto que ya terminó de animarse (el Portal no se agita antes). */
  const [saltoHecho, setSaltoHecho] = useState(salto?.id);
  const saltando = salto !== null && salto.id !== saltoHecho;
  const fichasPrevias = useRef(partida?.fichas);
  /** Lo que dura la pausa del salto en curso: recorrido del dado + la pausa. */
  const esperaActual = useRef(0);
  /** Los dados 3D siguen rodando: nadie juega ni se anuncia nada hasta ver qué salió. */
  const dadosRodando = useDados3D((s) => s.rodando !== null);
  useEffect(() => {
    if (!salto || salto.id === saltoListo) return;
    esperaActual.current = esperaSalto(salto.antes, fichasPrevias.current);
    const id = salto.id;
    const t = setTimeout(() => setSaltoListo(id), esperaActual.current);
    const t2 = setTimeout(() => setSaltoHecho(id), esperaActual.current + duracionSalto(salto.antes, partida?.fichas));
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salto?.id]);
  useEffect(() => {
    fichasPrevias.current = partida?.fichas;
  }, [partida?.fichas]);

  // La revelación del evento espera a que las fichas terminen de moverse
  // (y, con Paso Firme, a que la ficha termine su salto).
  useEffect(() => {
    if (fase !== "evento") {
      setEventoVisible(false);
      return;
    }
    if (enPausa || dadosRodando) return;
    // En modo rápido el evento aparece antes (todo dura menos de 3 s).
    const espera = useAjustes.getState().modoEventos === "saltar" ? 600 : 1100;
    const t = setTimeout(() => setEventoVisible(true), espera);
    return () => clearTimeout(t);
  }, [fase, enPausa, dadosRodando]);

  // Al revelarse un evento, esta pantalla guarda su copia (un evento nuevo reemplaza al anterior).
  const eventoActual = partida?.eventoActual;
  const idEvento = partida?.contador;
  useEffect(() => {
    if (!eventoVisible || !eventoActual || idEvento === undefined) return;
    setEventoMostrado((m) => (m?.id === idEvento ? m : { id: idEvento, resultado: eventoActual }));
  }, [eventoVisible, eventoActual, idEvento]);
  // Sin conexión el evento solo se cierra desde aquí; si la partida sale del evento por otra vía, se quita.
  useEffect(() => {
    if (!enLinea && fase !== "evento") setEventoMostrado(null);
  }, [enLinea, fase]);

  // Victoria → pantalla final de la app.
  useEffect(() => {
    if (fase !== "fin" || !partida?.ganador) return;
    const g = partida.ganador;
    // En línea se sigue en la sala: desde la pantalla final se puede volver a ella.
    // En línea, quien no tiene la raza ganadora ve "Derrota".
    const derrota = enLinea && misRazas.length > 0 && !misRazas.includes(g);
    // Hitos de cada jugador, con su cuenta si jugó en línea con la sesión iniciada.
    const perfiles = enLinea ? (useOnline.getState().sala?.perfiles ?? {}) : {};
    const hitos: HitoFinal[] = calcularHitos(partida).map((h) => {
      const cuenta = perfiles[h.raza];
      const ia = partida.jugadores.find((j) => j.raza === h.raza)?.tipo === "ia";
      const nombre = cuenta?.nombre ?? nombres[h.raza]?.replace(" (desconectado)", "") ?? (enLinea && ia ? "Máquina" : RAZAS[h.raza].nombre);
      return { ...h, nombre, foto: cuenta?.foto ?? null, marco: cuenta?.marco ?? null, icono: cuenta?.icono ?? null, cuentaId: cuenta?.id ?? null };
    });
    const t = setTimeout(() => partidaTerminada(g, enLinea ? "online" : "digital", derrota, hitos), 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, partida?.ganador, partidaTerminada, enLinea, misRazas]);

  // Avisos breves del motor (en línea cada mensaje del servidor trae la partida
  // entera, así que se comparan por id para no repetir el mismo aviso).
  const avisoId = partida?.aviso?.id;
  const ultimoAviso = useRef<number | undefined>(undefined);
  useEffect(() => {
    const p = useDigitalStore.getState().partida;
    if (!p?.aviso || p.aviso.id === ultimoAviso.current) return;
    // Partida nueva: el contador vuelve a empezar.
    if (p.aviso.id < (ultimoAviso.current ?? -1)) ultimoAviso.current = undefined;
    // Una jugada puede dejar varios avisos (p. ej. un premio perdido y otro ganado).
    const nuevos = (p.avisos?.length ? p.avisos : [p.aviso]).filter((a) => a.id > (ultimoAviso.current ?? -1));
    if (!nuevos.length) return;
    ultimoAviso.current = nuevos[nuevos.length - 1].id;
    // Con Paso Firme, el aviso sale cuando la ficha da su salto.
    if (!enPausa) return trasLosDados(() => nuevos.forEach((a) => empujarAviso({ texto: a.texto })));
    const t = setTimeout(() => nuevos.forEach((a) => empujarAviso({ texto: a.texto })), esperaActual.current);
    return () => clearTimeout(t);
  }, [avisoId]);

  // Cada aviso se queda unos segundos; si hay otros esperando, pasa más rápido.
  const avisoActual = avisos[0];
  const hayCola = avisos.length > 1;
  useEffect(() => {
    if (!avisoActual) return;
    const t = setTimeout(() => setAvisos((c) => c.slice(1)), hayCola ? 1600 : avisoActual.raza ? 2400 : 2800);
    return () => clearTimeout(t);
  }, [avisoActual, hayCola]);

  // Última tirada de cada raza: sus dados sobre el tablero la siguen mostrando (apagada).
  const [tiradas, setTiradas] = useState<Partial<Record<RazaId, DadosRaza>>>({});
  const ultima = partida?.ultimaTirada;
  useEffect(() => {
    if (!ultima) return;
    setTiradas((c) =>
      c[ultima.raza]?.n === ultima.n ? c : { ...c, [ultima.raza]: { orig: ultima.orig, ef: ultima.efectivos, usados: [true, true], actual: false, n: ultima.n, extra: ultima.extra, usadoExtra: true } }
    );
  }, [ultima]);

  // Se limpia la selección cuando cambia el turno o la fase.
  useEffect(() => {
    setSeleccion(null);
    setApuntando(null);
  }, [turnoIdx, fase, partida?.usados, partida?.usadoExtra, partida?.dadosOriginales]);

  // Turnos de la máquina
  const jugador = partida ? jugadorActual(partida) : null;
  /**
   * Raza cuyo turno juega entero un bot porque a su jugador se le acabó el tiempo.
   * Solo en línea (lo decide el servidor): sin conexión todos juegan en el mismo
   * dispositivo y no hay límite de tiempo.
   */
  const botOnline = useOnline((s) => s.sala?.botPor ?? null);
  const botPor = enLinea ? botOnline : null;
  /** En línea: lo que le queda al jugador de turno para su jugada (lo manda el servidor con cada estado). */
  const salaOnline = useOnline((s) => s.sala);
  const sesionIniciada = useCuenta((s) => !!s.usuario);
  const altarPropio = useCuenta((s) => s.altar);
  const cargarAltar = useCuenta((s) => s.cargarAltar);
  useEffect(() => {
    if (sesionIniciada && !altarPropio) void cargarAltar();
  }, [sesionIniciada, altarPropio, cargarAltar]);
  const jugadaRestante = enLinea ? (salaOnline?.jugadaRestante ?? null) : null;
  /** Un bot juega este turno en lugar del jugador. */
  const turnoTomado = !!jugador && jugador.tipo === "humano" && botPor === jugador.raza;
  const esIA = jugador?.tipo === "ia" || turnoTomado;
  /** ¿Este dispositivo controla el turno actual? (en local, cualquier jugador humano) */
  const esMio = !enLinea || (!!jugador && misRazas.includes(jugador.raza));
  /** En línea sin raza: solo mira la partida. */
  const espectador = enLinea && misRazas.length === 0;
  /** Conectados a la sala que no juegan ninguna raza: miran la partida. */
  const espectadores = enLinea && salaOnline
    ? salaOnline.jugadores.filter(
        (j) => j.conectado && !ORDEN_RAZAS.some((r) => { const a = salaOnline.asientos[r]; return a.tipo === "humano" && a.jugadorId === j.id; }),
      ).length
    : 0;
  const puedoJugar = !esIA && esMio;
  const nombreTurno = jugador ? (nombres[jugador.raza] ?? "Jugador") : "";
  /** Giro del tablero: en línea, la raza propia queda abajo a la derecha. */
  const giro = enLinea && misRazas[0] ? giroParaRaza(misRazas[0]) : 0;

  // Sonido de cada captura nueva (no al entrar en una partida que ya tenía una).
  const golpe = partida?.golpe ?? null;
  const ultimoGolpe = useRef(golpe?.id);
  useEffect(() => {
    if (!golpe || golpe.id === ultimoGolpe.current) return;
    ultimoGolpe.current = golpe.id;
    // Si la captura la hizo el salto de Paso Firme, suena cuando la ficha llega.
    const conSalto = enPausa && salto !== null && salto.id > golpe.id;
    if (!conSalto) {
      audioManager.playSfxCaptura(golpe.tipo, golpe.raza);
      return;
    }
    const t = setTimeout(() => audioManager.playSfxCaptura(golpe.tipo, golpe.raza), esperaActual.current + 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [golpe?.id]);


  // Sonido de cada habilidad nueva (Formación de Escudos, Raíces, Túnel, atravesar un muro).
  const sonido = partida?.sonido ?? null;
  const ultimoSonido = useRef(sonido?.id);
  useEffect(() => {
    if (!sonido || sonido.id === ultimoSonido.current) return;
    ultimoSonido.current = sonido.id;
    audioManager.playSfxHabilidad(sonido.sonido);
  }, [sonido]);

  // En línea: sonido y aviso cuando le toca a este jugador, un recordatorio si
  // se queda quieto, y el título de la pestaña parpadea si está en otra pestaña.
  const miTurnoEnLinea = enLinea && puedoJugar && fase !== "fin";
  const razaTurno = jugador?.raza;
  const recordado = useRef(false);
  useEffect(() => {
    if (!miTurnoEnLinea || !razaTurno) return;
    recordado.current = false;
    audioManager.playSfxTurno();
    empujarAviso({ texto: "¡Es tu turno!", raza: razaTurno });
  }, [miTurnoEnLinea, turnoIdx, razaTurno]);
  useEffect(() => {
    // Se reinicia con cada jugada: solo salta si de verdad no ha hecho nada.
    if (!miTurnoEnLinea || !razaTurno || recordado.current) return;
    const t = setTimeout(() => {
      recordado.current = true;
      audioManager.playSfxTurno();
      empujarAviso({ texto: "Sigue siendo tu turno", raza: razaTurno });
    }, ESPERA_RECORDATORIO);
    return () => clearTimeout(t);
  }, [miTurnoEnLinea, razaTurno, partida]);
  useEffect(() => {
    if (!miTurnoEnLinea || !razaTurno) return;
    const original = document.title;
    let intervalo: ReturnType<typeof setInterval> | undefined;
    const actualizar = () => {
      clearInterval(intervalo);
      if (document.hidden) {
        let alterno = true;
        document.title = TITULO_TURNO;
        intervalo = setInterval(() => {
          alterno = !alterno;
          document.title = alterno ? TITULO_TURNO : original;
        }, 1000);
      } else {
        document.title = original;
        // Al volver a la pestaña el primer aviso ya pasó: se repite (sin sonido).
        empujarAviso({ texto: "¡Es tu turno!", raza: razaTurno });
      }
    };
    if (document.hidden) actualizar();
    document.addEventListener("visibilitychange", actualizar);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", actualizar);
      document.title = original;
    };
  }, [miTurnoEnLinea, razaTurno]);
  const ajustesAbiertos = useAjustes((s) => s.panelAbierto);
  const reglasAbiertas = useAjustes((s) => s.reglasAbiertas);
  useEffect(() => {
    // En línea las máquinas las mueve el servidor.
    if (!partida || !esIA || enLinea || enPausa || reglasAbiertas || salirAbierto || ajustesAbiertos || dadosRodando) return;
    if (partida.fase !== "tirar" && partida.fase !== "mover" && partida.fase !== "bono") return;
    const t = setTimeout(() => {
      const accion = elegirAccion(partida);
      if (!accion) return;
      if (accion.tipo === "tirar") tirar();
      else if (accion.tipo === "sacar") sacar();
      else if (accion.tipo === "habilidad") usarHabilidad(accion.fichaId, accion.otraId);
      else mover(accion.fichaId, accion.opcion);
    }, partida.fase === "tirar" ? RETRASO_IA : RETRASO_IA + 250);
    return () => clearTimeout(t);
  }, [partida, esIA, enLinea, enPausa, reglasAbiertas, salirAbierto, ajustesAbiertos, dadosRodando, tirar, sacar, mover, usarHabilidad]);

  // Durante la pausa de Paso Firme no se elige nada: el tablero aún no muestra la jugada entera.
  const movs = useMemo(() => (partida && !enPausa && !dadosRodando ? movimientosLegales(partida) : []), [partida, enPausa, dadosRodando]);
  /** La activa que este jugador puede usar ahora mismo (o null). */
  const activa = partida && puedoJugar ? activaDisponible(partida) : null;
  const apuntandoActivo = apuntando && activa ? apuntando : null;
  const sel = useMemo(
    () => (partida && apuntandoActivo ? seleccionHabilidad(partida, apuntandoActivo.primera) : null),
    [partida, apuntandoActivo]
  );
  const objetivos = sel?.objetivos ?? [];
  /** La activa solo se ofrece si alguna ficha del recorrido puede usarla ahora. */
  const activaUtil = useMemo(() => !!partida && !!activa && seleccionHabilidad(partida).objetivos.some((o) => o.valido), [partida, activa]);
  const movibles = useMemo(() => {
    if (!puedoJugar) return new Set<string>();
    if (apuntandoActivo) return new Set(objetivos.filter((o) => o.valido && o.fichaId !== apuntandoActivo.primera).map((o) => o.fichaId));
    return new Set(movs.map((m) => m.fichaId));
  }, [movs, puedoJugar, apuntandoActivo, objetivos]);
  /** Con la ficha propia ya elegida: X solo sobre las fichas al alcance que no se pueden elegir. */
  const tachadas = useMemo(() => {
    if (!partida || !apuntandoActivo?.primera || !sel) return undefined;
    const enRango = new Set(sel.rango);
    return new Set(
      objetivos
        .filter((o) => {
          if (o.valido) return false;
          const f = partida.fichas.find((x) => x.id === o.fichaId);
          return !!f && f.rel !== null && f.rel <= REL_ENTRADA && enRango.has(loopIndex(f.raza, f.rel));
        })
        .map((o) => o.fichaId)
    );
  }, [partida, objetivos, apuntandoActivo, sel]);
  const sacarDisponible = !!partida && puedoJugar && !dadosRodando && puedeSacar(partida);
  const usarActiva = () => {
    audioManager.playSfxBoton();
    setSeleccion(null);
    setApuntando((a) => (a ? null : {}));
  };

  // Atajos de teclado: Espacio lanza los dados, E usa (o cancela) la habilidad activa.
  const puedeLanzar = !!partida && puedoJugar && partida.fase === "tirar" && !turnoTomado && !apuntandoActivo && !enPausa;
  const puedeHabilidad = !!activa && (activaUtil || !!apuntandoActivo);
  useEffect(() => {
    if (reglasAbiertas || salirAbierto || ajustesAbiertos) return;
    const alTeclear = (ev: KeyboardEvent) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const t = ev.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (ev.code === "Space" && puedeLanzar) {
        ev.preventDefault();
        audioManager.playSfxBoton();
        tirar();
      } else if (ev.code === "KeyE" && puedeHabilidad) {
        ev.preventDefault();
        usarActiva();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puedeLanzar, puedeHabilidad, reglasAbiertas, salirAbierto, ajustesAbiertos, tirar]);

  /** Objetivo de la habilidad elegido: "¿Usar … en …?" junto a su ficha. */
  const objetivoHab = apuntandoActivo?.objetivo ? partida?.fichas.find((f) => f.id === apuntandoActivo.objetivo) : undefined;
  const confirmacion =
    activa && apuntandoActivo && objetivoHab
      ? {
          fichaId: objetivoHab.id,
          texto: `¿Usar ${HABILIDADES[activa].nombre} en ${RAZAS[objetivoHab.raza].nombre}?`,
          color: COLOR_TABLERO[HABILIDADES[activa].raza].claro,
          onSi: () => {
            audioManager.playSfxBoton();
            const { primera, objetivo } = apuntandoActivo;
            setApuntando(null);
            // Raíces: la ficha propia solo sirve para medir el alcance; al motor va la rival.
            if (primera && HABILIDADES[activa].pasos === 2) usarHabilidad(primera, objetivo!);
            else usarHabilidad(objetivo!);
          },
          onNo: () => {
            audioManager.playSfxBoton();
            setApuntando({ primera: apuntandoActivo.primera });
          },
        }
      : null;

  // Si solo hay una jugada posible (una ficha con un único destino, o solo sacar de la base), se hace sola.
  // Con dados iguales, mover con uno u otro es la misma jugada: se cuentan por ficha y destino.
  const jugadaUnica = useMemo((): Movimiento | "sacar" | null => {
    if (!partida || !puedoJugar || (partida.fase !== "mover" && partida.fase !== "bono")) return null;
    const distintas = new Map(movs.map((m) => [`${m.fichaId}@${m.destino}`, m]));
    if (partida.fase === "mover" && puedeSacar(partida)) return distintas.size === 0 ? "sacar" : null;
    return distintas.size === 1 ? [...distintas.values()][0] : null;
  }, [partida, puedoJugar, movs]);
  useEffect(() => {
    if (!jugadaUnica || reglasAbiertas || salirAbierto || ajustesAbiertos || dadosRodando) return;
    const t = setTimeout(() => {
      empujarAviso({ texto: "Única jugada posible" });
      if (jugadaUnica === "sacar") sacar();
      else mover(jugadaUnica.fichaId, jugadaUnica.opcion);
    }, 900);
    return () => clearTimeout(t);
  }, [jugadaUnica, reglasAbiertas, salirAbierto, ajustesAbiertos, dadosRodando, mover, sacar]);

  // La crónica siempre muestra lo último que pasó.
  const cronicaRef = useRef<HTMLDivElement>(null);
  const ultimoLog = partida?.log[partida.log.length - 1]?.id;
  useEffect(() => {
    const el = cronicaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [ultimoLog]);

  // Aspectos del Altar (antes de salir si no hay partida: usa un hook).
  const miTablero = tableroDe(altarPropio?.equipado.tablero);
  const fichasPorRaza: Partial<Record<RazaId, PiezaFicha>> = {};
  if (enLinea) {
    for (const j of partida?.jugadores ?? []) {
      const pieza = imagenFichasDe(salaOnline?.perfiles?.[j.raza]?.fichas, j.raza);
      if (pieza) fichasPorRaza[j.raza] = pieza;
    }
  }
  const imagenesListas = useImagenesListas([miTablero?.imagen, ...Object.values(fichasPorRaza).map((p) => p?.src)]);

  if (!partida || !jugador) return null;

  const raza = jugador.raza;
  const color = COLOR_TABLERO[raza];
  const destinos = seleccion ? movs.filter((m) => m.fichaId === seleccion) : [];
  const bloqueados = seleccion ? movimientosBloqueados(partida, seleccion) : [];

  const moverA = (m: Movimiento) => {
    audioManager.playSfxBoton();
    setSeleccion(null);
    mover(m.fichaId, m.opcion);
  };

  const onFicha = (id: string) => {
    if (!puedoJugar) return;
    if (apuntandoActivo && activa) {
      if (id === apuntandoActivo.primera && sel?.pasos === 2) {
        // Tocar otra vez la ficha propia la suelta: se vuelve a elegir desde el principio.
        audioManager.playSfxBoton();
        setApuntando({});
        return;
      }
      const o = objetivos.find((x) => x.fichaId === id);
      if (!o) return;
      if (!o.valido) {
        const ahora = Date.now();
        if (ahora - ultimoAvisoObjetivo.current < PAUSA_AVISO_OBJETIVO) return;
        ultimoAvisoObjetivo.current = ahora;
        const motivo = o.motivo ? o.motivo.charAt(0).toLowerCase() + o.motivo.slice(1) : "no se puede elegir.";
        empujarAviso({ texto: `No es un objetivo válido: ${motivo}` });
        return;
      }
      audioManager.playSfxBoton();
      if (sel?.pasos === 2 && !apuntandoActivo.primera) {
        setApuntando({ primera: id });
        return;
      }
      // Objetivo elegido: se confirma en la ventanita junto a su ficha.
      setApuntando({ primera: apuntandoActivo.primera, objetivo: id });
      return;
    }
    const f = partida.fichas.find((x) => x.id === id);
    if (!f) return;
    if (f.rel === null && f.raza === raza && sacarDisponible) {
      audioManager.playSfxBoton();
      sacar();
      return;
    }
    if (!movibles.has(id)) return;
    // Siempre se marca primero dónde caería (también con premios o con un solo
    // dado libre); la ficha se mueve al tocar la casilla de destino.
    audioManager.playSfxBoton();
    setSeleccion((s) => (s === id ? null : id));
  };

  const lanzar = () => {
    audioManager.playSfxBoton();
    tirar();
  };

  /** Dados de cada raza sobre su base (sin conexión): la tirada en curso o la última que hizo. */
  const dadosDe = (r: RazaId): DadosRaza | null => {
    if (r === raza && partida.dados && partida.ultimaTirada?.raza === r) {
      return { orig: partida.dadosOriginales!, ef: partida.dados, usados: partida.usados, actual: true, n: partida.ultimaTirada.n, extra: partida.dadoExtra, usadoExtra: partida.usadoExtra };
    }
    return tiradas[r] ?? null;
  };

  /** Sin conexión: los dados de cada raza en las franjas de arriba y abajo del tablero. */
  /** En línea: los dados del Altar que lleva equipados quien hizo la última tirada. */
  const estiloDados = enLinea ? dadoDe(salaOnline?.perfiles?.[partida.ultimaTirada?.raza ?? raza]?.dado) : null;
  // Aspectos del Altar: el tablero es el de quien mira (también sin conexión); las fichas, las
  // de quien juega cada raza (solo en línea). Solo se usan cuando su imagen ya cargó.
  const aspectoFichas = Object.fromEntries(Object.entries(fichasPorRaza).filter(([, p]) => imagenesListas.has(p!.src))) as Partial<Record<RazaId, PiezaFicha>>;
  const aspectoTablero = miTablero && imagenesListas.has(miTablero.imagen) ? miTablero : null;

  /** La activa lista, también junto a los dados (donde se mira al empezar el turno). */
  const habilidadJuntoDados = (
    <BotonHabilidad
      jugador={jugador}
      controla={puedoJugar}
      usable={!!activa && activaUtil}
      apuntando={!!apuntandoActivo}
      onUsar={usarActiva}
      tam={30}
      soloSiLate
    />
  );
  const jugadoresDados = partida.jugadores.map((j) => ({
    raza: j.raza,
    dados: dadosDe(j.raza),
    activos: j.raza === raza && j.tipo === "humano" && !turnoTomado && partida.fase === "tirar",
    turno: j.raza === raza,
    fortuna: j.fortuna ?? 0,
    habilidad: j.raza === raza ? habilidadJuntoDados : undefined,
  }));

  const confirmarSalida = () => {
    audioManager.playSfxBoton();
    if (enLinea) useOnline.getState().salir();
    else abandonar();
    irA("inicio");
  };

  let pista = "";
  if (dadosRodando) {
    pista = "Los dados ruedan…";
  } else if (apuntandoActivo && activa) {
    pista = `${PIDE[activa][apuntandoActivo.primera ? 1 : 0] ?? ""} · toca la habilidad para cancelar`;
  } else if (!esIA && !esMio && partida.fase !== "evento" && partida.fase !== "fin") {
    pista = `Esperando a ${nombreTurno}…`;
  } else if (partida.fase === "tirar") {
    pista = esIA
      ? "Bot lanzando…"
      : !fichasDe(partida, raza).some((f) => f.rel !== null && f.rel < REL_META_INI)
        ? `Saca un 5 para salir · ${partida.intentos} ${partida.intentos === 1 ? "intento" : "intentos"}`
        : enLinea
          ? "Lanza los dados"
          : "Toca tus dados para lanzar";
  } else if (partida.fase === "mover") {
    if (esIA) pista = "Bot pensando…";
    else if (debeRomper(partida)) pista = "Abandona tu fortaleza: mueve una de sus fichas";
    else if (sacarDisponible && movs.length) pista = "Saca con el 5 o mueve una ficha";
    else if (sacarDisponible) pista = "¡Un 5! Toca tu base";
    else if (salidaBloqueada(partida)) pista = "Salida llena: mueve primero con el otro dado";
    else if (seleccion) pista = "Elige la casilla de destino";
    else pista = "Toca una ficha brillante";
  } else if (partida.fase === "bono") {
    const premio = premioActual(partida);
    const motivo = premio?.motivo === "meta" ? "Premio de llegada" : "Premio por comer";
    const valor = premio?.valor ?? BONO_CAPTURA;
    pista = esIA
      ? "Bot cobrando premio…"
      : jugadaUnica
        ? `${motivo}: +${valor} casillas`
        : `${motivo}: elige ficha (+${valor})`;
  } else if (partida.fase === "evento") pista = "El Portal se agita…";

  const dadosMostrados = partida.dados
    ? { orig: partida.dadosOriginales!, ef: partida.dados, usados: partida.usados, actual: true, extra: partida.dadoExtra ?? null, usadoExtra: !!partida.usadoExtra }
    : partida.ultimaTirada
      ? { orig: partida.ultimaTirada.orig, ef: partida.ultimaTirada.efectivos, usados: [true, true] as [boolean, boolean], actual: false, extra: partida.ultimaTirada.extra ?? null, usadoExtra: true }
      : null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-noise" style={{ background: "var(--color-void-deep)" }}>
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(120% 100% at 50% 40%, #221a3a 0%, #120d26 50%, var(--color-void-deep) 90%)" }}
      />
      <StarField count={18} />

      {/* Salir: solo en la esquina superior izquierda (los demás botones van a la derecha) */}
      <button
        onClick={() => {
          audioManager.playSfxBoton();
          setSalirAbierto(true);
        }}
        className="absolute left-3 top-3 z-40 flex h-9 w-9 items-center justify-center rounded-sm border border-white/15 bg-black/55 text-[color:var(--color-parchment-dim)] transition-colors sm:bg-black/30 sm:backdrop-blur-sm hover:text-[color:var(--color-parchment)] sm:left-5 sm:top-5 sm:h-11 sm:w-11"
        aria-label="Salir de la partida"
        title="Salir de la partida"
      >
        <IconoSalida />
      </button>
      {/* Emotes de la partida en línea, junto al botón de salir */}
      {enLinea && <BotonEmotes className="absolute left-14 top-3 z-40 h-9 w-9 rounded-sm sm:left-[4.75rem] sm:top-5 sm:h-11 sm:w-11" />}

      {espectador ? (
        <div className="pointer-events-none absolute left-1/2 top-3 z-40 -translate-x-1/2 rounded-full border border-white/15 bg-black/55 px-3 py-1 text-[11px] tracking-wide text-[color:var(--color-parchment-dim)] sm:top-5 sm:px-4 sm:py-1.5 sm:text-xs">
          <span className="inline-flex items-center gap-1.5">
            <IcOjo /> Espectador{espectadores > 1 && <span className="text-[color:var(--color-muted)]"> · {espectadores} mirando</span>}
          </span>
        </div>
      ) : (
        espectadores > 0 && (
          // Quienes miran la partida sin jugar: un ojo discreto con cuántos son.
          <div
            className="pointer-events-none absolute left-1/2 top-3 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-[11px] text-[color:var(--color-parchment-dim)] opacity-60 sm:top-5 sm:text-xs"
            title={`${espectadores} ${espectadores === 1 ? "persona mira" : "personas miran"} la partida`}
            aria-label={`${espectadores} ${espectadores === 1 ? "espectador" : "espectadores"}`}
          >
            <IcOjo /> {espectadores}
          </div>
        )
      )}

      <div className="relative flex h-full w-full flex-col ancha:flex-row">
        {/* Tablero (en vertical deja libre la franja de arriba para los botones de las esquinas;
            en horizontal, el lado izquierdo para el botón de Salir) */}
        <div
          className="flex min-h-0 min-w-0 flex-1 items-center justify-center p-2 alta:pt-14 ancha:p-3 ancha:pl-14 sm:alta:pt-[4.5rem] sm:ancha:pl-[4.5rem]"
          style={{ containerType: "size" }}
        >
          <div
            className="flex flex-col"
            style={
              {
                // Sin conexión, arriba y abajo del tablero van las franjas con los dados de cada raza.
                "--lado": enLinea ? "min(100cqw, 100cqh)" : `min(100cqw, calc(100cqh / ${1 + 2 * ALTO_FRANJA}))`,
                width: "var(--lado)",
              } as CSSProperties
            }
          >
            {!enLinea && <FranjaDados lado="arriba" jugadores={jugadoresDados} onTirar={lanzar} />}
          <div className="relative" style={{ width: "var(--lado)", height: "var(--lado)" }}>
            <Board
              aspectoTablero={aspectoTablero}
              aspectoFichas={aspectoFichas}
              fichas={enPausa ? partida.fichas.map((f) => (f.id in salto!.antes ? { ...f, rel: salto!.antes[f.id] } : f)) : partida.fichas}
              razasEnJuego={partida.jugadores.map((j) => j.raza)}
              turno={raza}
              movibles={movibles}
              seleccion={apuntandoActivo?.primera ?? seleccion}
              destinos={destinos}
              bloqueados={bloqueados}
              baseActiva={sacarDisponible}
              derrumbes={partida.derrumbes}
              fortalezas={fortalezasActivas(partida)}
              giro={giro}
              ralentizados={Object.fromEntries(partida.jugadores.map((j) => [j.raza, j.maldicion]))}
              sinRefugios={partida.global?.id === "luna-sangrienta"}
              portalAgitado={partida.fase === "evento" && !saltando}
              muros={partida.muros ?? []}
              efecto={partida.efectoTablero ?? null}
              tachadas={tachadas}
              atenuar={!!apuntandoActivo}
              confirmar={confirmacion}
              rango={sel?.rango}
              dadosEnBases={!enLinea}
              onFicha={onFicha}
              onDestino={moverA}
              onBase={() => {
                audioManager.playSfxBoton();
                sacar();
              }}
            />
            <AtmosferaGlobal id={partida.global?.id ?? null} />
            {enLinea && salaOnline && <EmotesTablero razas={partida.jugadores.map((j) => j.raza)} giro={giro} asientos={salaOnline.asientos} />}
            <CapaDados3D tirada={partida.ultimaTirada} tocable={puedoJugar} rapida={esIA || !esMio} estilo={estiloDados} />
            <AvisoCentral aviso={avisoActual} />
          </div>
            {!enLinea && <FranjaDados lado="abajo" jugadores={jugadoresDados} onTirar={lanzar} />}
          </div>
        </div>

        {/* Panel de control */}
        <div className="flex shrink-0 flex-col gap-3 px-4 pb-4 pt-1 ancha:w-80 ancha:justify-center ancha:pb-4 ancha:pt-16 sm:ancha:pt-20 lg:ancha:w-96">
          {partida.global && <EfectoGlobalActivo efecto={partida.global} jugadores={partida.jugadores.length} />}
          <div className="flex items-center justify-between gap-2">
            <motion.div
              key={`${partida.turno}`}
              className="flex min-w-0 items-center gap-2"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <img src={RAZAS[raza].logo} alt="" className="h-9 w-9 shrink-0 object-contain" style={{ filter: `drop-shadow(0 0 6px ${color.base})` }} />
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Turno de</p>
                <p className="truncate font-display text-base leading-tight tracking-wide" style={{ color: color.claro }}>
                  {RAZAS[raza].nombre}
                </p>
                <p className="text-[11px] text-[color:var(--color-muted)]">
                  <span className="inline-flex items-center gap-1 align-middle">{esIA || turnoTomado ? <IcBot /> : <IcJugador />}</span>{" "}
                  {turnoTomado ? "Bot (se acabó el tiempo)" : esIA ? "Bot" : enLinea ? `${nombreTurno}${esMio ? " (tú)" : ""}` : "Jugador"}
                  {(jugador.fortuna ?? 0) > 0 && (
                    <span style={{ color: "#ffd86b" }} title="Fortuna: los dados que saquen 1 o 2 cuentan como 3">
                      {" · "}✦ fortuna ({jugador.fortuna})
                    </span>
                  )}
                  {jugador.maldicion > 0 && (
                    <span style={{ color: COLOR_DEBILITADO }} title="ralentizado: dados a la mitad">
                      {" · "}
                      <IconoDebilitado titulo="ralentizado" /> ralentizado ({jugador.maldicion})
                    </span>
                  )}
                </p>
              </div>
            </motion.div>
            <div className="flex shrink-0 items-center gap-3">
              <RelojTurno restante={jugadaRestante} desde={salaOnline} color={color.claro} />
              <BotonHabilidad
                jugador={jugador}
                controla={puedoJugar}
                usable={!!activa && activaUtil}
                apuntando={!!apuntandoActivo}
                onUsar={usarActiva}
              />
              <OrdenTurnos razas={partida.jugadores.map((j) => j.raza)} activa={raza} giro={giro} />
            </div>
          </div>

          <div
            className="flex items-center gap-3 rounded-md border px-3 py-3"
            style={{ borderColor: `color-mix(in srgb, ${color.base} 45%, transparent)`, background: "rgba(10,12,24,0.6)" }}
          >
            {enLinea && (
              <div className="flex gap-2" style={{ opacity: dadosMostrados?.actual ? 1 : 0.55 }}>
                {[0, 1].map((i) => (
                  <Dado
                    key={i}
                    valor={dadosMostrados?.orig[i] ?? null}
                    efectivo={dadosMostrados?.ef[i] ?? null}
                    usado={!!dadosMostrados?.actual && dadosMostrados.usados[i]}
                    tirada={partida.ultimaTirada?.n ?? 0}
                    color={COLOR_TABLERO[partida.ultimaTirada?.raza ?? raza].base}
                    estilo={estiloDados}
                  />
                ))}
                {dadosMostrados?.extra ? (
                  <div className="w-9 self-center sm:w-10" title="Dado extra de Paso Firme (1 a 3): solo para avanzar una ficha en el recorrido">
                    <Dado
                      valor={dadosMostrados.extra}
                      efectivo={dadosMostrados.extra}
                      usado={!!dadosMostrados.actual && dadosMostrados.usadoExtra}
                      tirada={partida.ultimaTirada?.n ?? 0}
                      color={COLOR_TABLERO[partida.ultimaTirada?.raza ?? raza].base}
                      compacto
                      estilo={estiloDados}
                    />
                  </div>
                ) : null}
              </div>
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {enLinea && partida.fase === "tirar" && puedoJugar ? (
                <div className="flex items-center gap-2">
                <motion.button
                  onClick={lanzar}
                  className="relative flex-1 rounded-sm border px-4 py-2.5 font-display text-sm tracking-wide"
                  style={{ borderColor: color.claro, color: "#fff6e6", background: `linear-gradient(180deg, ${color.base}, ${color.oscuro})` }}
                  whileTap={{ scale: 0.95 }}
                >
                  {/* Resplandor fijo que solo cambia de opacidad: el móvil lo anima sin repintar la sombra */}
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 rounded-sm"
                    style={{ boxShadow: `0 0 18px ${color.base}` }}
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 1.8, repeat: Infinity }}
                  />
                  Lanzar dados
                </motion.button>
                {habilidadJuntoDados}
                </div>
              ) : null}
              <p className="text-xs leading-snug text-[color:var(--color-parchment-dim)]">{pista}</p>
            </div>
          </div>


          {/* Crónica */}
          <div
            ref={cronicaRef}
            className="hidden max-h-40 flex-col overflow-y-auto rounded-sm border border-white/5 bg-black/20 px-2 py-1.5 ancha:flex"
          >
            {partida.log.slice(-30).map((e) => (
              <p key={e.id} className="py-0.5 text-[11px] leading-snug" style={{ color: e.raza ? COLOR_TABLERO[e.raza].claro : "var(--color-muted)" }}>
                {e.texto}
              </p>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {eventoMostrado && (
          <EventOverlay
            key={eventoMostrado.id}
            resultado={eventoMostrado.resultado}
            onContinuar={() => {
              // Sin conexión: Continuar siempre cierra el evento y aplica su efecto (como siempre).
              // En línea: cada jugador cierra la tarjeta solo en su pantalla; si es quien tiene el
              // turno (y el evento sigue abierto), además aplica el efecto en el tablero para todos.
              const p = useDigitalStore.getState().partida;
              const aplica = !enLinea || (puedoJugar && p?.fase === "evento" && p.contador === eventoMostrado.id);
              if (aplica) cerrarEvento();
              setEventoMostrado(null);
            }}
          />
        )}
      </AnimatePresence>


      <InfoModal open={salirAbierto} onClose={() => setSalirAbierto(false)}>
        <h3 className="mb-3 text-center font-display text-lg text-[color:var(--color-eclipse-gold)]">{espectador ? "¿Dejar de mirar?" : "¿Abandonar la partida?"}</h3>
        <p className="text-center text-sm text-[color:var(--color-parchment-dim)]">
          {espectador ? "Saldrás de la sala." : enLinea ? "Saldrás de la sala y un bot jugará por ti." : "Se perderá el progreso de esta partida."}
        </p>
        {enLinea && !espectador && (
          <p className="mt-2 text-center text-xs text-[color:var(--color-muted)]">
            No ganarás esquirlas ni logros de esta partida. Si abandonas 3 partidas en menos de 20 minutos, no podrás jugar en línea durante 15 minutos.
          </p>
        )}
        <button
          onClick={confirmarSalida}
          className="mt-5 w-full rounded-sm border border-red-400/50 px-4 py-2 font-display text-xs tracking-wide text-red-300"
        >
          Sí, salir al inicio
        </button>
      </InfoModal>
    </div>
  );
}

/** Sin poder usarse: el icono en blanco y negro. */
const BYN: CSSProperties = { filter: "grayscale(1) brightness(0.7)" };

/**
 * La habilidad del jugador de turno, junto al orden de turnos. La activa se usa tocando el
 * icono: late cuando se puede usar, y en blanco y negro (con los turnos que faltan) cuando no.
 * Al pasar el ratón encima se lee qué hace.
 */
function BotonHabilidad({
  jugador,
  controla,
  usable,
  apuntando,
  onUsar,
  tam = 46,
  soloSiLate = false,
}: {
  jugador: Jugador;
  controla: boolean;
  usable: boolean;
  apuntando: boolean;
  onUsar: () => void;
  tam?: number;
  /** Solo se muestra cuando se puede usar (la copia junto a los dados). */
  soloSiLate?: boolean;
}) {
  const quieta = useAjustes((s) => s.bajoRendimiento);
  if (!jugador.habilidad) return null;
  const h = HABILIDADES[jugador.habilidad];
  const activa = h.tipo === "activa";
  const espera = activa ? (jugador.enfriamiento ?? 0) : (jugador.tumba ?? 0);
  const late = controla && (usable || apuntando);
  // En blanco y negro: recargándose, o es tu turno y ahora no se puede usar.
  const byn = espera > 0 || (activa && controla && !late);
  if (soloSiLate && !(activa && late)) return null;
  const icono = <IconoHabilidad id={h.id} tam={tam} contador={espera || undefined} brillo={late} style={byn ? BYN : undefined} />;
  if (!activa || !controla || !late) return <span className="shrink-0" aria-label={h.nombre}>{icono}</span>;
  return (
    <motion.button
      onClick={onUsar}
      className="shrink-0 rounded-full"
      aria-label={apuntando ? `Cancelar ${h.nombre}` : `Usar ${h.nombre}`}
      aria-pressed={apuntando}
      animate={quieta || apuntando ? { scale: apuntando ? 1.08 : 1 } : { scale: [1, 1.1, 1] }}
      transition={quieta || apuntando ? { duration: 0.2 } : { duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
      whileTap={{ scale: 0.92 }}
    >
      {icono}
    </motion.button>
  );
}

/** Milisegundos que la ficha espera, donde la dejó el dado, antes del salto de Paso Firme. */
const PAUSA_PASO_FIRME = 300;

/** Lo que tarda la ficha en recorrer lo del dado (como lo anima el tablero) más la pausa. */
function esperaSalto(antes: Record<string, number | null>, previas: Ficha[] | undefined): number {
  let recorrido = 450;
  for (const [id, rel] of Object.entries(antes)) {
    const prev = previas?.find((f) => f.id === id)?.rel;
    if (rel === null || prev === null || prev === undefined || rel <= prev) continue;
    recorrido = Math.max(recorrido, Math.min(130 * (rel - prev + 1), 2200));
  }
  return recorrido + PAUSA_PASO_FIRME;
}

/** Lo que tarda la ficha en dar el salto de Paso Firme (como lo anima el tablero). */
function duracionSalto(antes: Record<string, number | null>, ahora: Ficha[] | undefined): number {
  let d = 450;
  for (const [id, rel] of Object.entries(antes)) {
    const fin = ahora?.find((f) => f.id === id)?.rel;
    if (rel === null || fin === null || fin === undefined || fin <= rel) continue;
    d = Math.max(d, Math.min(130 * (fin - rel + 1), 2200));
  }
  return d;
}

/** Segundos desde los que el reloj del turno se pone rojo. */
const SEGUNDOS_APURO = 5;

/**
 * En línea: segundos que le quedan al jugador de turno antes de que un bot juegue por él.
 * `desde` es el estado del servidor que trajo `restante`: con cada uno se vuelve a contar.
 */
function RelojTurno({ restante, desde, color }: { restante: number | null; desde: unknown; color: string }) {
  const [seg, setSeg] = useState<number | null>(null);
  useEffect(() => {
    if (restante === null) {
      setSeg(null);
      return;
    }
    const fin = Date.now() + restante;
    const tick = () => setSeg(Math.max(0, Math.ceil((fin - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [restante, desde]);
  if (seg === null) return null;
  const apuro = seg <= SEGUNDOS_APURO;
  const tono = apuro ? "#ff6b6b" : color;
  return (
    <div
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 font-display text-lg tabular-nums leading-none"
      style={{ borderColor: tono, color: tono, background: "rgba(10,12,24,0.6)", boxShadow: apuro ? "0 0 12px rgba(255,80,80,0.55)" : undefined }}
      title="Segundos para jugar antes de que un bot juegue este turno"
      role="timer"
      aria-label={`${seg} segundos`}
    >
      {seg}
    </div>
  );
}

interface AvisoTablero {
  id: number;
  texto: string;
  /** Si lleva raza es un aviso de turno: más grande y con el color de esa raza. */
  raza?: RazaId;
}
let idAviso = 0;
/** En línea: segundos sin jugar antes de recordarle a alguien que es su turno. */
const ESPERA_RECORDATORIO = 20000;
const TITULO_TURNO = "⚔ ¡Tu turno! · Immernacht";
const FONDO_AVISO = "rgba(9, 7, 20, 0.9)";
/** Espacio a cada lado del texto del aviso, y cuánto de él ocupa el degradado. */
const MARGEN_AVISO = "6cqmin";
const FUNDIDO_AVISO = "4.5cqmin";

/**
 * Aviso sobre la franja horizontal del centro del tablero (los carriles de meta
 * de los lados y el portal, donde no hay jugadas que tapar). El fondo se
 * desvanece hacia los bordes para que el tablero siga viéndose por los lados.
 */
function AvisoCentral({ aviso }: { aviso?: AvisoTablero }) {
  const turno = aviso?.raza ? COLOR_TABLERO[aviso.raza] : null;
  const linea = turno?.claro ?? "#e8c468";
  return (
    <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 flex -translate-y-1/2 justify-center" role="status" aria-live="polite">
      <AnimatePresence mode="wait">
        {aviso && (
          <motion.div
            key={aviso.id}
            className="relative flex max-w-[92%] items-center justify-center gap-[0.8cqmin] text-center"
            style={{
              // El fondo abraza al texto; a cada lado deja un margen que se desvanece.
              paddingBlock: turno ? "1.2cqmin" : "1cqmin",
              paddingInline: MARGEN_AVISO,
              background: `linear-gradient(90deg, transparent 0, ${FONDO_AVISO} ${FUNDIDO_AVISO}, ${FONDO_AVISO} calc(100% - ${FUNDIDO_AVISO}), transparent 100%)`,
            }}
            initial={{ opacity: 0, scaleX: 0.55 }}
            animate={{ opacity: 1, scaleX: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            {[0, 1].map((i) => (
              <span
                key={i}
                className={`absolute inset-x-0 h-px ${i ? "bottom-0" : "top-0"}`}
                style={{ background: `linear-gradient(90deg, transparent 0, ${linea} ${MARGEN_AVISO}, ${linea} calc(100% - ${MARGEN_AVISO}), transparent 100%)` }}
              />
            ))}
            {aviso.raza && (
              <img
                src={RAZAS[aviso.raza].logo}
                alt=""
                className="shrink-0 object-contain"
                style={{ width: "3.3cqmin", height: "3.3cqmin", filter: `drop-shadow(0 0 6px ${turno!.base})` }}
              />
            )}
            <p
              className="font-display leading-tight tracking-wide"
              style={
                turno
                  ? { fontSize: "clamp(13px, 2.6cqmin, 22px)", color: turno.claro, textShadow: `0 0 10px ${turno.base}, 0 1px 3px #000` }
                  : { fontSize: "clamp(11px, 1.6cqmin, 14px)", color: "#fff6e6", textShadow: "0 1px 3px #000" }
              }
            >
              {aviso.texto}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Icono de salida: una puerta con una flecha que sale (no una X de cerrar). */
/**
 * Orden de los turnos en una cuadrícula de 2×2: cada raza está en la misma
 * esquina que su base en el tablero (con el giro de la vista), así que el
 * turno pasa en sentido antihorario igual que en el tablero.
 */
/** Emote de cada jugador en línea, en la esquina del tablero donde está su base. */
function EmotesTablero({ razas, giro, asientos }: { razas: RazaId[]; giro: number; asientos: Record<RazaId, Asiento> }) {
  // Esquina en sentido horario desde arriba a la izquierda (igual que en OrdenTurnos).
  const posicion = ["left-[4%] top-[4%]", "right-[4%] top-[4%]", "right-[4%] bottom-[4%]", "left-[4%] bottom-[4%]"];
  return (
    <>
      {razas.map((r) => {
        const a = asientos[r];
        if (a.tipo !== "humano") return null;
        const esquina = ((((4 - CUARTO[r]) % 4) + Math.round(giro / 90)) % 4 + 4) % 4;
        return <GloboEmote key={r} jugadorId={a.jugadorId} tam={56} color={COLOR_TABLERO[r].claro} className={`absolute ${posicion[esquina]}`} />;
      })}
    </>
  );
}

function OrdenTurnos({ razas, activa, giro }: { razas: RazaId[]; activa: RazaId; giro: number }) {
  // Esquina en sentido horario desde arriba a la izquierda: 0 ↖, 1 ↗, 2 ↘, 3 ↙.
  const esquina = (r: RazaId) => ((((4 - CUARTO[r]) % 4) + Math.round(giro / 90)) % 4 + 4) % 4;
  const celdas: (RazaId | null)[] = [null, null, null, null];
  for (const r of razas) celdas[esquina(r)] = r;
  // Posición en la cuadrícula (filas de izquierda a derecha): ↖ ↗ / ↙ ↘
  const enCuadricula = [celdas[0], celdas[1], celdas[3], celdas[2]];
  return (
    <div className="grid shrink-0 grid-cols-2 gap-1" aria-label="Orden de los turnos">
      {enCuadricula.map((r, i) =>
        r ? (
          <div
            key={r}
            className="flex h-8 w-8 items-center justify-center rounded-sm border transition-colors"
            title={RAZAS[r].nombre}
            style={{
              borderColor: r === activa ? COLOR_TABLERO[r].claro : "rgba(255,255,255,0.08)",
              background: r === activa ? `color-mix(in srgb, ${COLOR_TABLERO[r].base} 28%, transparent)` : "transparent",
            }}
          >
            <img
              src={RAZAS[r].logo}
              alt={RAZAS[r].nombre}
              className="h-5 w-5 object-contain"
              style={{ opacity: r === activa ? 1 : 0.55 }}
            />
          </div>
        ) : (
          <div key={`vacia-${i}`} className="h-8 w-8 rounded-sm border border-dashed border-white/5" />
        )
      )}
    </div>
  );
}

function IconoSalida() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10" />
      <path d="M14 8l4 4-4 4" />
      <path d="M18 12H9" />
    </svg>
  );
}

/** Aviso del evento global que sigue en curso (Niebla Espesa, Luna Sangrienta). */
function EfectoGlobalActivo({ efecto, jugadores }: { efecto: { id: string; turnos: number }; jugadores: number }) {
  const def = EVENTOS_GLOBALES.find((e) => e.id === efecto.id);
  if (!def) return null;
  const que = efecto.id === "niebla-espesa" ? "nadie puede capturar" : "sin escudos, fortalezas ni refugios";
  // El motor cuenta turnos de jugador; aquí un turno es una ronda completa (todos juegan una vez).
  const rondas = Math.ceil(efecto.turnos / jugadores);
  return (
    <motion.div
      className="flex items-center justify-center gap-2 rounded-full border px-3 py-1 text-[11px]"
      style={{
        borderColor: "color-mix(in srgb, var(--global-bright) 45%, transparent)",
        background: "color-mix(in srgb, var(--global-deep) 80%, transparent)",
        color: "var(--global-bright)",
      }}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      title={def.efecto}
    >
      <IcLuna />
      <span className="font-display tracking-wide">{def.nombre}</span>
      <span className="text-[color:var(--color-parchment-dim)]">
        · {que} · {rondas === 1 ? "queda 1 turno" : `quedan ${rondas} turnos`}
      </span>
    </motion.div>
  );
}
