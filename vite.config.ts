import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const env = (globalThis as any).process?.env ?? {};
const isVercel = Boolean(env.VERCEL);
const isGitHubPages = Boolean(env.GITHUB_ACTIONS);

export default defineConfig({ plugins: [react()], base: isVercel ? "/" : isGitHubPages ? "/vonpeco-challenges/" : "/" });
