import { AnimatePresence, motion } from "framer-motion";
import { useGameStore } from "./game/store";
import { IntroScreen } from "./screens/IntroScreen";
import { PreparationScreen } from "./screens/PreparationScreen";
import { GameScreen } from "./screens/GameScreen";
import { EventRevealScreen } from "./screens/EventRevealScreen";
import { FinalScreen } from "./screens/FinalScreen";
import { DigitalSetupScreen } from "./screens/DigitalSetupScreen";
import { DigitalGameScreen } from "./screens/DigitalGameScreen";
import { OnlineScreen, leerCodigoDelEnlace } from "./screens/OnlineScreen";
import { CuentaScreen } from "./screens/CuentaScreen";
import { PerfilScreen } from "./screens/PerfilScreen";
import { LogrosScreen } from "./screens/LogrosScreen";
import { AltarScreen } from "./screens/AltarScreen";
import { DeslizadorMenu } from "./components/DeslizadorMenu";
import { leerGrupoDelEnlace, useCuenta } from "./game/cuenta";
import { ControlesFlotantes, PanelAjustes } from "./components/ControlesAjustes";
import { PanelReglas } from "./components/ReglasJuego";
import { usePanelMenu } from "./game/panelMenu";
import "./game/ajustes"; // aplica los ajustes de audio guardados desde el arranque

// Un enlace de invitación (?sala=ABCD) lleva directo a la sala en línea.
if (leerCodigoDelEnlace()) useGameStore.getState().irA("online");
// Una invitación a un grupo (?grupo=ABCDEF) lleva a Grupos y Amigos.
else if (leerGrupoDelEnlace()) useGameStore.getState().irA("cuenta");
// Con sesión guardada, se carga la cuenta (nombre para jugar en línea, grupos).
void useCuenta.getState().cargar();

function App() {
  const estado = useGameStore((s) => s.estado);
  const panelMenu = usePanelMenu((s) => s.lado);

  return (
    <div className="app-root relative w-full overflow-hidden">
      <AnimatePresence mode="wait">
        <motion.div
          key={estado}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: "easeInOut" }}
        >
          {estado === "inicio" && <IntroScreen />}
          {estado === "preparacion" && (
            <DeslizadorMenu>
              <PreparationScreen />
            </DeslizadorMenu>
          )}
          {estado === "partida" && <GameScreen />}
          {estado === "evento" && <EventRevealScreen />}
          {estado === "final" && <FinalScreen />}
          {estado === "configDigital" && <DigitalSetupScreen />}
          {estado === "digital" && <DigitalGameScreen />}
          {estado === "online" && <OnlineScreen />}
          {estado === "cuenta" && <CuentaScreen />}
          {estado === "perfil" && <PerfilScreen />}
          {estado === "logros" && <LogrosScreen />}
          {estado === "altar" && <AltarScreen />}
        </motion.div>
      </AnimatePresence>

      {/* Sonido, modo de eventos y ajustes: siempre en la esquina superior derecha.
          En la partida digital van en una sola fila de iconos (Salir queda a la izquierda). */}
      <ControlesFlotantes
        conModo={estado === "partida" || estado === "evento" || estado === "digital"}
        compacto={estado === "digital"}
        enAltar={estado === "altar" || (estado === "preparacion" && panelMenu === -1)}
      />
      <PanelAjustes />
      <PanelReglas />
    </div>
  );
}

export default App;