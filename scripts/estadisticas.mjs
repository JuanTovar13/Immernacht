/**
 * Estadísticas de equilibrio de las partidas en línea (tablas estadisticas_*).
 *
 *   node scripts/estadisticas.mjs [opciones]
 *
 *   --local            usa la base local de desarrollo en vez de la real
 *   --version X        solo partidas con esa versión del equilibrio
 *                      (por defecto la vigente; "todas" para no filtrar)
 *   --desde AAAA-MM-DD solo partidas terminadas desde ese día
 *   --personas         solo asientos jugados por personas (no bots)
 *   --sin-abandonos    descarta las partidas en las que alguien abandonó
 *   --con-habilidades / --sin-habilidades
 *
 * "Esperado" es lo que ganaría cada uno si todo fuera azar: 1/2, 1/3 o 1/4 según
 * cuántas razas jugaron cada partida. "Diferencia" es victorias reales menos esperadas.
 */
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";
import os from "os";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opcion = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const tiene = (n) => args.includes(n);

function versionVigente() {
  const s = fs.readFileSync(path.join(raiz, "src/game/habilidades.ts"), "utf8");
  return s.match(/VERSION_EQUILIBRIO\s*=\s*"([^"]+)"/)?.[1];
}

const version = opcion("--version") ?? versionVigente();
const filtros = [];
if (version && version !== "todas") filtros.push(`p.version = '${version.replace(/'/g, "''")}'`);
const desde = opcion("--desde");
if (desde) {
  const t = Date.parse(`${desde}T00:00:00-05:00`);
  if (Number.isNaN(t)) throw new Error("--desde debe ser AAAA-MM-DD");
  filtros.push(`p.terminada >= ${t}`);
}
if (tiene("--con-habilidades")) filtros.push("p.con_habilidades = 1");
if (tiene("--sin-habilidades")) filtros.push("p.con_habilidades = 0");
if (tiene("--sin-abandonos")) filtros.push("NOT EXISTS (SELECT 1 FROM estadisticas_asientos x WHERE x.partida_id = p.id AND x.abandono = 1)");
const filtroAsiento = tiene("--personas") ? "AND a.tipo = 'persona'" : "";
const donde = filtros.length ? `WHERE ${filtros.join(" AND ")}` : "";

const base = `FROM estadisticas_asientos a JOIN estadisticas_partidas p ON p.id = a.partida_id ${donde} ${filtros.length ? "" : "WHERE 1=1"} ${filtroAsiento}`;
const agrupado = (col) =>
  `SELECT ${col} AS clave, COUNT(*) AS jugadas, SUM(a.gano) AS victorias, SUM(1.0 / p.jugadores) AS esperadas, AVG(a.en_meta) AS meta, SUM(a.abandono) AS abandonos ${base} GROUP BY ${col} ORDER BY ${col}`;

const consultas = [
  `SELECT COUNT(*) AS partidas, SUM(p.personas) AS personas, AVG(p.duracion) AS duracion, MIN(p.terminada) AS primera, MAX(p.terminada) AS ultima FROM estadisticas_partidas p ${donde}`,
  agrupado("a.raza"),
  agrupado("COALESCE(a.habilidad, '(sin habilidad)')"),
  agrupado("a.tipo"),
];

function consultar(sql) {
  // La consulta va en un archivo: así no hay que escapar las comillas del SQL en la línea de comandos.
  const archivo = path.join(os.tmpdir(), `immernacht-estadisticas-${process.pid}.sql`);
  fs.writeFileSync(archivo, sql);
  const comando = `npx wrangler d1 execute immernacht ${tiene("--local") ? "--local" : "--remote"} --json --file "${archivo}"`;
  try {
    const salida = execSync(comando, { cwd: path.join(raiz, "server"), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return JSON.parse(salida.slice(salida.indexOf("["))).map((r) => r.results);
  } catch (err) {
    console.error("No se pudo consultar la base:\n" + (err.stderr || err.message));
    process.exit(1);
  } finally {
    fs.rmSync(archivo, { force: true });
  }
}

const NOMBRES = {
  humanos: "Humanos", elfos: "Elfos", enanos: "Enanos", nomuertos: "No Muertos",
  "paso-firme": "Paso Firme", "formacion-de-escudos": "Formación de Escudos",
  "agilidad-elfica": "Agilidad Élfica", "raices-atrapantes": "Raíces Atrapantes",
  "murallas-de-granito": "Murallas de Granito", tunel: "Túnel",
  "regreso-de-la-tumba": "Regreso de la Tumba", "guadana-espectral": "Guadaña Espectral",
  persona: "Personas", bot: "Bots",
};
const pct = (x) => `${(x * 100).toFixed(1)} %`;
function tabla(titulo, filas) {
  console.log(`\n${titulo}`);
  const cab = ["", "Jugadas", "Victorias", "% victorias", "% esperado", "Diferencia", "Fichas en meta", "Abandonos"];
  const datos = filas.map((f) => [
    NOMBRES[f.clave] ?? f.clave,
    String(f.jugadas),
    String(f.victorias),
    pct(f.victorias / f.jugadas),
    pct(f.esperadas / f.jugadas),
    `${f.victorias - f.esperadas >= 0 ? "+" : ""}${(f.victorias - f.esperadas).toFixed(1)}`,
    f.meta.toFixed(2),
    String(f.abandonos),
  ]);
  const anchos = cab.map((c, i) => Math.max(c.length, ...datos.map((d) => d[i].length)));
  const linea = (d) => d.map((v, i) => (i === 0 ? v.padEnd(anchos[i]) : v.padStart(anchos[i]))).join("  ");
  console.log(linea(cab));
  for (const d of datos) console.log(linea(d));
}

const [[resumen], razas, habilidades, tipos] = consultar(consultas.join("; "));
const fecha = (t) => (t ? new Date(t).toLocaleString("es-CO", { timeZone: "America/Bogota" }) : "—");
console.log(`Versión: ${version ?? "todas"}${tiene("--local") ? " (base local)" : ""}`);
console.log(`Partidas: ${resumen.partidas}  ·  personas en total: ${resumen.personas ?? 0}  ·  duración media: ${resumen.duracion ? `${Math.round(resumen.duracion / 60)} min` : "—"}`);
console.log(`Desde ${fecha(resumen.primera)} hasta ${fecha(resumen.ultima)}`);
if (!resumen.partidas) process.exit(0);
tabla("Por raza", razas);
tabla("Por habilidad", habilidades);
tabla("Personas y bots", tipos);
if (resumen.partidas < 50) console.log(`\nOjo: con ${resumen.partidas} partidas los porcentajes todavía dependen mucho del azar.`);
