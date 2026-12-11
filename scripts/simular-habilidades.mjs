/*
 * Simulador de partidas entre 4 bots para equilibrar las habilidades de las razas.
 * Uso, desde la raíz del proyecto:
 *   node scripts/simular-habilidades.mjs <partidas> [escenario...] [--ajuste JSON]
 * Escenarios:
 *   base          nadie usa habilidad
 *   cada          cada una de las 8 habilidades sola (esa raza la usa, las demás nada)
 *   pasivas       las 4 razas con su pasiva
 *   activas       las 4 razas con su activa
 *   mezcla        cada raza elige al azar su pasiva o su activa en cada partida
 *   <id>          una habilidad concreta, p. ej. tunel o "guadana-espectral"
 * --bot cambia valores de AJUSTE_BOT (src/game/digital/bot.ts), p. ej. --bot "{\"guadanaMinimo\":30}"
 * --ajuste cambia valores de AJUSTE_HABILIDADES (src/game/habilidades.ts), por ejemplo:
 *   node scripts/simular-habilidades.mjs 2000 cada --ajuste "{\"enfriamiento\":{\"tunel\":5}}"
 */
import { createRequire } from "module";
import { pathToFileURL } from "url";
const raiz = process.cwd();
const args = process.argv.slice(2);
const N = Number(args[0]);
const iAjuste = args.indexOf("--ajuste");
const ajuste = iAjuste >= 0 ? JSON.parse(args[iAjuste + 1]) : null;
const iBot = args.indexOf("--bot");
const ajusteBot = iBot >= 0 ? JSON.parse(args[iBot + 1]) : null;
const escenariosArg = args.slice(1).filter((a, i) => !["--ajuste", "--bot"].includes(a) && !["--ajuste", "--bot"].includes(args[i]));
const { createServer } = await import(pathToFileURL(createRequire(raiz + "/package.json").resolve("vite")).href);
const server = await createServer({ root: raiz, logLevel: "error", server: { middlewareMode: true, hmr: false }, appType: "custom" });
const m = await server.ssrLoadModule("/src/game/digital/engine.ts");
const { elegirAccion, AJUSTE_BOT } = await server.ssrLoadModule("/src/game/digital/bot.ts");
if (ajusteBot) Object.assign(AJUSTE_BOT, ajusteBot);
const H = await server.ssrLoadModule("/src/game/habilidades.ts");
if (ajuste) {
  for (const [k, v] of Object.entries(ajuste)) {
    if (typeof v === "object") Object.assign(H.AJUSTE_HABILIDADES[k], v);
    else H.AJUSTE_HABILIDADES[k] = v;
  }
}
const RAZAS = ["humanos", "elfos", "enanos", "nomuertos"];

function jugar(habilidades) {
  if (habilidades === "mezcla") {
    habilidades = Object.fromEntries(RAZAS.map((r) => { const de = Object.values(H.HABILIDADES).filter((h) => h.raza === r); return [r, de[Math.floor(Math.random() * 2)].id]; }));
    ultimaMezcla = habilidades;
  }
  let p = m.crearPartida(RAZAS.map((r) => ({ raza: r, tipo: "ia", habilidad: habilidades[r] ?? null })));
  let pasos = 0;
  while (p.fase !== "fin" && pasos < 20000) {
    pasos++;
    if (p.fase === "evento") {
      p = m.cerrarEvento(p);
      continue;
    }
    const a = elegirAccion(p);
    if (!a) break;
    const antes = p;
    if (a.tipo === "tirar") p = m.tirar(p);
    else if (a.tipo === "sacar") p = m.sacarFicha(p);
    else if (a.tipo === "habilidad") p = m.usarHabilidad(p, a.fichaId, a.otraId);
    else p = m.mover(p, a.fichaId, a.opcion);
    if (p === antes) throw new Error(`Acción sin efecto: ${JSON.stringify(a)} en fase ${p.fase}`);
  }
  return p;
}

let ultimaMezcla = null;
/** En la mezcla: victorias y partidas de cada habilidad. */
const porHabilidad = {};

function correr(nombre, habilidades) {
  const gana = Object.fromEntries(RAZAS.map((r) => [r, 0]));
  const usos = Object.fromEntries(RAZAS.map((r) => [r, 0]));
  let sinFin = 0;
  let tiradas = 0;
  for (let i = 0; i < N; i++) {
    const p = jugar(habilidades);
    if (habilidades === "mezcla") for (const r of RAZAS) { const id = ultimaMezcla[r]; porHabilidad[id] ??= { n: 0, g: 0 }; porHabilidad[id].n++; if (p.ganador === r) porHabilidad[id].g++; }
    for (const r of RAZAS) {
      usos[r] += p.estadisticas[r].habilidades ?? 0;
      tiradas += p.estadisticas[r].tiradas;
    }
    if (!p.ganador) sinFin++;
    else gana[p.ganador]++;
  }
  if (habilidades === "mezcla") {
    console.log(`
=== ${nombre}`);
    console.log(`victorias por raza: ${RAZAS.map((r) => `${r} ${(100 * gana[r] / N).toFixed(1)}%`).join("  ")}`);
    for (const [id, v] of Object.entries(porHabilidad)) console.log(`  ${id.padEnd(22)} gana ${(100 * v.g / v.n).toFixed(1)}% de ${v.n} partidas`);
    console.log(`tiradas por partida ${(tiradas / N).toFixed(1)}  sin terminar ${sinFin}`);
    return gana;
  }
  const con = RAZAS.filter((r) => habilidades[r]);
  console.log(`\n=== ${nombre}`);
  console.log(`victorias: ${RAZAS.map((r) => `${r}${habilidades[r] ? "*" : ""} ${(100 * gana[r] / N).toFixed(1)}%`).join("  ")}`);
  const activas = con.filter((r) => H.HABILIDADES[habilidades[r]].tipo === "activa");
  if (activas.length) console.log(`usos de la activa por partida: ${activas.map((r) => `${r} ${(usos[r] / N).toFixed(2)}`).join("  ")}`);
  console.log(`tiradas por partida ${(tiradas / N).toFixed(1)}  sin terminar ${sinFin}`);
  return gana;
}

const escenarios = escenariosArg.length ? escenariosArg : ["base", "cada"];
const ids = Object.keys(H.HABILIDADES);
for (const e of escenarios) {
  if (e === "base") correr("sin habilidades", {});
  else if (e === "mezcla") correr("mezcla al azar", "mezcla");
  else if (e === "cada") for (const id of ids) correr(`solo ${id} (${H.HABILIDADES[id].raza})`, { [H.HABILIDADES[id].raza]: id });
  else if (e === "pasivas" || e === "activas") {
    const tipo = e === "pasivas" ? "pasiva" : "activa";
    correr(`todas las ${e}`, Object.fromEntries(RAZAS.map((r) => [r, ids.find((id) => H.HABILIDADES[id].raza === r && H.HABILIDADES[id].tipo === tipo)])));
  } else if (H.HABILIDADES[e]) correr(`solo ${e}`, { [H.HABILIDADES[e].raza]: e });
  else console.log(`Escenario desconocido: ${e}`);
}
await server.close();
