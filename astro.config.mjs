import { defineConfig } from 'astro/config';
import sitemap from "@astrojs/sitemap";
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
  trailingSlash: "always",
  vite: {
    plugins: [tailwindcss()],
  },
  site: 'https://opencam.app',
  integrations: [sitemap({ filter: (page) => page !== 'https://opencam.app/download/' })]
});