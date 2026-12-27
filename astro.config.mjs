import { defineConfig } from "astro/config";

const site = process.env.SITE_URL ?? "https://benstokoe.github.io";
const base = process.env.BASE_PATH ?? "/abandoned";

export default defineConfig({
  site,
  base,
  trailingSlash: "always",
  build: {
    format: "directory",
  },
});
