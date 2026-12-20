import { useState } from "react";
import { useCuenta } from "../../game/cuenta";
import { useGameStore } from "../../game/store";
import { INFO_RAREZA, INFO_TIPO, OBJETOS, TIPOS_EQUIPABLES, type Objeto, type TipoEquipable } from "../../game/objetos";
import { audioManager } from "../../audio/audioManager";
import { Avatar, BOTON_PRINCIPAL, ESTILO_PRINCIPAL } from "./piezas";
import { VistaObjeto } from "./ArteAltar";

/**
 * Pestaña "Aspecto" del perfil: lo que tienes del Altar, por tipo, para ponértelo o
 * quitártelo. Cada tipo muestra lo equipado; al tocarlo se abre la lista de lo que tienes.
 */
export function PestanaAspecto() {
  const { usuario, altar, equipar } = useCuenta();
  const irA = useGameStore((s) => s.irA);
  const [abierto, setAbierto] = useState<TipoEquipable | null>(null);

  if (!usuario) return null;
  if (!altar) return <p className="py-8 text-center text-[11px] text-[color:var(--color-muted)]">Cargando tu colección…</p>;

  const tengo = new Set(altar.objetos);
  const poner = (tipo: TipoEquipable, id: string | null) => {
    audioManager.playSfxBoton();
    if (altar.equipado[tipo] !== id) void equipar(tipo, id);
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-col items-center gap-1">
        <Avatar foto={usuario.foto} marco={altar.equipado.marco} icono={altar.equipado.icono} nombre={usuario.nombre} tam={88} borde="color-mix(in srgb, var(--color-eclipse-gold) 60%, transparent)" />
        <p className="font-display text-sm text-[color:var(--color-parchment)]">{usuario.nombre}</p>
      </div>

      {TIPOS_EQUIPABLES.map((tipo) => {
        const mios = OBJETOS.filter((o) => o.tipo === tipo && tengo.has(o.id));
        const puesto = OBJETOS.find((o) => o.id === altar.equipado[tipo]) ?? null;
        const abiertoAqui = abierto === tipo;
        return (
          <div key={tipo} className="rounded-md border border-white/10 bg-black/25">
            <button
              type="button"
              onClick={() => {
                audioManager.playSfxBoton();
                setAbierto(abiertoAqui ? null : tipo);
              }}
              aria-expanded={abiertoAqui}
              className="flex w-full items-center gap-3 px-3 py-2 text-left"
            >
              <div className="flex h-12 w-14 shrink-0 items-center justify-center">
                {puesto ? <VistaObjeto o={puesto} tam={40} /> : <span className="text-lg text-[color:var(--color-muted)]">—</span>}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-[10px] tracking-wide text-[color:var(--color-muted)]">{INFO_TIPO[tipo].nombre}</span>
                <span className="truncate font-display text-xs" style={{ color: puesto ? INFO_RAREZA[puesto.rareza].claro : "var(--color-parchment-dim)" }}>
                  {puesto ? puesto.nombre : "Predeterminado"}
                </span>
              </div>
              <span className="text-[10px] text-[color:var(--color-muted)]">{mios.length > 0 ? `${mios.length} ${abiertoAqui ? "▴" : "▾"}` : ""}</span>
            </button>

            {abiertoAqui && (
              <div className="border-t border-white/10 p-2">
                {mios.length === 0 ? (
                  <p className="py-2 text-center text-[11px] text-[color:var(--color-muted)]">Aún no tienes ninguno. Consíguelos en el Altar del Eclipse.</p>
                ) : (
                  <div className="scroll-fino grid max-h-64 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                    <Opcion activo={!puesto} onClick={() => poner(tipo, null)} nombre="Predeterminado">
                      <span className="text-lg text-[color:var(--color-muted)]">—</span>
                    </Opcion>
                    {mios.map((o) => (
                      <Opcion key={o.id} activo={puesto?.id === o.id} onClick={() => poner(tipo, o.id)} nombre={o.nombre} objeto={o}>
                        <VistaObjeto o={o} tam={40} />
                      </Opcion>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      <button
        onClick={() => {
          audioManager.playSfxBoton();
          irA("altar");
        }}
        className={`${BOTON_PRINCIPAL} mt-1 w-full`}
        style={ESTILO_PRINCIPAL}
      >
        Altar del Eclipse
      </button>
    </div>
  );
}

function Opcion({ activo, onClick, nombre, objeto, children }: { activo: boolean; onClick: () => void; nombre: string; objeto?: Objeto; children: React.ReactNode }) {
  const color = objeto ? INFO_RAREZA[objeto.rareza].color : "rgba(255,255,255,0.4)";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      title={nombre}
      className="flex flex-col items-center gap-1 rounded-sm border px-1 py-1.5 transition-colors"
      style={{
        borderColor: activo ? "var(--color-eclipse-gold)" : `color-mix(in srgb, ${color} 35%, transparent)`,
        background: activo ? "rgba(232,196,104,0.14)" : "rgba(0,0,0,0.2)",
      }}
    >
      <div className="flex min-h-12 items-center justify-center">{children}</div>
      <span className="line-clamp-2 text-center text-[9px] leading-tight text-[color:var(--color-parchment)]">{nombre}</span>
      {activo && <span className="text-[8px] text-[color:var(--color-eclipse-gold)]">Puesto</span>}
    </button>
  );
}
