import { cp, mkdir, writeFile, rm } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { loadEnv } from "vite";
import { securityHeaders } from "./security-headers.js";
const root = resolve(import.meta.dirname, "..");
const env = { ...loadEnv("production", root, "VITE_"), ...process.env };
if (!env.VITE_API_URL) throw new Error("Vercel builds require VITE_API_URL");
const headers = securityHeaders(env.VITE_API_URL);
if (new URL(env.VITE_API_URL).protocol !== "https:") throw new Error("Vercel builds require an HTTPS VITE_API_URL");
const output = resolve(root, ".vercel/output");
await mkdir(output, { recursive: true });
const staticOutput = resolve(output, "static");
if (!staticOutput.startsWith(output + sep)) throw new Error("Unexpected generated output path");
await rm(staticOutput, { recursive: true, force: true });
await cp(resolve(root, "dist"), staticOutput, { recursive: true });
await writeFile(resolve(output, "config.json"), JSON.stringify({ version: 3, routes: [
  { src: "/(.*)", headers, continue: true }, { handle: "filesystem" }, { src: "/.*", dest: "/index.html" },
] }, null, 2) + "\n");
console.log("Generated Vercel static output and headers for the configured API origin.");
