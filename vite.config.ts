import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const isVercel = env.VERCEL === "1";
  return { plugins: [react()], base: isVercel ? "/" : env.VITE_BASE_PATH || "/awc2027vonpeco/" };
});
