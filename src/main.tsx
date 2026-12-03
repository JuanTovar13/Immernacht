import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/index.css";
import App from "./App.tsx";
import { registrarServiceWorker } from "./game/instalar";
import { vigilarActualizaciones } from "./game/novedades";

registrarServiceWorker();
vigilarActualizaciones();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
