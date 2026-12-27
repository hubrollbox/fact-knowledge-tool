import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

function requireSupabaseEnvironment(mode: string) {
  const fileEnv = loadEnv(mode, process.cwd(), "");
  const url = process.env.VITE_SUPABASE_URL?.trim() || fileEnv.VITE_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.VITE_SUPABASE_ANON_KEY?.trim() ||
    fileEnv.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    fileEnv.VITE_SUPABASE_ANON_KEY?.trim();

  const isPlaceholder = (value: string | undefined) =>
    !value ||
    /placeholder|your[-_ ]?project|seu[-_ ]?projeto|seu[-_ ]?project|change[-_ ]?me|substituir/i.test(value);

  const issues = [
    !url ? "VITE_SUPABASE_URL em falta" : isPlaceholder(url) ? "VITE_SUPABASE_URL contém um placeholder" : null,
    !publishableKey
      ? "VITE_SUPABASE_PUBLISHABLE_KEY (ou VITE_SUPABASE_ANON_KEY) em falta"
      : isPlaceholder(publishableKey)
        ? "A chave pública Supabase contém um placeholder"
        : null,
  ].filter(Boolean);

  if (issues.length > 0) {
    throw new Error(
      `Configuração Supabase inválida para o ambiente "${mode}": ${issues.join("; ")}. Configure as variáveis no ambiente de execução antes de iniciar ou compilar o FKT.`,
    );
  }
}

export default defineConfig(({ mode }) => {
  requireSupabaseEnvironment(mode);

  return {
    server: {
      host: "::",
      port: 8080,
      hmr: { overlay: false },
    },
    plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
    base: mode === "campo" || mode === "desktop" ? "./" : undefined,
    build: mode === "campo" ? { rollupOptions: { input: path.resolve(__dirname, "index.campo.html") } } : undefined,
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") },
    },
  };
});
