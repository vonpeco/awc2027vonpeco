import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><App /></React.StrictMode>);

if (import.meta.env.PROD && import.meta.env.VITE_AWC_DEMO_MODE !== "true" && !window.location.hostname.endsWith(".vercel.app") && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(error => {
      console.error("No se pudo activar el modo sin conexión:", error);
    });
  });
}
