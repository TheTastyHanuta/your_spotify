import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLinksValidator from "starlight-links-validator";

const repo = "https://github.com/TheTastyHanuta/your_spotify";

export default defineConfig({
  site: "https://thetastyhanuta.github.io",
  // GitHub Pages serves the site below the repository's name. Links between
  // pages have to start with it; the links validator fails the build if not.
  base: "/your_spotify",
  integrations: [
    starlight({
      title: "Your Spotify",
      description:
        "Install, use and maintain Your Spotify, a self-hosted dashboard for your Spotify listening history.",
      favicon: "/favicon.ico",
      social: [{ icon: "github", label: "GitHub", href: repo }],
      editLink: { baseUrl: `${repo}/edit/master/docs/` },
      customCss: [
        "@fontsource-variable/bricolage-grotesque",
        "@fontsource/geist-mono/400.css",
        "@fontsource/geist-mono/500.css",
        "./src/styles/theme.css",
      ],
      // Commands as plain blocks, without a drawn terminal window
      expressiveCode: {
        defaultProps: { overridesByLang: { bash: { frame: "none" } } },
      },
      // Only pages that lead somewhere next set a link in their frontmatter
      pagination: false,
      plugins: [starlightLinksValidator()],
      sidebar: [
        {
          label: "Get started",
          items: ["install", "switch", "features"],
        },
        {
          label: "Use it",
          items: ["dashboard", "import", "merge-duplicates", "update"],
        },
        {
          label: "Reference",
          items: [
            "environment-variables",
            "reverse-proxy",
            "build-from-source",
            {
              label: "Server API",
              link: `${repo}/blob/master/apps/server/README.md`,
            },
          ],
        },
        { label: "Help", items: ["troubleshooting"] },
      ],
    }),
  ],
});
