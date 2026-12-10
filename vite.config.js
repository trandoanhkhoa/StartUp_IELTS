import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path"; // <-- thêm dòng này

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ["BACK_END_URL", "GOOGLE_CLIENT_ID"]);

  return {
    plugins: [react(), tailwindcss()],
    define: {
      "import.meta.env.BACK_END_URL": JSON.stringify(env.BACK_END_URL ?? ""),
      "import.meta.env.GOOGLE_CLIENT_ID": JSON.stringify(env.GOOGLE_CLIENT_ID ?? ""),
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
