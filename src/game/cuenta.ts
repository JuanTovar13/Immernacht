/* ============================================================
   Cuenta (opcional): con Google o con usuario y contraseña.
   Perfil, grupos con podio y lista de amigos.
   La sesión la entrega el servidor; se guarda en este dispositivo.
   ============================================================ */
import { create } from "zustand";
import { SERVIDOR } from "./online/servidor";
import type { GrupoResumen, ListaAmigos, PerfilPublico, PodioGrupo, RelacionAmistad, Usuario } from "./online/protocolo";
import type { RazaId } from "./types";
import type { EstadoLogros, Recompensa } from "./logros";

/** ID de cliente OAuth de Google. Sin él, el botón de iniciar sesión no aparece. */
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? "";

const CLAVE_SESION = "immernacht-sesion";

function leer(): string | null {
  try {
    return localStorage.getItem(CLAVE_SESION);
  } catch {
    return null;
  }
}
function escribir(valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(CLAVE_SESION);
    else localStorage.setItem(CLAVE_SESION, valor);
  } catch {
    /* sin almacenamiento: la sesión dura lo que dure la página */
  }
}

/** Token de sesión para mandar al servidor (o null si no hay cuenta). */
export const tokenSesion = () => useCuenta.getState().token;

/** Las fotos subidas desde la app vienen como "/api/fotos/…": viven en el servidor en línea. */
export const urlFoto = (foto: string | null | undefined): string | null => (foto ? (foto.startsWith("/") ? `${SERVIDOR}${foto}` : foto) : null);

/** Código de grupo que llegó en un enlace de invitación (?grupo=ABCDEF). */
export function leerGrupoDelEnlace(): boolean {
  try {
    const url = new URL(window.location.href);
    const c = url.searchParams.get("grupo")?.trim().toUpperCase();
    if (c && /^[A-Z]{4,10}$/.test(c)) {
      useCuenta.setState({ grupoPendiente: c });
      url.searchParams.delete("grupo");
      window.history.replaceState(null, "", url.toString());
      return true;
    }
  } catch {
    /* sin URL válida */
  }
  return false;
}

class ErrorSesion extends Error {}

const SIN_AMIGOS: ListaAmigos = { amigos: [], recibidas: [], enviadas: [] };

interface CuentaState {
  token: string | null;
  usuario: Usuario | null;
  grupos: GrupoResumen[];
  amigos: ListaAmigos;
  /** Cargando la cuenta al abrir la app. */
  cargando: boolean;
  error: string | null;
  /** Invitación a un grupo pendiente de aceptar (llegó por enlace). */
  grupoPendiente: string | null;
  /** Logros, esquirlas y vitrina (se cargan al abrir la lista de logros o el perfil). */
  logros: EstadoLogros | null;
  /** Lo que ganó en la última partida en línea (lo manda el servidor al terminarla). */
  recompensa: Recompensa | null;
  cargarLogros: () => Promise<void>;
  guardarVitrina: (ids: string[]) => Promise<void>;
  marcarLogrosVistos: () => Promise<void>;
  recibirRecompensa: (r: Recompensa | null) => void;
  cargar: () => Promise<void>;
  entrarConGoogle: (credencial: string) => Promise<void>;
  entrarConClave: (usuario: string, clave: string) => Promise<boolean>;
  registrarse: (usuario: string, clave: string) => Promise<boolean>;
  cambiarClave: (actual: string, nueva: string) => Promise<boolean>;
  /** Borra la cuenta para siempre (con la contraseña o una credencial nueva de Google). */
  borrarCuenta: (prueba: { clave?: string; credential?: string }, confirmacion: string) => Promise<boolean>;
  cerrarSesion: () => void;
  guardarPerfil: (cambios: { nombre?: string; lema?: string | null; raza?: RazaId | null }) => Promise<boolean>;
  subirFoto: (imagen: string) => Promise<boolean>;
  quitarFoto: () => Promise<void>;
  crearGrupo: (nombre: string) => Promise<GrupoResumen | null>;
  unirseAGrupo: (codigo: string) => Promise<GrupoResumen | null>;
  salirDeGrupo: (id: string) => Promise<void>;
  podio: (id: string) => Promise<PodioGrupo | null>;
  cargarAmigos: () => Promise<void>;
  /** Envía una solicitud (o acepta la que esa persona ya te mandó). Devuelve la relación resultante. */
  solicitarAmistad: (id: string) => Promise<RelacionAmistad | undefined>;
  responderSolicitud: (id: string, aceptar: boolean) => Promise<void>;
  quitarAmigo: (id: string) => Promise<void>;
  perfil: (id: string) => Promise<PerfilPublico | null>;
  limpiarError: () => void;
}

export const useCuenta = create<CuentaState>((set, get) => {
  /** Llama a la API; con sesión caducada, la cierra. */
  async function api<T>(ruta: string, cuerpo?: unknown): Promise<T> {
    const token = get().token;
    let r: Response;
    try {
      r = await fetch(`${SERVIDOR}${ruta}`, {
        method: cuerpo === undefined ? "GET" : "POST",
        headers: {
          ...(cuerpo === undefined ? {} : { "Content-Type": "application/json" }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      });
    } catch {
      throw new Error("Sin conexión con el servidor.");
    }
    const datos = (await r.json().catch(() => ({}))) as T & { error?: string };
    if (r.status === 401 && token) {
      escribir(null);
      set({ token: null, usuario: null, grupos: [], amigos: SIN_AMIGOS, logros: null });
      throw new ErrorSesion(datos.error ?? "Inicia sesión de nuevo.");
    }
    if (!r.ok) throw new Error(datos.error ?? "Algo salió mal, intenta de nuevo.");
    return datos;
  }

  /** Ejecuta una llamada y deja el mensaje de error a la vista. */
  async function intentar<T>(f: () => Promise<T>): Promise<T | null> {
    set({ error: null });
    try {
      return await f();
    } catch (e) {
      set({ error: (e as Error).message });
      return null;
    }
  }

  const recargarCuenta = async () => {
    const [{ usuario, grupos }, amigos] = await Promise.all([
      api<{ usuario: Usuario; grupos: GrupoResumen[] }>("/api/cuenta"),
      api<ListaAmigos>("/api/amigos").catch(() => get().amigos),
    ]);
    set({ usuario, grupos, amigos });
  };

  /** Guarda la sesión recién creada y carga la cuenta. */
  const conSesion = async (r: { token: string }) => {
    escribir(r.token);
    set({ token: r.token });
    await recargarCuenta();
    return true;
  };

  const recargarAmigos = async () => set({ amigos: await api<ListaAmigos>("/api/amigos") });

  return {
    token: leer(),
    usuario: null,
    grupos: [],
    amigos: SIN_AMIGOS,
    cargando: false,
    error: null,
    grupoPendiente: null,
    logros: null,
    recompensa: null,

    cargarLogros: async () => {
      if (!get().token) return;
      await intentar(async () => {
        const logros = await api<EstadoLogros>("/api/logros");
        const u = get().usuario;
        set({ logros, usuario: u ? { ...u, esquirlas: logros.esquirlas } : u });
      });
    },

    guardarVitrina: async (ids) => {
      const antes = get().logros;
      if (antes) set({ logros: { ...antes, vitrina: ids } });
      await intentar(async () => {
        const { vitrina } = await api<{ vitrina: string[] }>("/api/logros/vitrina", { ids });
        const l = get().logros;
        if (l) set({ logros: { ...l, vitrina } });
      });
    },

    marcarLogrosVistos: async () => {
      const l = get().logros;
      if (!l || l.logros.every((x) => x.visto)) return;
      try {
        await api("/api/logros/vistos", {});
      } catch {
        /* se marcarán la próxima vez */
      }
    },

    recibirRecompensa: (recompensa) => {
      const u = get().usuario;
      set({ recompensa, ...(recompensa && u ? { usuario: { ...u, esquirlas: recompensa.total } } : {}), ...(recompensa ? { logros: null } : {}) });
    },

    cargar: async () => {
      if (!get().token) return;
      set({ cargando: true });
      await intentar(recargarCuenta);
      set({ cargando: false });
    },

    entrarConGoogle: async (credencial) => {
      set({ cargando: true });
      await intentar(async () => conSesion(await api<{ token: string }>("/api/cuenta/google", { credential: credencial })));
      set({ cargando: false });
    },

    entrarConClave: async (usuario, clave) => {
      set({ cargando: true });
      const ok = await intentar(async () => conSesion(await api<{ token: string }>("/api/cuenta/entrar", { usuario, clave })));
      set({ cargando: false });
      return !!ok;
    },

    registrarse: async (usuario, clave) => {
      set({ cargando: true });
      const ok = await intentar(async () => conSesion(await api<{ token: string }>("/api/cuenta/registro", { usuario, clave })));
      set({ cargando: false });
      return !!ok;
    },

    cambiarClave: async (actual, nueva) =>
      !!(await intentar(async () => {
        // Las demás sesiones se cierran; este dispositivo recibe una nueva.
        const { token } = await api<{ token: string }>("/api/cuenta/clave", { actual, nueva });
        escribir(token);
        set({ token });
        return true;
      })),

    borrarCuenta: async (prueba, confirmacion) =>
      !!(await intentar(async () => {
        await api("/api/cuenta/borrar", { ...prueba, confirmacion });
        get().cerrarSesion();
        return true;
      })),

    cerrarSesion: () => {
      escribir(null);
      set({ token: null, usuario: null, grupos: [], amigos: SIN_AMIGOS, error: null, logros: null, recompensa: null });
      window.google?.accounts.id.disableAutoSelect();
    },

    guardarPerfil: async (cambios) =>
      !!(await intentar(async () => {
        const { usuario } = await api<{ usuario: Usuario }>("/api/cuenta/perfil", cambios);
        set({ usuario });
        return true;
      })),

    subirFoto: async (imagen) =>
      !!(await intentar(async () => {
        const { usuario } = await api<{ usuario: Usuario }>("/api/cuenta/foto", { imagen });
        set({ usuario });
        return true;
      })),

    quitarFoto: async () => {
      await intentar(async () => {
        const { usuario } = await api<{ usuario: Usuario }>("/api/cuenta/foto/quitar", {});
        set({ usuario });
      });
    },

    crearGrupo: (nombre) =>
      intentar(async () => {
        const { grupo } = await api<{ grupo: GrupoResumen }>("/api/grupos", { nombre });
        await recargarCuenta();
        return grupo;
      }),

    unirseAGrupo: (codigo) =>
      intentar(async () => {
        const { grupo } = await api<{ grupo: GrupoResumen }>("/api/grupos/unirse", { codigo });
        await recargarCuenta();
        set({ grupoPendiente: null });
        return grupo;
      }),

    salirDeGrupo: async (id) => {
      await intentar(async () => {
        await api(`/api/grupos/${id}/salir`, {});
        await recargarCuenta();
      });
    },

    podio: (id) => intentar(() => api<PodioGrupo>(`/api/grupos/${id}/podio`)),

    cargarAmigos: async () => {
      if (!get().token) return;
      try {
        await recargarAmigos();
      } catch {
        /* se reintenta en la próxima consulta */
      }
    },

    solicitarAmistad: async (id) => {
      const r = await intentar(() => api<{ relacion: RelacionAmistad }>("/api/amigos/solicitar", { id }));
      void get().cargarAmigos();
      return r ? r.relacion : undefined;
    },

    responderSolicitud: async (id, aceptar) => {
      // Se quita de la lista al instante (sin esperar al servidor).
      const a = get().amigos;
      set({ amigos: { ...a, recibidas: a.recibidas.filter((x) => x.id !== id) } });
      await intentar(() => api("/api/amigos/responder", { id, aceptar }));
      void get().cargarAmigos();
    },

    quitarAmigo: async (id) => {
      await intentar(() => api("/api/amigos/quitar", { id }));
      void get().cargarAmigos();
    },

    perfil: (id) => intentar(() => api<PerfilPublico>(`/api/perfil/${encodeURIComponent(id)}`)),

    limpiarError: () => set({ error: null }),
  };
});

/* Con sesión, las solicitudes de amistad se consultan cada minuto y al volver a la app. */
const consultarAmigos = () => {
  if (document.visibilityState === "visible") void useCuenta.getState().cargarAmigos();
};
setInterval(consultarAmigos, 60_000);
document.addEventListener("visibilitychange", consultarAmigos);

/* ---------------- Foto de perfil ---------------- */

/** Lado de la foto guardada (cuadrada). */
const LADO_FOTO = 256;

/**
 * Abre el selector de archivos, recorta la imagen al centro en un cuadrado y la reduce
 * a 256×256 en JPEG. Devuelve un data URL listo para subir, o null si no eligió nada.
 */
export function elegirFoto(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async () => {
      const archivo = input.files?.[0];
      if (!archivo) return resolve(null);
      try {
        const url = URL.createObjectURL(archivo);
        const img = new Image();
        await new Promise<void>((ok, mal) => {
          img.onload = () => ok();
          img.onerror = () => mal(new Error("No se pudo abrir esa imagen."));
          img.src = url;
        });
        URL.revokeObjectURL(url);
        const lado = Math.min(img.naturalWidth, img.naturalHeight);
        const lienzo = document.createElement("canvas");
        lienzo.width = lienzo.height = LADO_FOTO;
        const ctx = lienzo.getContext("2d")!;
        ctx.fillStyle = "#0b0d18";
        ctx.fillRect(0, 0, LADO_FOTO, LADO_FOTO);
        ctx.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, LADO_FOTO, LADO_FOTO);
        resolve(lienzo.toDataURL("image/jpeg", 0.85));
      } catch (e) {
        reject(e);
      }
    };
    input.click();
  });
}

/** Elige, reduce y sube una foto nueva. */
export async function cambiarFoto(): Promise<void> {
  try {
    const imagen = await elegirFoto();
    if (imagen) await useCuenta.getState().subirFoto(imagen);
  } catch (e) {
    useCuenta.setState({ error: (e as Error).message });
  }
}

/* ---------------- Google Identity Services ---------------- */

interface GoogleId {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; auto_select?: boolean; ux_mode?: "popup" | "redirect" }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
  disableAutoSelect: () => void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let cargaScript: Promise<GoogleId> | null = null;

/** Si está puesto, la próxima credencial de Google va aquí en lugar de iniciar sesión (p. ej. para confirmar un borrado). */
let desvioCredencial: ((credencial: string) => void) | null = null;
export function desviarCredencialGoogle(f: ((credencial: string) => void) | null) {
  desvioCredencial = f;
}

/** Carga (una vez) el script de Google y lo deja listo para mostrar su botón. */
export function cargarGoogle(): Promise<GoogleId> {
  if (!GOOGLE_CLIENT_ID) return Promise.reject(new Error("Inicio de sesión no configurado."));
  cargaScript ??= new Promise<GoogleId>((resolve, reject) => {
    const listo = () => {
      const id = window.google!.accounts.id;
      id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        ux_mode: "popup",
        callback: (r) => (desvioCredencial ? desvioCredencial(r.credential) : void useCuenta.getState().entrarConGoogle(r.credential)),
      });
      resolve(id);
    };
    if (window.google?.accounts?.id) return listo();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = listo;
    s.onerror = () => {
      cargaScript = null;
      reject(new Error("No se pudo cargar el inicio de sesión de Google."));
    };
    document.head.appendChild(s);
  });
  return cargaScript;
}
