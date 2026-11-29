import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base: "./" -> GitHub Pages gibi alt klasörlerde de çalışır
export default defineConfig({ plugins: [react()], base: "./" });
