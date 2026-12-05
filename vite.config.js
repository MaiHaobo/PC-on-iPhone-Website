import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  // Relative base so the build works on GitHub Pages project sites
  // (https://<user>.github.io/PC-on-iPhone-Website/) and on any subpath.
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        "main-en-GB": resolve(__dirname, "en-GB/index.html"),
        features: resolve(__dirname, "features.html"),
        "features-en-GB": resolve(__dirname, "en-GB/features.html"),
        download: resolve(__dirname, "download.html"),
        "download-en-GB": resolve(__dirname, "en-GB/download.html"),
        install: resolve(__dirname, "install.html"),
        "install-en-GB": resolve(__dirname, "en-GB/install.html"),
        guide: resolve(__dirname, "guide.html"),
        "guide-en-GB": resolve(__dirname, "en-GB/guide.html"),
        faq: resolve(__dirname, "faq.html"),
        "faq-en-GB": resolve(__dirname, "en-GB/faq.html"),
        fandback: resolve(__dirname, "fandback.html"),
        "fandback-en-GB": resolve(__dirname, "en-GB/fandback.html"),
        gallery: resolve(__dirname, "gallery.html"),
        "gallery-en-GB": resolve(__dirname, "en-GB/gallery.html"),
        about: resolve(__dirname, "about.html"),
        "about-en-GB": resolve(__dirname, "en-GB/about.html"),
        experience: resolve(__dirname, "experience.html"),
      },
    },
  },
});