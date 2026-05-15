import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    cssCodeSplit: true,
    modulePreload: {
      polyfill: false,
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll("\\", "/");
          if (!normalizedId.includes("node_modules")) return undefined;
          if (normalizedId.includes("/react-router")) return "router";
          if (
            normalizedId.includes("/react/") ||
            normalizedId.includes("/react-dom/") ||
            normalizedId.includes("/scheduler/")
          ) {
            return "react";
          }
          if (normalizedId.includes("/@supabase/")) return "supabase";
          if (normalizedId.includes("/lucide-react/")) return "icons";
          if (normalizedId.includes("/recharts/")) return "charts";
          if (
            normalizedId.includes("/jspdf/") ||
            normalizedId.includes("/html2canvas/")
          ) {
            return "pdf";
          }
          if (
            normalizedId.includes("/exceljs/") ||
            normalizedId.includes("/file-saver/")
          ) {
            return "exports";
          }
          return "vendor";
        },
      },
    },
  },
});
