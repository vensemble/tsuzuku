import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

// connect-src and img-src: the browser itself forbids the page from contacting anyone but AniList.
// Trusted Types: text can never turn into markup or code (see src/lib/trusted-types.ts).
// The blob: worker derives the key; unlike a worker loaded from a URL, it inherits this whole policy.
// 'wasm-unsafe-eval' is only needed for Argon2id (WebAssembly); regular eval stays blocked.
const csp = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: https://s4.anilist.co",
  "connect-src https://graphql.anilist.co",
  "worker-src blob:",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types default",
].join("; ")

const cspPlugin: Plugin = {
  name: "csp",
  apply: "build",
  transformIndexHtml: () => [
    { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: csp }, injectTo: "head-prepend" },
  ],
}

// Fetch the library code and the main fonts right away instead of discovering them one by one.
const preloadPlugin: Plugin = {
  name: "preload",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (_, { bundle }) =>
      Object.keys(bundle ?? {}).flatMap((file) => {
        const attrs = { href: `./${file}`, crossorigin: true }
        if (/(onest-latin-wght|fira-sans-extra-condensed-latin-700)-normal.*woff2$/.test(file)) return [{ tag: "link", attrs: { rel: "preload", as: "font", type: "font/woff2", ...attrs }, injectTo: "head" as const }]
        if (/library-screen.*js$/.test(file)) return [{ tag: "link", attrs: { rel: "modulepreload", ...attrs }, injectTo: "head" as const }]
        return []
      }),
  },
}

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), cspPlugin, preloadPlugin],
  worker: { format: "es" },
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  build: { modulePreload: { polyfill: false }, assetsInlineLimit: 0 },
})
