import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Where Vite sends API requests during LOCAL development only.
// The built app always calls relative "/api/..." URLs, so FastAPI can
// serve the built files from the same origin in production.
const API_PROXY_TARGET = "http://localhost:8001";

// https://vite.dev/config/
export default defineConfig({
    // No "base" option: the site is built to be served from the root ("/").
    plugins: [react(), tailwindcss()],
    server: {
        proxy: {
            "/api": {
                target: API_PROXY_TARGET,
                changeOrigin: true,
            },
        },
    },
});
