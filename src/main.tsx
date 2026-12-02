import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><App /></React.StrictMode>);

if (import.meta.env.PROD && window.location.hostname === "vonpeco.github.io" && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/awc2027vonpeco/sw.js").catch(error => {
      console.error("No se pudo activar el modo sin conexión:", error);
    });
  });
}
