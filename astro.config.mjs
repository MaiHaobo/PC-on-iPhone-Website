import { defineConfig } from 'astro/config';

// Deployed to GitHub Pages as a project site: https://maihaobo.github.io/PC-on-iPhone-Website/
export default defineConfig({
  site: 'https://maihaobo.github.io',
  base: '/PC-on-iPhone-Website/',
  build: {
    format: 'file', // emit features.html instead of features/index.html (keeps every legacy URL working)
  },
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
});
