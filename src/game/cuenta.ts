/* ============================================================
   Cuenta de Google (opcional), grupos de amigos y podio.
   La sesión la entrega el servidor tras comprobar el inicio de
   sesión con Google; se guarda en este dispositivo.
   ============================================================ */
import { create } from "zustand";
import { SERVIDOR } from "./online/servidor";
import type { GrupoResumen, PodioGrupo, Usuario } from "./online/protocolo";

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

interface CuentaState {
  token: string | null;
  usuario: Usuario | null;
  grupos: GrupoResumen[];
  /** Cargando la cuenta al abrir la app. */
  cargando: boolean;
  error: string | null;
  /** Invitación a un grupo pendiente de aceptar (llegó por enlace). */
  grupoPendiente: string | null;
  cargar: () => Promise<void>;
  entrarConGoogle: (credencial: string) => Promise<void>;
  cerrarSesion: () => void;
  cambiarNombre: (nombre: string) => Promise<void>;
  crearGrupo: (nombre: string) => Promise<GrupoResumen | null>;
  unirseAGrupo: (codigo: string) => Promise<GrupoResumen | null>;
  salirDeGrupo: (id: string) => Promise<void>;
  podio: (id: string) => Promise<PodioGrupo | null>;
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
      set({ token: null, usuario: null, grupos: [] });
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

  const recargarGrupos = async () => {
    const { usuario, grupos } = await api<{ usuario: Usuario; grupos: GrupoResumen[] }>("/api/cuenta");
    set({ usuario, grupos });
  };

  return {
    token: leer(),
    usuario: null,
    grupos: [],
    cargando: false,
    error: null,
    grupoPendiente: null,

    cargar: async () => {
      if (!get().token) return;
      set({ cargando: true });
      await intentar(recargarGrupos);
      set({ cargando: false });
    },

    entrarConGoogle: async (credencial) => {
      set({ cargando: true });
      await intentar(async () => {
        const { token } = await api<{ token: string; usuario: Usuario }>("/api/cuenta/google", { credential: credencial });
        escribir(token);
        set({ token });
        await recargarGrupos();
      });
      set({ cargando: false });
    },

    cerrarSesion: () => {
      escribir(null);
      set({ token: null, usuario: null, grupos: [], error: null });
      window.google?.accounts.id.disableAutoSelect();
    },

    cambiarNombre: async (nombre) => {
      await intentar(async () => {
        const { usuario } = await api<{ usuario: Usuario }>("/api/cuenta/nombre", { nombre });
        set({ usuario });
      });
    },

    crearGrupo: (nombre) =>
      intentar(async () => {
        const { grupo } = await api<{ grupo: GrupoResumen }>("/api/grupos", { nombre });
        await recargarGrupos();
        return grupo;
      }),

    unirseAGrupo: (codigo) =>
      intentar(async () => {
        const { grupo } = await api<{ grupo: GrupoResumen }>("/api/grupos/unirse", { codigo });
        await recargarGrupos();
        set({ grupoPendiente: null });
        return grupo;
      }),

    salirDeGrupo: async (id) => {
      await intentar(async () => {
        await api(`/api/grupos/${id}/salir`, {});
        await recargarGrupos();
      });
    },

    podio: (id) => intentar(() => api<PodioGrupo>(`/api/grupos/${id}/podio`)),

    limpiarError: () => set({ error: null }),
  };
});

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

/** Carga (una vez) el script de Google y lo deja listo para mostrar su botón. */
export function cargarGoogle(): Promise<GoogleId> {
  if (!GOOGLE_CLIENT_ID) return Promise.reject(new Error("Inicio de sesión no configurado."));
  cargaScript ??= new Promise<GoogleId>((resolve, reject) => {
    const listo = () => {
      const id = window.google!.accounts.id;
      id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        ux_mode: "popup",
        callback: (r) => void useCuenta.getState().entrarConGoogle(r.credential),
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
