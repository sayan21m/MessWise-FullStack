import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Allow GOOGLE_CLIENT_ID in the browser bundle (public OAuth web client id).
  envPrefix: ["VITE_", "GOOGLE_"],
});
