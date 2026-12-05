import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const env = (globalThis as any).process?.env ?? {};
const isVercel = Boolean(env.VERCEL);
const pagesBase = env.VITE_BASE_PATH || "/";

export default defineConfig({ plugins: [react()], base: isVercel ? "/" : pagesBase });
