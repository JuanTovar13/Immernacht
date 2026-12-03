/** Copiar y compartir enlaces (invitaciones a salas y grupos). */

/** Copia al portapapeles; si la API moderna falla, usa el método clásico. */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = texto;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

/**
 * En el celular abre el menú de compartir; en PC copia el enlace (en Windows,
 * navigator.share abre el panel del sistema y no copia nada).
 * Devuelve "copiado" si lo copió, "compartido" si se compartió y null si no se pudo o se canceló.
 */
export async function compartirEnlace(enlace: string, titulo: string, texto: string): Promise<"copiado" | "compartido" | null> {
  const esTactil = window.matchMedia("(pointer: coarse)").matches;
  if (esTactil && navigator.share) {
    try {
      await navigator.share({ title: titulo, text: texto, url: enlace });
      return "compartido";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return null;
    }
  }
  return (await copiarTexto(enlace)) ? "copiado" : null;
}
