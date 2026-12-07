/*
 * Simulador de partidas entre 4 bots para medir la piedad (ayuda oculta contra la mala suerte).
 * Uso, desde la raíz del proyecto:
 *   node scripts/simular-piedad.mjs <partidas> [variante JSON...]
 * Cada variante cambia valores de PIEDAD (engine.ts), por ejemplo:
 *   node scripts/simular-piedad.mjs 500 "{\"activo\":false}" "{\"soloMedir\":true}" "{}"
 */
import { createRequire } from "module";
import { pathToFileURL } from "url";
const raiz = process.cwd();
const [nStr, ...variantesArg] = process.argv.slice(2);
const variantes = variantesArg.length ? variantesArg : ["{}"];
const { createServer } = await import(pathToFileURL(createRequire(raiz + "/package.json").resolve("vite")).href);
const N = Number(nStr);
const server = await createServer({ root: raiz, logLevel: "error", server: { middlewareMode: true, hmr: false }, appType: "custom" });
const m = await server.ssrLoadModule("/src/game/digital/engine.ts");
const { elegirAccion } = await server.ssrLoadModule("/src/game/digital/bot.ts");
const RAZAS = ["humanos", "elfos", "enanos", "nomuertos"];
const base = { ...m.PIEDAD };

let avP = { s: 0, n: 0, c: 0 }, avN = { s: 0, n: 0, c: 0 };
function jugar() {
  let p = m.crearPartida(RAZAS.map((r) => ({ raza: r, tipo: "ia" })));
  let pasos = 0, tiradas = 0;
  let inicioTurno = null;
  while (p.fase !== "fin" && pasos < 20000) {
    pasos++;
    const j = p.jugadores[p.turno];
    if (!inicioTurno || inicioTurno.turno !== p.turno) {
      if (inicioTurno) {
        const prev = p.jugadores[inicioTurno.turno];
        const d = m.progreso(p, prev.raza) - inicioTurno.prog;
        const c = p.estadisticas[prev.raza].comidas - inicioTurno.comidas;
        if (inicioTurno.piedad) { avP.s += d; avP.n++; avP.c += c; } else { avN.s += d; avN.n++; avN.c += c; }
      }
      inicioTurno = { turno: p.turno, prog: m.progreso(p, j.raza), comidas: p.estadisticas[j.raza].comidas, piedad: (j.suerte?.piedad ?? 0) > 0 };
    }
    if (p.fase === "evento") { p = m.cerrarEvento(p); continue; }
    const a = elegirAccion(p);
    if (!a) break;
    if (a.tipo === "tirar") { p = m.tirar(p); tiradas++; }
    else if (a.tipo === "sacar") p = m.sacarFicha(p);
    else p = m.mover(p, a.fichaId, a.opcion);
  }
  return { p, tiradas };
}

for (const v of variantes) {
  Object.assign(m.PIEDAD, base, JSON.parse(v));
  avP = { s: 0, n: 0, c: 0 }; avN = { s: 0, n: 0, c: 0 };
  const gana = Object.fromEntries(RAZAS.map((r) => [r, 0]));
  let tir = 0, sinFin = 0, activ = 0, turnosP = 0, conPiedadAlguna = 0, ganaConPiedad = 0, partidasPiedadRaza = 0, ganoUltimoMitad = 0;
  const activPorRaza = Object.fromEntries(RAZAS.map((r) => [r, 0]));
  for (let i = 0; i < N; i++) {
    const { p, tiradas } = jugar();
    tir += tiradas;
    if (!p.ganador) { sinFin++; continue; }
    gana[p.ganador]++;
    let alguna = false;
    for (const r of RAZAS) {
      const e = p.estadisticas[r];
      const n = e.piedades ?? 0;
      activ += n; activPorRaza[r] += n; turnosP += e.turnosPiedad ?? 0;
      if (n > 0) { alguna = true; partidasPiedadRaza++; if (p.ganador === r) ganaConPiedad++; }
    }
    if (alguna) conPiedadAlguna++;
  }
  const J = N * 4;
  console.log(`\n=== ${v}`);
  console.log(`tiradas/partida ${(tir / N).toFixed(1)}  sin terminar ${sinFin}`);
  console.log(`victorias: ${RAZAS.map((r) => `${r} ${(100 * gana[r] / N).toFixed(1)}%`).join("  ")}`);
  console.log(`activaciones por jugador y partida ${(activ / J).toFixed(2)}  (por raza: ${RAZAS.map((r) => (activPorRaza[r] / N).toFixed(2)).join(" / ")})`);
  console.log(`jugadores que la reciben al menos una vez ${(100 * partidasPiedadRaza / J).toFixed(1)}%   partidas con alguna ${(100 * conPiedadAlguna / N).toFixed(1)}%`);
  console.log(`turnos con piedad por jugador y partida ${(turnosP / J).toFixed(2)}`);
  console.log(`victorias de quien recibió piedad ${(100 * ganaConPiedad / Math.max(1, partidasPiedadRaza)).toFixed(1)}% (25% = neutro)`);
  console.log(`avance por turno: con piedad ${(avP.s / Math.max(1, avP.n)).toFixed(1)} (n=${avP.n})  normal ${(avN.s / avN.n).toFixed(1)}`);
  console.log(`fichas comidas cada 100 turnos: con piedad ${(100 * avP.c / Math.max(1, avP.n)).toFixed(1)}  normal ${(100 * avN.c / avN.n).toFixed(1)}`);
}
await server.close();
