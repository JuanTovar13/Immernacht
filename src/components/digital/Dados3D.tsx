/* ============================================================
   Dados 3D: dos dados con física que ruedan sobre el tablero.
   El resultado ya lo decidió el motor (o el servidor): la tirada
   se simula entera antes de mostrarla y luego se gira cada dado
   por dentro para que la cara de arriba sea la que salió.
   Se carga aparte (three.js y cannon-es pesan) solo si se usan.
   ============================================================ */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as CANNON from "cannon-es";
import { useAjustes } from "../../game/ajustes";
import type { EstiloDado } from "../../game/objetos";

export interface TiradaDados3D {
  /** Número de la tirada: cada número nuevo lanza los dados. */
  n: number;
  valores: [number, number];
  /** Colores de la raza que lanza: borde y puntos del dado. */
  color: { base: string; oscuro: string };
  /** Dados del Altar que lleva equipados quien lanza (cara, puntos, borde, brillo); sin ellos, marfil. */
  estilo?: EstiloDado | null;
  /** Más rápida (tiradas de otros, que no hacen esperar a nadie). */
  rapida?: boolean;
}

/** Puntos de cada cara, en una cara de 100 × 100. */
const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[27, 27], [73, 73]],
  3: [[27, 27], [50, 50], [73, 73]],
  4: [[27, 27], [73, 27], [27, 73], [73, 73]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[27, 25], [73, 25], [27, 50], [73, 50], [27, 75], [73, 75]],
};

/** Normal (en el dado) de la cara de cada valor. Las opuestas suman 7, como en un dado real. */
const NORMAL: Record<number, THREE.Vector3> = {
  1: new THREE.Vector3(0, 1, 0),
  6: new THREE.Vector3(0, -1, 0),
  2: new THREE.Vector3(1, 0, 0),
  5: new THREE.Vector3(-1, 0, 0),
  3: new THREE.Vector3(0, 0, 1),
  4: new THREE.Vector3(0, 0, -1),
};
/** Orden de las caras de la caja en three.js: +X, −X, +Y, −Y, +Z, −Z. */
const VALOR_CARA = [2, 5, 1, 6, 3, 4];

const PASO = 1 / 60;
const MAX_PASOS = 150;
/** Pasos finales en los que un dado que quedó inclinado se asienta sobre una cara. */
const ASENTAR = 14;
const LADO = 1;
/** Medio ancho visible del suelo (en lados de dado) en la dimensión más corta del tablero. */
const MEDIO_VISIBLE = 6.6;
/** Tras parar, los dados dibujados esperan este rato antes de mostrar el resultado. */
const ESPERA_FINAL = 250;
const DESVANECER = 260;
/** Rato que los dados se quedan quietos sobre el tablero antes de retirarse. */
const QUEDARSE = 1000;

interface Fotograma {
  p: [THREE.Vector3, THREE.Vector3];
  q: [THREE.Quaternion, THREE.Quaternion];
}

function texturaCara(valor: number, color: { base: string; oscuro: string }, estilo?: EstiloDado | null) {
  const t = 128;
  const c = document.createElement("canvas");
  c.width = c.height = t;
  const g = c.getContext("2d")!;
  g.fillStyle = estilo?.cara ?? "#f1ead8";
  g.fillRect(0, 0, t, t);
  // Leve sombreado hacia los bordes, como el marfil (los del Altar, con un reflejo más vivo si brillan).
  const grad = g.createRadialGradient(t * 0.4, t * 0.38, t * 0.1, t / 2, t / 2, t * 0.75);
  grad.addColorStop(0, estilo?.brillo ? "rgba(255,255,255,0.32)" : "rgba(255,255,255,0.18)");
  grad.addColorStop(1, estilo ? "rgba(0,0,0,0.22)" : "rgba(120,100,70,0.22)");
  g.fillStyle = grad;
  g.fillRect(0, 0, t, t);
  if (estilo?.vetas) {
    // Vetas del hueso y alguna grieta fina, distintas en cada cara.
    g.strokeStyle = estilo.borde ?? estilo.punto;
    g.lineCap = "round";
    g.globalAlpha = 0.7;
    const azar = (k: number) => ((Math.sin(valor * 91.7 + k * 37.3) + 1) / 2) * t;
    for (let k = 0; k < 3; k++) {
      g.lineWidth = t * (0.016 + k * 0.006);
      g.beginPath();
      g.moveTo(azar(k), azar(k + 5));
      g.quadraticCurveTo(azar(k + 9), azar(k + 13), azar(k + 17), azar(k + 21));
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  g.strokeStyle = estilo?.borde ?? color.base;
  g.lineWidth = t * 0.07;
  g.strokeRect(t * 0.05, t * 0.05, t * 0.9, t * 0.9);
  for (const [x, y] of PIPS[valor]) {
    g.beginPath();
    g.arc((x / 100) * t, (y / 100) * t, t * 0.085, 0, Math.PI * 2);
    g.fillStyle = estilo ? estilo.punto : valor === 1 ? color.oscuro : "#1b1426";
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Simula la tirada completa y devuelve sus fotogramas y en qué fotogramas hubo golpes (para el sonido). */
function simular(medioX: number, medioZ: number, rapida: boolean) {
  const mundo = new CANNON.World({ gravity: new CANNON.Vec3(0, -55, 0) });
  mundo.allowSleep = true;
  const matDado = new CANNON.Material("dado");
  const matMesa = new CANNON.Material("mesa");
  mundo.addContactMaterial(new CANNON.ContactMaterial(matDado, matMesa, { friction: 0.35, restitution: 0.32 }));
  mundo.addContactMaterial(new CANNON.ContactMaterial(matDado, matDado, { friction: 0.2, restitution: 0.4 }));

  const suelo = new CANNON.Body({ mass: 0, material: matMesa, shape: new CANNON.Plane() });
  suelo.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  mundo.addBody(suelo);
  // Paredes invisibles en el borde de lo que se ve: los dados nunca se salen del tablero.
  const paredes: [number, number, number, number][] = [
    [medioX, 0, 0, -Math.PI / 2],
    [-medioX, 0, 0, Math.PI / 2],
    [0, 0, medioZ, Math.PI],
    [0, 0, -medioZ, 0],
  ];
  for (const [x, , z, giro] of paredes) {
    const b = new CANNON.Body({ mass: 0, material: matMesa, shape: new CANNON.Plane() });
    b.position.set(x, 0, z);
    b.quaternion.setFromEuler(0, giro, 0);
    mundo.addBody(b);
  }

  const al = (a: number, b: number) => a + Math.random() * (b - a);
  // Entran desde el borde de abajo (donde está quien mira) y ruedan hacia el centro.
  const lado = Math.random() < 0.5 ? -1 : 1;
  const dados = [0, 1].map((i) => {
    const b = new CANNON.Body({
      mass: 1,
      material: matDado,
      shape: new CANNON.Box(new CANNON.Vec3(LADO / 2, LADO / 2, LADO / 2)),
      linearDamping: 0.12,
      angularDamping: 0.12,
      sleepSpeedLimit: 0.25,
      sleepTimeLimit: 0.2,
    });
    b.position.set(lado * al(0.6, 1.6) + (i ? 0.75 : -0.75), al(2.2, 3.2), medioZ - 0.9);
    b.quaternion.setFromEuler(al(0, 6.3), al(0, 6.3), al(0, 6.3));
    const fuerza = rapida ? al(17, 21) : al(15, 19);
    b.velocity.set(-lado * al(1, 3.5), al(-1, 2), -fuerza);
    b.angularVelocity.set(al(-22, 22), al(-22, 22), al(-22, 22));
    mundo.addBody(b);
    return b;
  });

  const golpes = new Set<number>();
  for (const d of dados) {
    d.addEventListener("collide", (e: { contact: CANNON.ContactEquation }) => {
      if (Math.abs(e.contact.getImpactVelocityAlongNormal()) > 2.5) golpes.add(fotogramas.length);
    });
  }

  const fotogramas: Fotograma[] = [];
  const copia = (): Fotograma => ({
    p: dados.map((d) => new THREE.Vector3(d.position.x, d.position.y, d.position.z)) as [THREE.Vector3, THREE.Vector3],
    q: dados.map((d) => new THREE.Quaternion(d.quaternion.x, d.quaternion.y, d.quaternion.z, d.quaternion.w)) as [THREE.Quaternion, THREE.Quaternion],
  });
  for (let i = 0; i < MAX_PASOS; i++) {
    mundo.step(PASO);
    fotogramas.push(copia());
    if (i > 20 && dados.every((d) => d.sleepState === CANNON.Body.SLEEPING)) break;
  }

  // Si alguno quedó inclinado (apoyado en el otro o sin tiempo de asentarse), se asienta sobre su cara más alta.
  const ultimo = fotogramas[fotogramas.length - 1];
  const destinos = ([0, 1] as const).map((k) => {
    const q = ultimo.q[k];
    const arriba = caraArriba(q).normal.clone().applyQuaternion(q);
    const plano = arriba.y > 0.995 && Math.abs(ultimo.p[k].y - LADO / 2) < 0.02;
    return plano
      ? null
      : {
          q: new THREE.Quaternion().setFromUnitVectors(arriba, new THREE.Vector3(0, 1, 0)).multiply(q),
          p: new THREE.Vector3(ultimo.p[k].x, LADO / 2, ultimo.p[k].z),
        };
  });
  if (destinos.some(Boolean)) {
    for (let i = 1; i <= ASENTAR; i++) {
      const t = i / ASENTAR;
      const e = t * t * (3 - 2 * t);
      fotogramas.push({
        p: ([0, 1] as const).map((k) => (destinos[k] ? ultimo.p[k].clone().lerp(destinos[k]!.p, e) : ultimo.p[k])) as Fotograma["p"],
        q: ([0, 1] as const).map((k) => (destinos[k] ? ultimo.q[k].clone().slerp(destinos[k]!.q, e) : ultimo.q[k])) as Fotograma["q"],
      });
    }
  }
  return { fotogramas, golpes };
}

/** Qué cara (en el dado) mira hacia arriba con esa orientación. */
function caraArriba(q: THREE.Quaternion) {
  let mejor = 1;
  let y = -Infinity;
  for (const v of [1, 2, 3, 4, 5, 6]) {
    const w = NORMAL[v].clone().applyQuaternion(q).y;
    if (w > y) {
      y = w;
      mejor = v;
    }
  }
  return { valor: mejor, normal: NORMAL[mejor] };
}

/** Golpe seco de un dado contra la mesa (sin archivos de audio). */
let contextoAudio: AudioContext | null = null;
function sonarGolpe(fuerza: number) {
  const a = useAjustes.getState();
  const volumen = a.silenciado ? 0 : a.efectos;
  if (volumen <= 0) return;
  try {
    contextoAudio ??= new AudioContext();
    const ctx = contextoAudio;
    if (ctx.state === "suspended") void ctx.resume();
    const dur = 0.07;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const datos = buf.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / datos.length, 4);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filtro = ctx.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.value = 1800 + Math.random() * 1400;
    filtro.Q.value = 1.4;
    const gan = ctx.createGain();
    gan.gain.value = 0.5 * volumen * fuerza;
    src.connect(filtro).connect(gan).connect(ctx.destination);
    src.start();
  } catch {
    /* sin audio: se juega igual */
  }
}

export default function Dados3D({
  tirada,
  onTermina,
  onFallo,
  tocable,
}: {
  tirada: TiradaDados3D | null;
  onTermina: (n: number) => void;
  /** El dispositivo no puede con WebGL: se vuelve a los dados dibujados. */
  onFallo: () => void;
  /** Tocar para saltar la animación (solo quien lanzó). */
  tocable: boolean;
}) {
  const contRef = useRef<HTMLDivElement>(null);
  const escenaRef = useRef<{
    renderer: THREE.WebGLRenderer;
    escena: THREE.Scene;
    camara: THREE.PerspectiveCamera;
    dados: [THREE.Group, THREE.Group];
    caras: [THREE.Mesh, THREE.Mesh];
    geom: THREE.BufferGeometry;
    materiales: Map<string, THREE.MeshStandardMaterial[]>;
    luz: THREE.DirectionalLight;
  } | null>(null);
  const saltarRef = useRef<(() => void) | null>(null);
  const terminaRef = useRef(onTermina);
  terminaRef.current = onTermina;

  // Escena: se crea una vez y se reusa en cada tirada (crear un WebGL por tirada es lento en el celular).
  useEffect(() => {
    const cont = contRef.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      onFallo();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    cont.appendChild(renderer.domElement);

    const escena = new THREE.Scene();
    const camara = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    escena.add(new THREE.HemisphereLight(0xfff4e0, 0x30264a, 1.6));
    const luz = new THREE.DirectionalLight(0xfff0d8, 2.2);
    luz.position.set(-4, 12, 5);
    luz.castShadow = true;
    luz.shadow.mapSize.set(1024, 1024);
    const sc = luz.shadow.camera;
    sc.left = sc.bottom = -11;
    sc.right = sc.top = 11;
    sc.near = 1;
    sc.far = 30;
    luz.shadow.radius = 4;
    escena.add(luz);
    // Suelo invisible que solo recibe la sombra de los dados.
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.4 }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    escena.add(suelo);

    const geom = new RoundedBoxGeometry(LADO, LADO, LADO, 4, 0.12);
    const caras: [THREE.Mesh, THREE.Mesh] = [new THREE.Mesh(geom), new THREE.Mesh(geom)];
    for (const c of caras) c.castShadow = true;
    const dados = caras.map((c) => {
      const g = new THREE.Group();
      g.add(c);
      g.visible = false;
      escena.add(g);
      return g;
    }) as [THREE.Group, THREE.Group];

    escenaRef.current = { renderer, escena, camara, dados, caras, geom, materiales: new Map(), luz };

    const ajustar = () => {
      const w = cont.clientWidth || 1;
      const h = cont.clientHeight || 1;
      renderer.setSize(w, h, false);
      camara.aspect = w / h;
      const tan = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
      const dist = MEDIO_VISIBLE / (tan * Math.min(1, camara.aspect));
      // Un poco inclinada: se ven los costados de los dados sin perder la cara de arriba.
      camara.position.set(0, dist * 0.97, dist * 0.24);
      camara.lookAt(0, 0, 0);
      camara.updateProjectionMatrix();
      renderer.render(escena, camara);
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(cont);

    return () => {
      ro.disconnect();
      saltarRef.current?.();
      geom.dispose();
      suelo.geometry.dispose();
      (suelo.material as THREE.Material).dispose();
      for (const mats of escenaRef.current?.materiales.values() ?? []) for (const m of mats) {
        m.map?.dispose();
        m.dispose();
      }
      renderer.dispose();
      renderer.domElement.remove();
      escenaRef.current = null;
    };
  }, [onFallo]);

  // Cada tirada nueva: simular, ajustar las caras y reproducir.
  useEffect(() => {
    const e = escenaRef.current;
    const cont = contRef.current;
    if (!tirada || !e || !cont) return;
    const { renderer, escena, camara, dados, caras, materiales } = e;

    const est = tirada.estilo ?? null;
    const clave = `${tirada.color.base}|${tirada.color.oscuro}|${est ? `${est.cara}|${est.punto}|${est.borde ?? ""}|${est.brillo ? 1 : 0}|${est.vetas ? 1 : 0}` : ""}`;
    let mats = materiales.get(clave);
    if (!mats) {
      // Los que brillan (cristal, jade, obsidiana…) son más pulidos y reflejan más la luz.
      mats = VALOR_CARA.map(
        (v) =>
          new THREE.MeshStandardMaterial({
            map: texturaCara(v, tirada.color, est),
            roughness: est?.brillo ? 0.22 : 0.45,
            metalness: est?.brillo ? 0.18 : 0.02,
          }),
      );
      materiales.set(clave, mats);
    }
    for (const c of caras) c.material = mats;

    // Lo que se ve del suelo, menos medio dado de margen.
    const tan = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    const dist = camara.position.length();
    const medioZ = tan * dist * 0.86 - LADO * 0.6;
    const medioX = tan * dist * camara.aspect * 0.92 - LADO * 0.6;
    const { fotogramas, golpes } = simular(medioX, medioZ, !!tirada.rapida);

    // Gira cada dado por dentro: la cara que quedó arriba pasa a ser la del valor que salió.
    const final = fotogramas[fotogramas.length - 1];
    [0, 1].forEach((k) => {
      const arriba = caraArriba(final.q[k]).normal;
      caras[k].quaternion.setFromUnitVectors(NORMAL[tirada.valores[k]], arriba);
      if (import.meta.env.DEV) {
        const visto = caraArriba(final.q[k].clone().multiply(caras[k].quaternion)).valor;
        if (visto !== tirada.valores[k]) console.error(`Dado 3D: salió ${tirada.valores[k]} pero se ve ${visto}`);
        else console.debug(`Dado 3D ${k + 1}: ${visto} ✓ (${fotogramas.length} fotogramas)`);
      }
    });

    const velocidad = tirada.rapida ? 1.7 : 1;
    const inicio = performance.now();
    let raf = 0;
    let fin = false;
    let golpeSonado = -1;
    cont.style.transition = "none";
    cont.style.opacity = "1";
    cont.style.pointerEvents = tocable ? "auto" : "none";
    for (const d of dados) d.visible = true;

    // Al caer, el juego sigue y los dados se quedan un rato sobre el tablero (o hasta la siguiente tirada).
    // Ya no reciben toques: las fichas que tapen se pueden tocar a través de ellos.
    let saltado = false;
    let retirar = 0;
    const posar = () => {
      fin = true;
      cancelAnimationFrame(raf);
      const f = fotogramas[fotogramas.length - 1];
      for (const k of [0, 1] as const) {
        dados[k].position.copy(f.p[k]);
        dados[k].quaternion.copy(f.q[k]);
      }
      renderer.render(escena, camara);
      cont.style.pointerEvents = "none";
      saltarRef.current = null;
      terminaRef.current(tirada.n);
      retirar = window.setTimeout(() => {
        cont.style.transition = `opacity ${DESVANECER}ms ease-out`;
        cont.style.opacity = "0";
      }, QUEDARSE);
    };
    // Tocar salta al final: los dados aparecen ya quietos en su sitio.
    saltarRef.current = () => {
      if (fin) return;
      saltado = true;
      posar();
    };

    const cuadro = () => {
      const t = performance.now() - inicio;
      const i = Math.min(fotogramas.length - 1, Math.floor((t / 1000) * 60 * velocidad));
      const f = fotogramas[i];
      for (const k of [0, 1] as const) {
        dados[k].position.copy(f.p[k]);
        dados[k].quaternion.copy(f.q[k]);
      }
      for (let g = golpeSonado + 1; g <= i; g++) if (golpes.has(g)) sonarGolpe(g < 30 ? 1 : 0.6);
      golpeSonado = i;
      renderer.render(escena, camara);
      const duracion = (fotogramas.length / 60 / velocidad) * 1000;
      const espera = tirada.rapida ? ESPERA_FINAL * 0.6 : ESPERA_FINAL;
      if (t > duracion + espera && !saltado) {
        posar();
        return;
      }
      raf = requestAnimationFrame(cuadro);
    };
    raf = requestAnimationFrame(cuadro);
    return () => {
      // Siguiente tirada (o salir de la partida): se retiran los dados anteriores.
      fin = true;
      cancelAnimationFrame(raf);
      clearTimeout(retirar);
      saltarRef.current = null;
      for (const d of dados) d.visible = false;
      renderer.render(escena, camara);
      cont.style.pointerEvents = "none";
      cont.style.transition = `opacity ${DESVANECER}ms ease-out`;
      cont.style.opacity = "0";
    };
    // tocable se lee al empezar cada tirada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tirada]);

  return (
    <div
      ref={contRef}
      className="absolute inset-0 z-30"
      style={{ opacity: 0, pointerEvents: "none" }}
      onPointerDown={() => saltarRef.current?.()}
      aria-hidden
    />
  );
}
