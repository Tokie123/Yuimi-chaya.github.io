import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import expressiveCode from "astro-expressive-code";
import sitemap from "@astrojs/sitemap";
import icon from "astro-icon";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeExpressiveCode from "rehype-expressive-code";
import * as pagefind from "pagefind";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const publicDir = fileURLToPath(new URL("./public/", import.meta.url));

/**
 * Give article images intrinsic dimensions (to avoid layout shift) and defer
 * offscreen decoding. Dimensions are resolved from files in public/.
 */
function rehypeArticleImages() {
  const sizeCache = new Map();

  const readSize = async (src) => {
    if (!src || !src.startsWith("/") || src.startsWith("//")) return null;
    if (sizeCache.has(src)) return sizeCache.get(src);
    let size = null;
    const cleanPath = decodeURIComponent(src.split(/[?#]/)[0]);
    const filePath = path.resolve(publicDir, `.${cleanPath}`);
    if (filePath.startsWith(publicDir) && existsSync(filePath)) {
      try {
        const metadata = await sharp(filePath).metadata();
        if (metadata.width && metadata.height) {
          size = { width: metadata.width, height: metadata.height };
        }
      } catch {
        size = null;
      }
    }
    sizeCache.set(src, size);
    return size;
  };

  return async (tree) => {
    const tasks = [];
    const walk = (node) => {
      if (!node || typeof node !== "object") return;
      if (node.type === "element" && node.tagName === "img") {
        tasks.push(
          (async () => {
            const properties = (node.properties ??= {});
            const src = typeof properties.src === "string" ? properties.src : "";
            properties.loading ??= "lazy";
            properties.decoding ??= "async";
            if (!properties.width || !properties.height) {
              const size = await readSize(src);
              if (size) {
                properties.width = size.width;
                properties.height = size.height;
              }
            }
          })()
        );
      }
      if (Array.isArray(node.children)) node.children.forEach(walk);
    };
    walk(tree);
    await Promise.all(tasks);
  };
}

const expressiveCodeOptions = {
  themes: ["github-dark"],
  defaultProps: {
    wrap: true,
    overridesByLang: {
      "bash,sh,zsh,powershell,ps1,bat,cmd": {
        frame: "terminal"
      }
    }
  },
  frames: {
    showCopyToClipboardButton: true,
    removeCommentsWhenCopyingTerminalFrames: false
  },
  styleOverrides: {
    borderRadius: "8px",
    codeFontFamily: '"Cascadia Code", "Fira Code", Consolas, monospace',
    codeFontSize: "0.9rem",
    codeLineHeight: "1.72",
    codePaddingBlock: "1.1rem",
    codePaddingInline: "1.25rem",
    codeBackground: "#111827",
    uiFontFamily: '"Cascadia Code", "Fira Code", Consolas, monospace',
    frames: {
      frameBoxShadowCssValue: "0 18px 38px rgba(12, 18, 31, 0.28)",
      editorActiveTabBackground: "#111827",
      terminalTitlebarBackground: "#fdf5f0",
      terminalTitlebarForeground: "#31425f",
      inlineButtonBackground: "#ffffff",
      inlineButtonForeground: "#31425f",
      inlineButtonBorder: "#f7b7c8"
    }
  }
};

const pagefindIntegration = () => ({
  name: "yuimi-pagefind",
  hooks: {
    "astro:build:done": async ({ dir, logger }) => {
      const { index, errors } = await pagefind.createIndex({
        forceLanguage: "zh",
        includeCharacters: "_-:"
      });

      if (!index) {
        logger.warn(`Pagefind index was not created: ${errors.join(", ")}`);
        return;
      }

      const distDir = fileURLToPath(dir);
      const addResult = await index.addDirectory({
        path: distDir,
        glob: "**/*.html"
      });

      if (addResult.errors.length) {
        logger.warn(`Pagefind indexing warnings: ${addResult.errors.join(", ")}`);
      }

      const writeResult = await index.writeFiles({
        outputPath: fileURLToPath(new URL("./pagefind", dir))
      });

      if (writeResult.errors.length) {
        logger.warn(`Pagefind write warnings: ${writeResult.errors.join(", ")}`);
      } else {
        logger.info(`Pagefind indexed ${addResult.page_count} pages.`);
      }

      await pagefind.close();
    }
  }
});

export default defineConfig({
  site: "https://lyrain.cn",
  output: "static",
  // No route opts into Astro prefetch. Avoid a second module discovery round trip.
  prefetch: false,
  integrations: [
    expressiveCode(expressiveCodeOptions),
    sitemap({
      filter: (page) => !new URL(page).pathname.startsWith("/themes/")
    }),
    icon({
      include: {
        tabler: [
          "calendar-week",
          "route",
          "sort-descending",
          "list",
          "current-location",
          "history",
          "adjustments-horizontal",
          "user-circle",
          "dice-5",
          "flame",
          "star",
          "clock",
          "heart-off",
          "circle-check",
          "cloud",
          "home-heart",
          "book-2",
          "device-gamepad-2",
          "code",
          "user-heart",
          "search",
          "brand-github",
          "brand-bilibili",
          "sparkles",
          "heart",
          "device-gamepad",
          "movie",
          "pin",
          "terminal-2",
          "flower",
          "mood-smile",
          "chevron-down",
          "palette",
          "x",
          "arrow-up",
          "home",
          "archive",
          "arrow-left",
          "arrow-right",
          "link",
          "copy",
          "file-text",
          "player-play",
          "player-pause",
          "flask-2",
          "user-scan",
          "arrow-back-up",
          "activity-heartbeat",
          "refresh",
          "player-skip-forward",
          "arrow-down",
          "chevron-left",
          "chevron-right",
          "external-link",
          "blade",
          "blender",
          "chef-hat",
          "glass-full",
          "hand-finger",
          "hand-grab",
          "tools-kitchen-2",
          "trash",
          "magnet",
          "send",
          "upload",
          "file-zip",
          "bookmark",
          "mail"
        ],
        "simple-icons": [
          "unity",
          "blender",
          "unrealengine",
          "github",
          "bilibili",
          "steam",
          "thefinals"
        ]
      }
    }),
    pagefindIntegration()
  ],
  markdown: {
    syntaxHighlight: false,
    processor: unified({
      gfm: true,
      remarkPlugins: [remarkGfm],
      rehypePlugins: [
        rehypeSlug,
        rehypeArticleImages,
        [
          rehypeAutolinkHeadings,
          {
            behavior: "append",
            properties: {
              className: ["heading-anchor"],
              ariaLabel: "复制标题链接"
            },
            content: {
              type: "text",
              value: "#"
            }
          }
        ],
        [rehypeExpressiveCode, expressiveCodeOptions]
      ]
    })
  },
  devToolbar: {
    enabled: false
  }
});
