import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import PublicPage from "./PublicPage";
import "./styles.css";

const isPublicRoute = window.location.pathname === "/share" || window.location.pathname.startsWith("/share/");
ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode>{isPublicRoute ? <PublicPage /> : <App />}</React.StrictMode>);

if (import.meta.env.PROD && "serviceWorker" in navigator && ["vonpeco.github.io", "127.0.0.1", "localhost"].includes(window.location.hostname)) {
  window.addEventListener("load", () => {
    const workerPath = window.location.hostname === "vonpeco.github.io" ? "/awc2027vonpeco/sw.js" : "/sw.js";
    navigator.serviceWorker.register(workerPath).catch(error => {
      console.error("No se pudo activar el modo sin conexión:", error);
    });
  });
}
