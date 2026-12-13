import { createContext } from "react";

/**
 * Si el valle de WebGL está dibujado detrás del menú deslizable. Entonces el inicio y los
 * paneles del Altar y de los Logros no pintan su propio fondo (cielo, montañas, braseros…):
 * lo dejan transparente para que se vea el valle.
 */
export const PanoramaActivo = createContext(false);
