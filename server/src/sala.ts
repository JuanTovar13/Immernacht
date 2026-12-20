/* ============================================================
   Una sala de juego en línea (un Durable Object por sala).
   El servidor es la autoridad: guarda la partida, tira los dados,
   valida cada jugada con el mismo motor de la app y juega los
   turnos de las máquinas y de los jugadores desconectados.
   ============================================================ */
import { DurableObject } from "cloudflare:workers";
import * as motor from "../../src/game/digital/engine";
import { elegirAccion } from "../../src/game/digital/bot";
import { tiempoDeJugada } from "../../src/game/digital/tiempo";
import { ORDEN_RAZAS, type RazaId } from "../../src/game/types";
import { habilidadesDe, habilidadValida, VERSION_EQUILIBRIO, type HabilidadId } from "../../src/game/habilidades";
import { leerSesion, perfilesDe, registrarPartida, type EnvCuentas } from "./cuentas";
import { emotesDe } from "./altar";
import { ESPERA_EMOTE, puedeUsarEmote } from "../../src/game/objetos";
import { castigoDe, recompensarPartida, registrarAbandono } from "./logros";
import {
  SEGUNDOS_CUENTA,
  SEGUNDOS_ESPERA,
  MAX_SALA,
  type AccionJuego,
  type Asiento,
  type CodigoError,
  type MensajeCliente,
  type MensajeServidor,
  type PerfilBreve,
  type PropuestaCambio,
  type VistaSala,
} from "../../src/game/online/protocolo";
import type { Partida } from "../../src/game/digital/engine";

export interface Env extends EnvCuentas {
  SALAS: DurableObjectNamespace<Sala>;
}

interface EstadoSala {
  codigo: string;
  /** Jugar con habilidades (lo decide el anfitrión; sin definir = sí). */
  conHabilidades?: boolean;
  anfitrion: string | null;
  jugadores: { id: string; nombre: string }[];
  asientos: Record<RazaId, Asiento>;
  partida: Partida | null;
  /** Momento del último cambio de la partida (para el ritmo de las máquinas). */
  ultimoCambio: number;
  /** Cuándo empezó el evento que se está mostrando. */
  eventoDesde: number | null;
  /** Raza cuyo turno juega un bot porque a su jugador se le acabó el tiempo (hasta que pase el turno). */
  botPor?: RazaId | null;
  /** Cuenta de Google de cada jugador que inició sesión (jugadorId → id de la cuenta). */
  cuentas?: Record<string, string>;
  /** Perfil (lo equipado del Altar) y emotes de cada jugador con cuenta, por jugadorId. */
  perfilesSala?: Record<string, PerfilBreve>;
  emotesSala?: Record<string, string[]>;
  /** Cuentas que juegan la partida en curso, por raza (se fijan al empezar: abandonar cuenta como derrota). */
  cuentasPartida?: Partial<Record<RazaId, string>>;
  /** Nombre y foto de esas cuentas (se cargan una vez al empezar). */
  perfilesPartida?: Partial<Record<RazaId, PerfilBreve>> | null;
  /** La partida terminada ya se guardó para el podio. */
  registrada?: boolean;
  /** Personas (no máquinas) que empezaron la partida en curso. */
  humanosPartida?: number;
  /** Cuándo se abrió el Portal (para la duración en las estadísticas). */
  inicioPartida?: number;
  /** Razas cuyo jugador abandonó la partida en curso (no ganan nada de ella). */
  abandonaron?: RazaId[];
  /** Desde cuándo está desconectado cada jugador. */
  desconectadoDesde: Record<string, number>;
  /**
   * Desde cuándo no queda nadie conectado con la partida a medias (la partida está en pausa).
   * Vuelve a null al anotar el abandono de todos o al volver alguien.
   */
  vaciaDesde?: number | null;
  /** Jugadores que el anfitrión sacó de la sala (no pueden volver a entrar). */
  expulsados?: string[];
  actividad: number;
  /** Jugadores que marcaron "Listo" en la sala de espera. */
  listos: string[];
  propuestas: PropuestaCambio[];
  /** Cuándo empezó la cuenta regresiva en marcha (sirve de identificador), o null. */
  cuentaDesde: number | null;
  /** Cuándo termina esa cuenta y se abre el Portal. */
  cuentaFin?: number | null;
  /** true: la cuenta corta (todos listos); false: la de espera (alguien está listo). */
  cuentaCorta?: boolean;
}

/** Margen tras la cuenta para que a todos les dé tiempo de ver el "1". */
const MARGEN_CUENTA = 400;

/** Ritmo de las jugadas automáticas (ms). */
const RITMO_MAQUINA = 900;
/** Un jugador desconectado en su turno: tras este tiempo juega una máquina por él. */
const ESPERA_DESCONECTADO = 10_000;
/** Un evento del jugador de turno se cierra solo tras este tiempo si no pulsa Continuar. */
const EVENTO_HUMANO = 30_000;
/** Los eventos de las máquinas se cierran solos (da tiempo a leerlos). */
const EVENTO_MAQUINA = 9_000;
/** Si el anfitrión lleva tanto tiempo desconectado, la sala pasa a otro jugador conectado. */
const ESPERA_ANFITRION = 30_000;
/** Quien sigue desconectado tanto tiempo cuando termina la partida, la abandonó. */
const AUSENCIA_ABANDONO = 60_000;
/** Con la partida en pausa (nadie conectado) tanto tiempo, todos los jugadores la abandonaron. */
const PAUSA_ABANDONO = 5 * 60_000;
/** Si una alarma no pudo hacer lo que ya había vencido, se reintenta tras este tiempo. */
const REINTENTO_ALARMA = 5_000;
/** Una sala sin nadie conectado se borra tras este tiempo. */
const CADUCIDAD = 24 * 60 * 60 * 1000;

/** La habilidad con la que juega un asiento: la elegida; si no, la pasiva (jugadores) o una al azar (bots). */
function habilidadDeAsiento(raza: RazaId, a: Asiento): HabilidadId {
  const elegida = a.tipo === "humano" || a.tipo === "ia" ? a.habilidad : undefined;
  if (habilidadValida(raza, elegida)) return elegida;
  const { pasiva, activa } = habilidadesDe(raza);
  return a.tipo === "ia" && Math.random() < 0.5 ? activa.id : pasiva.id;
}

function asientosIniciales(): Record<RazaId, Asiento> {
  return { humanos: { tipo: "libre" }, elfos: { tipo: "libre" }, enanos: { tipo: "libre" }, nomuertos: { tipo: "libre" } };
}

export class Sala extends DurableObject<Env> {
  private estado: EstadoSala | null = null;
  /** Conexiones que se están cerrando (aún aparecen en getWebSockets mientras se procesa el cierre). */
  private cerrados = new WeakSet<WebSocket>();
  /** Último emote de cada jugador (para que no se puedan mandar en ráfaga). */
  private ultimoEmote = new Map<string, number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const guardado = (await ctx.storage.get<EstadoSala>("estado")) ?? null;
      // Salas guardadas antes de que existieran "Listo" y los intercambios.
      this.estado = guardado && { ...guardado, listos: guardado.listos ?? [], propuestas: guardado.propuestas ?? [], cuentaDesde: guardado.cuentaDesde ?? null, cuentaFin: guardado.cuentaFin ?? null };
    });
  }

  /* ---------------- Conexiones ---------------- */

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/crear") {
      if (this.estado) return new Response("ocupado", { status: 409 });
      const codigo = await req.text();
      this.estado = {
        codigo,
        anfitrion: null,
        jugadores: [],
        asientos: asientosIniciales(),
        partida: null,
        ultimoCambio: Date.now(),
        eventoDesde: null,
        desconectadoDesde: {},
        actividad: Date.now(),
        listos: [],
        propuestas: [],
        cuentaDesde: null,
      };
      await this.guardar();
      await this.programar();
      return new Response("ok");
    }

    if (req.headers.get("Upgrade") !== "websocket") return new Response("Se esperaba un WebSocket", { status: 426 });
    const [cliente, servidor] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(servidor);
    if (!this.estado) {
      this.enviar(servidor, { t: "error", codigo: "no-existe", mensaje: "Esa sala no existe o ya caducó." });
      servidor.close(4004, "no-existe");
    }
    return new Response(null, { status: 101, webSocket: cliente });
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    const e = this.estado;
    if (!e || typeof data !== "string") return;
    let msg: MensajeCliente;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    e.actividad = Date.now();
    const yo = (ws.deserializeAttachment() as { jugadorId?: string } | null)?.jugadorId;

    if (msg.t === "hola") return this.hola(ws, msg.jugadorId, msg.nombre, msg.token, msg.espectar === true, msg.vincular === true);
    if (!yo) return this.error(ws, "invalido", "Primero hay que identificarse.");

    switch (msg.t) {
      case "elegirRaza":
        return this.elegirRaza(ws, yo, msg.raza);
      case "elegirHabilidad":
        return this.elegirHabilidad(yo, msg.raza, msg.habilidad);
      case "conHabilidades":
        return this.ponerHabilidades(yo, msg.activo === true);
      case "soltarRaza":
        if (e.partida) return;
        this.soltar(yo);
        this.olvidarPropuestas(yo);
        this.desmarcar(yo);
        return this.cambio();
      case "listo":
        if (e.partida) return;
        e.listos = e.listos.filter((id) => id !== yo);
        // Solo quien tiene raza juega: los demás no votan.
        if (msg.valor && this.razaDe(yo)) e.listos.push(yo);
        return this.cambio();
      case "proponerCambio":
        return this.proponerCambio(ws, yo, msg.raza);
      case "responderCambio": {
        if (e.partida) return;
        const p = e.propuestas.find((x) => x.de === msg.de && x.a === yo);
        if (!p) return;
        e.propuestas = e.propuestas.filter((x) => x !== p);
        if (msg.aceptar) this.intercambiar(p.de, yo);
        return this.cambio();
      }
      case "cancelarCambio":
        e.propuestas = e.propuestas.filter((x) => x.de !== yo);
        return this.cambio();
      case "volverASala":
        return this.volverASala(yo);
      case "cambiarAsiento":
        return this.cambiarAsiento(ws, yo, msg.raza, msg.a);
      case "expulsar":
        return this.expulsar(ws, yo, msg.jugadorId);
      case "empezar":
        return this.empezar(ws, yo);
      case "accion":
        return this.accion(ws, yo, msg.accion);
      case "emote":
        return this.emote(yo, msg.id);
      case "meVoy":
        return this.desconexion(ws, true);
      case "salir":
        await this.salir(yo);
        ws.close(1000, "salió");
        // Si tenía la sala abierta en otro dispositivo con la misma cuenta, también sale de ahí.
        for (const s of this.ctx.getWebSockets()) {
          if (s === ws || (s.deserializeAttachment() as { jugadorId?: string } | null)?.jugadorId !== yo) continue;
          this.cerrados.add(s);
          this.cerrarCon(s, "salio", "Saliste de la sala desde otro dispositivo.");
        }
        return;
    }
  }

  async webSocketClose(ws: WebSocket) {
    await this.desconexion(ws);
  }

  async webSocketError(ws: WebSocket) {
    await this.desconexion(ws);
  }

  /** `seFue`: cerró el juego a propósito, así que un bot juega por él sin esperar. */
  private async desconexion(ws: WebSocket, seFue = false) {
    const e = this.estado;
    const yo = (ws.deserializeAttachment() as { jugadorId?: string } | null)?.jugadorId;
    this.cerrados.add(ws);
    if (!e || !yo) return;
    // Puede tener otra pestaña abierta: solo cuenta como desconectado si no queda ninguna.
    if (!this.conectados().has(yo) && e.jugadores.some((j) => j.id === yo)) {
      const desde = seFue ? Date.now() - ESPERA_DESCONECTADO : Date.now();
      // El cierre del socket llega después del aviso: no le devuelve la espera.
      e.desconectadoDesde[yo] = Math.min(e.desconectadoDesde[yo] ?? desde, desde);
    }
    // Se fue el último: la partida queda en pausa (sin jugadas automáticas que nadie vería).
    if (this.conectados().size === 0 && e.partida && e.partida.fase !== "fin") e.vaciaDesde ??= Date.now();
    e.actividad = Date.now();
    await this.cambio();
  }

  /* ---------------- Sala de espera ---------------- */

  private async hola(ws: WebSocket, jugadorId: string, nombreCrudo: string, token: string | undefined, espectar: boolean, vincular: boolean) {
    const e = this.estado!;
    const estabaVacia = this.conectados().size === 0;
    const nombre = String(nombreCrudo ?? "").trim().slice(0, 20);
    if (!jugadorId || typeof jugadorId !== "string" || jugadorId.length > 64 || !nombre) {
      return this.error(ws, "invalido", "Falta tu nombre.");
    }
    // Con sesión, sus partidas cuentan para el podio de sus grupos y para sus logros.
    const cuenta = this.env.DB ? await leerSesion(token, this.env.SESSION_SECRET, this.env.DB).catch(() => null) : null;
    if (e.expulsados?.includes(jugadorId) || (cuenta && e.expulsados?.includes(`c:${cuenta}`))) return this.cerrarCon(ws, "expulsado", "El anfitrión te sacó de esta sala.");
    // La misma cuenta ya está en la sala desde otro dispositivo: este entra como ese mismo jugador
    // (su asiento, su raza y sus turnos), en lugar de como alguien nuevo.
    if (cuenta && vincular && !e.jugadores.some((j) => j.id === jugadorId)) {
      const mismo = e.jugadores.find((j) => e.cuentas?.[j.id] === cuenta);
      if (mismo) jugadorId = mismo.id;
    }
    const existente = e.jugadores.find((j) => j.id === jugadorId);
    if (!existente && this.env.DB) {
      // Quien abandonó muchas partidas seguidas no puede entrar a salas nuevas por un rato.
      const hasta = await castigoDe(this.env.DB, quienes(jugadorId, cuenta)).catch(() => null);
      if (hasta) {
        const min = Math.max(1, Math.ceil((hasta - Date.now()) / 60_000));
        return this.cerrarCon(ws, "castigo", `Abandonaste varias partidas en poco tiempo. Podrás volver a jugar en línea en ${min === 1 ? "1 minuto" : `${min} minutos`}.`);
      }
    }
    if (existente) {
      existente.nombre = nombre;
    } else {
      if (e.jugadores.length >= MAX_SALA) return this.cerrarCon(ws, "llena", "La sala está llena.");
      // Con una partida en curso solo se entra a mirarla (y hay que confirmarlo antes).
      if (e.partida && e.partida.fase !== "fin" && !espectar) return this.cerrarCon(ws, "ya-empezo", "Ya hay una partida en curso en esta sala.");
      e.jugadores.push({ id: jugadorId, nombre });
      // Se sienta solo en el primer asiento libre (si no hay, queda sin raza y mira la partida).
      const libre = e.partida ? undefined : ORDEN_RAZAS.find((r) => e.asientos[r].tipo === "libre");
      if (libre) e.asientos[libre] = { tipo: "humano", jugadorId };
    }
    if (!e.anfitrion) e.anfitrion = jugadorId;
    e.cuentas = { ...(e.cuentas ?? {}) };
    e.perfilesSala = { ...(e.perfilesSala ?? {}) };
    e.emotesSala = { ...(e.emotesSala ?? {}) };
    if (cuenta) {
      e.cuentas[jugadorId] = cuenta;
      // Lo que lleva equipado y sus emotes (se vuelven a leer cada vez que entra).
      try {
        const [[perfil], emotes] = await Promise.all([perfilesDe(this.env.DB!, [cuenta]), emotesDe(this.env.DB!, cuenta)]);
        if (perfil) e.perfilesSala[jugadorId] = perfil;
        e.emotesSala[jugadorId] = emotes;
      } catch (err) {
        console.error("No se pudo cargar el perfil del jugador", err);
      }
    } else {
      delete e.cuentas[jugadorId];
      delete e.perfilesSala[jugadorId];
      delete e.emotesSala[jugadorId];
    }
    delete e.desconectadoDesde[jugadorId];
    ws.serializeAttachment({ jugadorId });
    this.enviar(ws, { t: "identidad", jugadorId });
    if (estabaVacia && e.partida && e.partida.fase !== "fin") {
      // La partida estaba en pausa: se reanuda con el tiempo de la jugada (o del evento) completo.
      e.ultimoCambio = Date.now();
      if (e.eventoDesde !== null) e.eventoDesde = Date.now();
    }
    e.vaciaDesde = null;
    await this.cambio();
  }

  private razaDe(jugadorId: string): RazaId | undefined {
    const e = this.estado!;
    return ORDEN_RAZAS.find((r) => {
      const a = e.asientos[r];
      return a.tipo === "humano" && a.jugadorId === jugadorId;
    });
  }

  private soltar(jugadorId: string) {
    const r = this.razaDe(jugadorId);
    if (r) this.estado!.asientos[r] = { tipo: "libre" };
  }

  private async elegirRaza(ws: WebSocket, yo: string, raza: RazaId) {
    const e = this.estado!;
    if (e.partida) return this.error(ws, "ya-empezo", "La partida ya empezó.");
    if (!ORDEN_RAZAS.includes(raza)) return;
    const a = e.asientos[raza];
    if (a.tipo === "humano" && a.jugadorId !== yo) return this.error(ws, "no-permitido", "Ese asiento ya está ocupado.");
    if (a.tipo === "nadie") return this.error(ws, "no-permitido", "El anfitrión cerró ese asiento.");
    this.soltar(yo);
    e.asientos[raza] = { tipo: "humano", jugadorId: yo };
    this.olvidarPropuestas(yo);
    this.desmarcar(yo);
    await this.cambio();
  }

  /** La habilidad de un asiento: la de su raza para quien lo ocupa, o la de un bot para el anfitrión. */
  private async elegirHabilidad(yo: string, raza: RazaId, habilidad: HabilidadId | null) {
    const e = this.estado!;
    if (e.partida || !ORDEN_RAZAS.includes(raza)) return;
    const a = e.asientos[raza];
    // Sin habilidad: solo un bot, que la sortea al empezar.
    if (habilidad == null) {
      if (a.tipo !== "ia" || e.anfitrion !== yo || a.habilidad === undefined) return;
      e.asientos[raza] = { tipo: "ia" };
      return this.cambio();
    }
    if (!habilidadValida(raza, habilidad)) return;
    if (a.tipo === "humano" && a.jugadorId === yo) e.asientos[raza] = { ...a, habilidad };
    else if (a.tipo === "ia" && e.anfitrion === yo) e.asientos[raza] = { ...a, habilidad };
    else return;
    await this.cambio();
  }

  /** El anfitrión elige jugar con o sin habilidades (no durante la cuenta atrás: cambiaría las reglas a quien ya está listo). */
  private async ponerHabilidades(yo: string, activo: boolean) {
    const e = this.estado!;
    if (e.partida || e.anfitrion !== yo || e.cuentaDesde != null) return;
    if ((e.conHabilidades ?? true) === activo) return;
    e.conHabilidades = activo;
    await this.cambio();
  }

  /** Quien cambia de raza deja de estar "Listo" (puede que aún no lo esté). */
  private desmarcar(...ids: string[]) {
    const e = this.estado!;
    e.listos = e.listos.filter((id) => !ids.includes(id));
  }

  private olvidarPropuestas(...ids: string[]) {
    const e = this.estado!;
    e.propuestas = e.propuestas.filter((p) => !ids.includes(p.de) && !ids.includes(p.a));
  }

  private async proponerCambio(ws: WebSocket, yo: string, raza: RazaId) {
    const e = this.estado!;
    if (e.partida || !ORDEN_RAZAS.includes(raza)) return;
    const a = e.asientos[raza];
    if (a.tipo !== "humano" || a.jugadorId === yo) return this.error(ws, "invalido", "Ese asiento no tiene a otro jugador.");
    const otro = a.jugadorId;
    // Si el otro ya me lo había propuesto, ambos quieren: se cambia directamente.
    if (e.propuestas.some((p) => p.de === otro && p.a === yo)) {
      this.intercambiar(otro, yo);
    } else {
      e.propuestas = [...e.propuestas.filter((p) => p.de !== yo), { de: yo, a: otro }];
    }
    await this.cambio();
  }

  /** `de` se queda la raza de `a`; `a` se queda la de `de` (o ninguna, si `de` no tenía). */
  private intercambiar(de: string, a: string) {
    const e = this.estado!;
    const razaDe = this.razaDe(de);
    const razaA = this.razaDe(a);
    if (!razaA) return;
    e.asientos[razaA] = { tipo: "humano", jugadorId: de };
    if (razaDe) e.asientos[razaDe] = { tipo: "humano", jugadorId: a };
    this.olvidarPropuestas(de, a);
    this.desmarcar(de, a);
  }

  /** Tras la victoria, la sala vuelve a la selección de razas con los mismos jugadores. */
  private async volverASala(yo: string) {
    const e = this.estado!;
    if (!e.partida || e.partida.fase !== "fin" || !e.jugadores.some((j) => j.id === yo)) return;
    e.partida = null;
    e.eventoDesde = null;
    e.botPor = null;
    // Los asientos que no jugaron vuelven a estar libres para quien quiera sentarse.
    for (const r of ORDEN_RAZAS) if (e.asientos[r].tipo === "nadie") e.asientos[r] = { tipo: "libre" };
    e.listos = [];
    e.propuestas = [];
    this.cancelarCuenta();
    await this.cambio();
  }

  /**
   * Arranca, acorta o cancela la cuenta regresiva:
   * - todos los presentes listos → cuenta corta (SEGUNDOS_CUENTA);
   * - con más de un jugador en la sala y alguien listo → cuenta de espera (SEGUNDOS_ESPERA),
   *   al final de la cual la partida empieza aunque no todos lo hayan marcado;
   * - nadie listo (o no hay facciones suficientes) → sin cuenta.
   */
  private revisarCuenta() {
    const e = this.estado!;
    const conectados = this.conectados();
    // Solo votan quienes tienen raza: los demás mirarán la partida.
    const presentes = e.jugadores.filter((j) => conectados.has(j.id) && this.razaDe(j.id));
    const activos = ORDEN_RAZAS.filter((r) => e.asientos[r].tipo === "humano" || e.asientos[r].tipo === "ia");
    const valida = !e.partida && activos.length >= 2 && presentes.length > 0;
    const listos = presentes.filter((j) => e.listos.includes(j.id)).length;
    const ahora = Date.now();
    const arrancar = (segundos: number, corta: boolean) => {
      e.cuentaDesde = ahora;
      e.cuentaFin = ahora + segundos * 1000;
      e.cuentaCorta = corta;
    };
    if (valida && listos > 0 && listos === presentes.length) {
      if (e.cuentaFin == null || e.cuentaFin - ahora > SEGUNDOS_CUENTA * 1000) arrancar(SEGUNDOS_CUENTA, true);
    } else if (valida && listos > 0 && presentes.length > 1) {
      // Si venía la cuenta corta (alguien dejó de estar listo o llegó otro jugador), vuelve la de espera.
      if (e.cuentaFin == null || e.cuentaCorta) arrancar(SEGUNDOS_ESPERA, false);
    } else this.cancelarCuenta();
  }

  private cancelarCuenta() {
    const e = this.estado!;
    e.cuentaDesde = null;
    e.cuentaFin = null;
    e.cuentaCorta = false;
  }

  private finCuenta(): number | null {
    const e = this.estado;
    if (!e || e.cuentaDesde == null) return null;
    // Salas guardadas antes de la cuenta de espera: solo tienen el inicio.
    return (e.cuentaFin ?? e.cuentaDesde + SEGUNDOS_CUENTA * 1000) + MARGEN_CUENTA;
  }

  /** El anfitrión saca a un jugador de la sala de espera (p. ej. alguien que se fue y ocupa un lugar). */
  private async expulsar(ws: WebSocket, yo: string, otro: string) {
    const e = this.estado!;
    if (e.anfitrion !== yo) return this.error(ws, "no-permitido", "Solo el anfitrión puede sacar jugadores.");
    if (e.partida) return this.error(ws, "no-permitido", "No se puede sacar a nadie durante la partida.");
    if (otro === yo || !e.jugadores.some((j) => j.id === otro)) return;
    this.soltar(otro);
    this.olvidarPropuestas(otro);
    this.desmarcar(otro);
    e.jugadores = e.jugadores.filter((j) => j.id !== otro);
    const cuentaOtro = e.cuentas?.[otro];
    if (e.cuentas) delete e.cuentas[otro];
    delete e.desconectadoDesde[otro];
    // También su cuenta: no puede volver a entrar desde otro dispositivo.
    e.expulsados = [...(e.expulsados ?? []), otro, ...(cuentaOtro ? [`c:${cuentaOtro}`] : [])];
    // Si tiene la sala abierta, se le avisa y se cierra su conexión.
    for (const s of this.ctx.getWebSockets()) {
      if ((s.deserializeAttachment() as { jugadorId?: string } | null)?.jugadorId !== otro) continue;
      this.cerrados.add(s);
      this.cerrarCon(s, "expulsado", "El anfitrión te sacó de esta sala.");
    }
    await this.cambio();
  }

  /** Si el anfitrión se fue (desconectado hace rato), la sala pasa al primer jugador conectado. */
  private revisarAnfitrion() {
    const e = this.estado!;
    const conectados = this.conectados();
    if (e.anfitrion && conectados.has(e.anfitrion)) return;
    const desde = e.anfitrion ? e.desconectadoDesde[e.anfitrion] : undefined;
    const sigueEnSala = !!e.anfitrion && e.jugadores.some((j) => j.id === e.anfitrion);
    if (sigueEnSala && (desde === undefined || Date.now() - desde < ESPERA_ANFITRION)) return;
    const nuevo = e.jugadores.find((j) => conectados.has(j.id));
    if (nuevo) e.anfitrion = nuevo.id;
  }

  private async cambiarAsiento(ws: WebSocket, yo: string, raza: RazaId, destino?: "libre" | "ia" | "nadie") {
    const e = this.estado!;
    if (e.partida) return;
    if (e.anfitrion !== yo) return this.error(ws, "no-permitido", "Solo el anfitrión puede cambiar los asientos.");
    const a = e.asientos[raza];
    if (!a || a.tipo === "humano") return;
    const siguiente: Record<"libre" | "ia" | "nadie", "libre" | "ia" | "nadie"> = { libre: "ia", ia: "nadie", nadie: "libre" };
    const tipo = destino === "libre" || destino === "ia" || destino === "nadie" ? destino : siguiente[a.tipo];
    if (tipo === a.tipo) return;
    e.asientos[raza] = { tipo };
    // Cambió la mesa: si había cuenta regresiva, vuelve a empezar.
    this.cancelarCuenta();
    await this.cambio();
  }

  private async empezar(ws: WebSocket, yo: string) {
    const e = this.estado!;
    if (e.partida) return;
    if (e.anfitrion !== yo) return this.error(ws, "no-permitido", "Solo el anfitrión puede empezar.");
    if (!this.iniciarPartida()) return this.error(ws, "invalido", "Se necesitan al menos 2 facciones.");
    await this.cambio();
  }

  /** Crea la partida con los asientos actuales. false si no hay facciones suficientes. */
  private iniciarPartida(): boolean {
    const e = this.estado!;
    const activos = ORDEN_RAZAS.filter((r) => e.asientos[r].tipo === "humano" || e.asientos[r].tipo === "ia");
    if (activos.length < 2) return false;
    // Los asientos que nadie tomó no juegan.
    for (const r of ORDEN_RAZAS) if (e.asientos[r].tipo === "libre") e.asientos[r] = { tipo: "nadie" };
    e.partida = motor.crearPartida(activos.map((r) => ({ raza: r, tipo: e.asientos[r].tipo === "humano" ? "humano" : "ia", habilidad: (e.conHabilidades ?? true) ? habilidadDeAsiento(r, e.asientos[r]) : undefined })));
    e.cuentasPartida = {};
    for (const r of activos) {
      const a = e.asientos[r];
      const cuenta = a.tipo === "humano" ? e.cuentas?.[a.jugadorId] : undefined;
      if (cuenta) e.cuentasPartida[r] = cuenta;
    }
    e.registrada = false;
    e.inicioPartida = Date.now();
    e.humanosPartida = activos.filter((r) => e.asientos[r].tipo === "humano").length;
    e.abandonaron = [];
    e.perfilesPartida = null;
    e.botPor = null;
    e.ultimoCambio = Date.now();
    e.listos = [];
    e.propuestas = [];
    this.cancelarCuenta();
    return true;
  }

  /** Abandona la sala. En plena partida, una máquina toma su lugar. */
  private async salir(yo: string) {
    const e = this.estado!;
    const raza = this.razaDe(yo);
    if (e.partida) {
      if (raza && e.partida.fase !== "fin") await this.abandono(yo, raza);
      if (raza) {
        e.asientos[raza] = { tipo: "ia" };
        e.partida = { ...e.partida, jugadores: e.partida.jugadores.map((j) => (j.raza === raza ? { ...j, tipo: "ia" } : j)) };
      }
    } else {
      this.soltar(yo);
    }
    this.olvidarPropuestas(yo);
    this.desmarcar(yo);
    e.jugadores = e.jugadores.filter((j) => j.id !== yo);
    delete e.desconectadoDesde[yo];
    if (e.anfitrion === yo) e.anfitrion = e.jugadores[0]?.id ?? null;
    await this.cambio();
  }

  /** Anota que el jugador abandonó la partida en curso (solo cuenta si había otra persona). */
  private async abandono(jugadorId: string, raza: RazaId) {
    const e = this.estado!;
    if ((e.humanosPartida ?? 0) < 2 || e.abandonaron?.includes(raza)) return;
    e.abandonaron = [...(e.abandonaron ?? []), raza];
    if (!this.env.DB) return;
    try {
      await registrarAbandono(this.env.DB, quienes(jugadorId, e.cuentasPartida?.[raza] ?? e.cuentas?.[jugadorId] ?? null));
    } catch (err) {
      console.error("No se pudo anotar el abandono", err);
    }
  }

  /* ---------------- Partida ---------------- */

  /** ¿Quién controla la raza que tiene el turno? (null = una máquina) */
  private controlador(p: Partida): string | null {
    const a = this.estado!.asientos[motor.jugadorActual(p).raza];
    return a.tipo === "humano" ? a.jugadorId : null;
  }

  private async accion(ws: WebSocket, yo: string, accion: AccionJuego) {
    const e = this.estado!;
    const p = e.partida;
    if (!p || p.fase === "fin") return;
    if (this.controlador(p) !== yo) return this.error(ws, "no-permitido", "No es tu turno.");
    if (e.botPor === motor.jugadorActual(p).raza && accion.tipo !== "cerrarEvento") {
      return this.error(ws, "no-permitido", "Se acabó tu tiempo: un bot juega este turno.");
    }
    const nueva = aplicar(p, accion);
    if (nueva === p) return; // jugada no válida: el motor la ignora
    this.actualizarPartida(nueva);
    await this.cambio();
  }

  private actualizarPartida(nueva: Partida) {
    const e = this.estado!;
    if (nueva.fase === "evento" && e.partida?.fase !== "evento") e.eventoDesde = Date.now();
    if (nueva.fase !== "evento") e.eventoDesde = null;
    e.partida = nueva;
    e.ultimoCambio = Date.now();
    // Al pasar el turno a otra raza, su jugador recupera el control.
    if (e.botPor && motor.jugadorActual(nueva).raza !== e.botPor) e.botPor = null;
  }

  /** Próxima jugada automática: cuándo y cuál (o null si se espera a un jugador). */
  private automatica(): { cuando: number; accion: AccionJuego; tomar?: RazaId } | null {
    const e = this.estado!;
    const p = e.partida;
    if (!p || p.fase === "fin") return null;
    // Sin nadie conectado, la partida está en pausa: nadie vería las jugadas (y cada una cuesta una petición).
    if (this.conectados().size === 0) return null;
    const quien = this.controlador(p);
    const ausente = quien !== null && !this.conectados().has(quien);
    const desdeAusencia = quien ? (e.desconectadoDesde[quien] ?? e.ultimoCambio) : e.ultimoCambio;
    const raza = motor.jugadorActual(p).raza;
    /** A este jugador se le acabó el tiempo: un bot juega su turno al ritmo de las máquinas. */
    const tomado = quien !== null && e.botPor === raza;
    const jugando = quien !== null && !ausente && !tomado;

    if (p.fase === "evento") {
      const espera = jugando ? EVENTO_HUMANO : EVENTO_MAQUINA;
      return { cuando: (e.eventoDesde ?? e.ultimoCambio) + espera, accion: { tipo: "cerrarEvento" } };
    }
    const accion = elegirAccion(p);
    if (!accion) return null;
    if (jugando) {
      // Conectado pero sin jugar: al acabarse su tiempo, un bot toma el resto de su turno.
      const limite = tiempoDeJugada(p);
      return limite === null ? null : { cuando: e.ultimoCambio + limite, accion, tomar: raza };
    }
    const comoMaquina = !quien || tomado;
    // Desconectado: espera un poco por si vuelve; pasado ese tiempo, el bot juega a su ritmo.
    const base = comoMaquina ? e.ultimoCambio + RITMO_MAQUINA : Math.max(e.ultimoCambio + RITMO_MAQUINA, desdeAusencia + ESPERA_DESCONECTADO);
    const extra = !comoMaquina ? 0 : p.fase === "tirar" ? 0 : 250;
    return { cuando: base + extra, accion };
  }

  async alarm() {
    const e = this.estado;
    if (!e) return;
    const ahora = Date.now();
    if (this.conectados().size === 0 && ahora - e.actividad > CADUCIDAD) {
      await this.ctx.storage.deleteAll();
      this.estado = null;
      return;
    }
    const fin = this.finCuenta();
    if (fin !== null && fin <= ahora + 20) {
      // La cuenta terminó: se abre el Portal (con quien esté sentado, listo o no).
      this.revisarCuenta();
      if (e.cuentaDesde !== null && this.iniciarPartida()) {
        await this.cambio();
        return;
      }
    }
    if (e.vaciaDesde != null && e.vaciaDesde + PAUSA_ABANDONO <= ahora + 20) {
      // Nadie volvió a la partida en pausa: todos la abandonaron.
      e.vaciaDesde = null;
      if (e.partida && e.partida.fase !== "fin") {
        for (const j of e.partida.jugadores) {
          const a = e.asientos[j.raza];
          if (a.tipo === "humano") await this.abandono(a.jugadorId, j.raza);
        }
      }
      await this.cambio();
      return;
    }
    const anfitrion = e.anfitrion;
    this.revisarAnfitrion();
    if (e.anfitrion !== anfitrion) {
      await this.cambio();
      return;
    }
    const auto = this.automatica();
    if (auto && auto.cuando <= ahora + 20) {
      const nueva = aplicar(e.partida!, auto.accion);
      if (nueva !== e.partida) {
        if (auto.tomar) e.botPor = auto.tomar;
        this.actualizarPartida(nueva);
        await this.cambio();
        return;
      }
    }
    // Esta alarma no cambió nada: si lo pendiente ya venció, no volver a despertar enseguida.
    await this.programar(true);
  }

  /**
   * Programa la próxima alarma. `trasAlarmaVacia`: la alarma actual no pudo hacer nada, así que lo
   * que ya venció se reintenta en un rato y no a los pocos milisegundos (cada alarma cuenta como una
   * petición en Cloudflare, y un bucle así agotaba el límite diario).
   */
  private async programar(trasAlarmaVacia = false) {
    const e = this.estado;
    if (!e) return;
    const auto = this.automatica();
    const caduca = e.actividad + CADUCIDAD;
    const conectados = this.conectados();
    // Si el anfitrión está desconectado, revisar cuando se cumpla su espera (para pasar la sala a otro).
    // Sin nadie más conectado no hay a quién pasarla: se revisa cuando alguien se conecte.
    const desdeAnfitrion = e.anfitrion && !conectados.has(e.anfitrion) ? e.desconectadoDesde[e.anfitrion] : undefined;
    const hayRelevo = e.jugadores.some((j) => j.id !== e.anfitrion && conectados.has(j.id));
    const pasoAnfitrion = desdeAnfitrion !== undefined && hayRelevo ? desdeAnfitrion + ESPERA_ANFITRION + 50 : caduca;
    const finPausa = e.vaciaDesde != null ? e.vaciaDesde + PAUSA_ABANDONO : caduca;
    const proxima = Math.min(auto?.cuando ?? caduca, this.finCuenta() ?? caduca, caduca, pasoAnfitrion, finPausa);
    const ahora = Date.now();
    const cuando = trasAlarmaVacia && proxima <= ahora + 20 ? ahora + REINTENTO_ALARMA : Math.max(ahora + 10, proxima);
    await this.ctx.storage.setAlarm(cuando);
  }

  /* ---------------- Envío ---------------- */

  private conectados(): Set<string> {
    const ids = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      if (this.cerrados.has(ws)) continue;
      const id = (ws.deserializeAttachment() as { jugadorId?: string } | null)?.jugadorId;
      if (id) ids.add(id);
    }
    return ids;
  }

  private vista(): VistaSala {
    const e = this.estado!;
    const conectados = this.conectados();
    const auto = this.automatica();
    return {
      codigo: e.codigo,
      anfitrion: e.anfitrion,
      jugadores: e.jugadores.map((j) => ({ ...j, conectado: conectados.has(j.id), perfil: e.perfilesSala?.[j.id] })),
      asientos: e.asientos,
      partida: e.partida,
      listos: e.listos,
      propuestas: e.propuestas,
      cuenta: e.cuentaDesde,
      cuentaRestante: e.cuentaDesde == null ? null : Math.max(0, (this.finCuenta() ?? 0) - MARGEN_CUENTA - Date.now()),
      botPor: e.botPor ?? null,
      jugadaRestante: auto?.tomar ? Math.max(0, auto.cuando - Date.now()) : null,
      perfiles: e.partida ? (e.perfilesPartida ?? undefined) : undefined,
      conHabilidades: e.conHabilidades ?? true,
    };
  }

  /** Guarda, avisa a todos y programa lo siguiente. */
  private async cambio() {
    if (this.estado) {
      this.revisarAnfitrion();
      this.revisarCuenta();
    }
    await this.cargarPerfiles();
    await this.registrarSiTermino();
    await this.guardar();
    const msg: MensajeServidor = { t: "sala", sala: this.vista() };
    const texto = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (this.cerrados.has(ws)) continue;
      try {
        ws.send(texto);
      } catch {
        /* conexión cerrándose */
      }
    }
    await this.programar();
  }

  /** Al empezar una partida, busca el nombre y la foto de las cuentas que la juegan. */
  private async cargarPerfiles() {
    const e = this.estado;
    if (!e?.partida || e.perfilesPartida || !this.env.DB) return;
    const porRaza = Object.entries(e.cuentasPartida ?? {}) as [RazaId, string][];
    e.perfilesPartida = {};
    if (!porRaza.length) return;
    try {
      const perfiles = await perfilesDe(this.env.DB, porRaza.map(([, id]) => id));
      for (const [raza, id] of porRaza) {
        const p = perfiles.find((x) => x.id === id);
        if (p) e.perfilesPartida[raza] = p;
      }
    } catch (err) {
      console.error("No se pudieron cargar los perfiles de la partida", err);
    }
  }

  /**
   * Al terminar la partida (una sola vez): anota a quien la abandonó, la guarda para
   * el podio y premia con esquirlas y logros a las cuentas que la jugaron hasta el final.
   */
  /** Guarda la partida para las estadísticas de equilibrio (todas, con o sin cuentas). */
  private async guardarEstadisticas(db: D1Database, p: motor.Partida, abandonaron: Set<RazaId>, ahora: number, inicio: number | undefined, conHabilidades: boolean) {
    try {
      const id = crypto.randomUUID();
      const personas = p.jugadores.filter((j) => j.tipo === "humano").length;
      const duracion = inicio ? Math.round((ahora - inicio) / 1000) : null;
      await db.batch([
        db
          .prepare("INSERT INTO estadisticas_partidas (id, terminada, duracion, jugadores, personas, con_habilidades, version, ganador) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(id, ahora, duracion, p.jugadores.length, personas, conHabilidades ? 1 : 0, VERSION_EQUILIBRIO, p.ganador),
        ...p.jugadores.map((j) =>
          db
            .prepare("INSERT INTO estadisticas_asientos (partida_id, raza, tipo, habilidad, gano, abandono, en_meta) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .bind(id, j.raza, j.tipo === "humano" ? "persona" : "bot", j.habilidad ?? null, j.raza === p.ganador ? 1 : 0, abandonaron.has(j.raza) ? 1 : 0, motor.fichasDe(p, j.raza).filter(motor.enMeta).length),
        ),
      ]);
    } catch (err) {
      console.error("No se pudieron guardar las estadísticas de la partida", err);
    }
  }

  private async registrarSiTermino() {
    const e = this.estado;
    const p = e?.partida;
    if (!e || !p || p.fase !== "fin" || !p.ganador || e.registrada) return;
    e.registrada = true;
    const humanos = e.humanosPartida ?? 0;
    // Quien sigue desconectado desde hace rato también la abandonó.
    const conectados = this.conectados();
    const ahora = Date.now();
    const jugadorDe = (r: RazaId) => {
      const a = e.asientos[r];
      return a.tipo === "humano" ? a.jugadorId : null;
    };
    for (const j of p.jugadores) {
      const id = jugadorDe(j.raza);
      if (id && !conectados.has(id) && ahora - (e.desconectadoDesde[id] ?? ahora) > AUSENCIA_ABANDONO) await this.abandono(id, j.raza);
    }
    if (!this.env.DB) return;
    const db = this.env.DB;
    const abandonaron = new Set(e.abandonaron ?? []);
    await this.guardarEstadisticas(db, p, abandonaron, ahora, e.inicioPartida, e.conHabilidades ?? true);
    const porRaza = Object.entries(e.cuentasPartida ?? {}) as [RazaId, string][];
    const participantes = porRaza.map(([raza, usuarioId]) => ({ raza, usuarioId, abandono: abandonaron.has(raza) }));
    if (!participantes.length) return;
    try {
      await registrarPartida(db, e.codigo, p.ganador, participantes, humanos);
    } catch (err) {
      console.error("No se pudo guardar la partida para el podio", err);
      return;
    }
    // Las recompensas solo cuentan con al menos otra persona en la partida.
    if (humanos < 2) return;
    const extras = porRaza.length === 4 && humanos === 4 ? ["mesa"] : [];
    for (const [raza, usuarioId] of porRaza) {
      const jugador = jugadorDe(raza);
      if (abandonaron.has(raza) || !jugador) continue;
      try {
        const recompensa = await recompensarPartida(db, usuarioId, p, raza, extras);
        for (const ws of this.ctx.getWebSockets()) {
          if (this.cerrados.has(ws)) continue;
          if ((ws.deserializeAttachment() as { jugadorId?: string } | null)?.jugadorId === jugador) this.enviar(ws, { t: "recompensa", recompensa });
        }
      } catch (err) {
        console.error("No se pudieron dar las recompensas", err);
      }
    }
  }

  private async guardar() {
    if (this.estado) await this.ctx.storage.put("estado", this.estado);
  }

  /** Reenvía un emote a todos (no se guarda en el estado). Solo los que tiene, y no en ráfaga. */
  private emote(yo: string, id: unknown) {
    const e = this.estado!;
    if (typeof id !== "string" || !e.jugadores.some((j) => j.id === yo)) return;
    if (!puedeUsarEmote(id, e.emotesSala?.[yo] ?? [])) return;
    const ahora = Date.now();
    if (ahora - (this.ultimoEmote.get(yo) ?? 0) < ESPERA_EMOTE * 1000 - 200) return;
    this.ultimoEmote.set(yo, ahora);
    const texto = JSON.stringify({ t: "emote", jugadorId: yo, id } satisfies MensajeServidor);
    for (const ws of this.ctx.getWebSockets()) {
      if (this.cerrados.has(ws)) continue;
      try {
        ws.send(texto);
      } catch {
        /* conexión cerrándose */
      }
    }
  }

  private enviar(ws: WebSocket, msg: MensajeServidor) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      /* conexión cerrándose */
    }
  }

  private error(ws: WebSocket, codigo: CodigoError, mensaje: string) {
    this.enviar(ws, { t: "error", codigo, mensaje });
  }

  private cerrarCon(ws: WebSocket, codigo: CodigoError, mensaje: string) {
    this.error(ws, codigo, mensaje);
    ws.close(4000, codigo);
  }
}

/** Con qué se identifica a un jugador para los abandonos: su dispositivo y, si tiene, su cuenta. */
function quienes(jugadorId: string, cuenta: string | null | undefined): string[] {
  return [`j:${jugadorId}`, ...(cuenta ? [`c:${cuenta}`] : [])];
}

function aplicar(p: Partida, a: AccionJuego): Partida {
  switch (a.tipo) {
    case "tirar":
      return motor.tirar(p);
    case "sacar":
      return motor.sacarFicha(p);
    case "mover":
      return motor.mover(p, a.fichaId, a.opcion);
    case "habilidad":
      return motor.usarHabilidad(p, a.fichaId, a.otraId);
    case "cerrarEvento":
      return motor.cerrarEvento(p);
  }
}
