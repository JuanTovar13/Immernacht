import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RazaId } from "../../game/types";
import { COLOR_TABLERO } from "../../game/digital/board";
import { useAjustes } from "../../game/ajustes";
import { useDados3D } from "../../game/dados3d";
import type { TiradaDados3D } from "./Dados3D";
import type { EstiloDado } from "../../game/objetos";

// three.js y cannon-es van en un archivo aparte: solo se descargan si se juega con dados 3D.
const cargar = () => import("./Dados3D");
const Dados3D = lazy(cargar);

/** Si algo impide terminar la animación (p. ej. la pestaña quedó oculta), los dados dibujados no esperan más. */
const ESPERA_MAXIMA = 6000;

/**
 * Capa sobre el tablero: con cada tirada nueva, los dos dados ruedan en 3D hasta el resultado que salió
 * y se quedan unos segundos quietos sobre el tablero.
 * Las tiradas que ya estaban al entrar (o al reconectar) no se animan.
 */
export function CapaDados3D({
  tirada,
  tocable,
  rapida,
  estilo = null,
}: {
  tirada: { raza: RazaId; orig: [number, number]; n: number } | null;
  /** Quien lanzó puede tocar para saltar la animación. */
  tocable: boolean;
  /** Tiradas de bots o de otros jugadores: un poco más rápidas. */
  rapida: boolean;
  /** Dados del Altar de quien lanzó (en línea). */
  estilo?: EstiloDado | null;
}) {
  const activos = useAjustes((s) => s.dados3D && !s.bajoRendimiento);
  const [fallo, setFallo] = useState(false);
  const usar = activos && !fallo;
  const [enCurso, setEnCurso] = useState<TiradaDados3D | null>(null);
  /** Última tirada vista: solo se anima cuando cambia (una partida nueva vuelve a empezar desde 1). */
  const vista = useRef(tirada?.n ?? 0);
  const { empezar, terminar } = useDados3D.getState();

  useEffect(() => {
    if (usar) void cargar();
  }, [usar]);

  // Antes de pintar: los dados dibujados no llegan a mostrar el resultado ni un instante.
  const n = tirada?.n ?? 0;
  useLayoutEffect(() => {
    if (n === vista.current) return;
    vista.current = n;
    // Partida nueva (o tirada sin animar): se retiran los dados que quedaron de antes.
    if (!tirada || !usar) {
      setEnCurso(null);
      return;
    }
    empezar(n);
    setEnCurso({ n, valores: tirada.orig, color: COLOR_TABLERO[tirada.raza], estilo, rapida });
    // Solo cambia con una tirada nueva.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  useEffect(() => {
    if (!enCurso) return;
    const t = setTimeout(() => terminar(enCurso.n), ESPERA_MAXIMA);
    return () => clearTimeout(t);
  }, [enCurso, terminar]);

  // Se apagaron los dados 3D (o se sale de la partida) en plena tirada: se muestra el resultado.
  useEffect(() => {
    if (!usar) useDados3D.setState({ rodando: null });
  }, [usar]);
  useEffect(() => () => useDados3D.setState({ rodando: null }), []);

  const onTermina = useCallback((m: number) => terminar(m), [terminar]);
  const onFallo = useCallback(() => {
    setFallo(true);
    useDados3D.setState({ rodando: null });
  }, []);

  if (!usar) return null;
  return (
    <Suspense fallback={null}>
      <Dados3D tirada={enCurso} onTermina={onTermina} onFallo={onFallo} tocable={tocable} />
    </Suspense>
  );
}
