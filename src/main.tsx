import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import PublicPage from "./PublicPage";
import "./styles.css";

const appPath = window.location.pathname.startsWith(import.meta.env.BASE_URL) ? "/" + window.location.pathname.slice(import.meta.env.BASE_URL.length) : window.location.pathname;
const isPublicRoute = (import.meta.env.BASE_URL === "/challenges/" && appPath === "/") || appPath === "/share" || appPath.startsWith("/share/");
ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode>{isPublicRoute ? <PublicPage /> : <App />}</React.StrictMode>);

if (import.meta.env.PROD && "serviceWorker" in navigator && ["vonpeco.github.io", "127.0.0.1", "localhost"].includes(window.location.hostname)) {
  window.addEventListener("load", () => {
    const workerPath = import.meta.env.BASE_URL + "sw.js";
    navigator.serviceWorker.register(workerPath).catch(error => {
      console.error("No se pudo activar el modo sin conexión:", error);
    });
  });
}
