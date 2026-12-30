import { QuartzConfig } from "./quartz/cfg"
import * as Plugin from "./quartz/plugins"
import { Robots } from "./quartz/plugins/emitters/robots"
import { LlmsTxt } from "./quartz/plugins/emitters/llmstxt"
import { KatexAssets } from "./quartz/plugins/emitters/katexAssets"
import { Sitemap } from "./quartz/plugins/emitters/sitemap"
import { RSS } from "./quartz/plugins/emitters/rss"
import { OgImages } from "./quartz/plugins/emitters/ogImages"
import { SelfHostedLatex } from "./quartz/plugins/transformers/selfHostedLatex"
import { SelfHostedObsidianMarkdown } from "./quartz/plugins/transformers/selfHostedObsidianMarkdown"
import { YouTubeFacade } from "./quartz/plugins/transformers/youtubeFacade"

const name = "dawid.dev"
const author = "Dawid Ryłko"

/**
 * Quartz 4 Configuration
 *
 * See https://quartz.jzhao.xyz/configuration for more information.
 */
const config: QuartzConfig = {
  configuration: {
    pageTitle: `💻 ${name}`,
    pageTitleSuffix: ` - ${author}`,
    enableSPA: true,
    enablePopovers: true,
    analytics: null,
    locale: "en-US",
    baseUrl: name,
    ignorePatterns: ["private", "templates", ".obsidian"],
    defaultDateType: "modified",
    theme: {
      fontOrigin: "googleFonts",
      cdnCaching: false,
      typography: {
        header: "Schibsted Grotesk",
        body: "Source Sans Pro",
        code: "IBM Plex Mono",
      },
      colors: {
        lightMode: {
          light: "#faf8f8",
          lightgray: "#e5e5e5",
          gray: "#b8b8b8",
          darkgray: "#4e4e4e",
          dark: "#2b2b2b",
          secondary: "#284b63",
          tertiary: "#84a59d",
          highlight: "rgba(143, 159, 169, 0.15)",
          textHighlight: "#fff23688",
        },
        darkMode: {
          light: "#161618",
          lightgray: "#393639",
          gray: "#646464",
          darkgray: "#d4d4d4",
          dark: "#ebebec",
          secondary: "#7b97aa",
          tertiary: "#84a59d",
          highlight: "rgba(143, 159, 169, 0.15)",
          textHighlight: "#b3aa0288",
        },
      },
    },
  },
  plugins: {
    transformers: [
      Plugin.FrontMatter(),
      Plugin.CreatedModifiedDate({
        priority: ["frontmatter", "git", "filesystem"],
      }),
      Plugin.SyntaxHighlighting({
        theme: {
          light: "github-light",
          dark: "github-dark",
        },
        keepBackground: false,
      }),
      SelfHostedObsidianMarkdown({ enableInHtmlEmbed: false }),
      Plugin.GitHubFlavoredMarkdown(),
      YouTubeFacade(),
      Plugin.TableOfContents(),
      Plugin.CrawlLinks({ markdownLinkResolution: "shortest" }),
      Plugin.Description(),
      SelfHostedLatex({ renderEngine: "katex" }),
    ],
    filters: [Plugin.RemoveDrafts()],
    emitters: [
      Plugin.AliasRedirects(),
      Plugin.ComponentResources(),
      Plugin.ContentPage(),
      Plugin.FolderPage(),
      Plugin.TagPage(),
      Plugin.ContentIndex({
        // Owned Sitemap() and RSS() below emit those two files instead, so the
        // noindex pages can be left out of both. Upstream offers no per-page
        // filter for either. What stays here is static/contentIndex.json, which
        // keeps the full content set so site search and popovers still find the
        // legal pages.
        enableSiteMap: false,
        enableRSS: false,
      }),
      Sitemap(),
      RSS(),
      Plugin.Assets(),
      Plugin.Static(),
      Plugin.Favicon(),
      Plugin.NotFoundPage(),
      OgImages(),
      Plugin.CNAME(),
      Robots(),
      LlmsTxt(),
      KatexAssets(),
    ],
  },
}

export default config
