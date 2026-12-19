import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";

// OriginKit Builder manages this file: what search engines and AI answers read of the site, from site.json and
// site-meta.json, for the route's metadata and JSON-LD, robots.txt, sitemap.xml, llms.txt and the generated icon.
// Everything needing an absolute address waits for the site's URL, ORIGINKIT_SITE_URL, which a publish sets for its
// build (https://<name>.originkit.app) and an export writes to .env.production when the site was published; the preview has
// none, so it leaves those out.

export type SeoPage = {
  readonly id: string;
  readonly path: string;
  readonly title: string;
  readonly description?: string;
  /** Site settings: its own <title>, kept out of search engines, its own link preview picture. */
  readonly seoTitle?: string;
  readonly noindex?: boolean;
  readonly socialImage?: string;
  /** Site settings: what search results show when that isn't its description, and left out of the sitemap. */
  readonly seoDescription?: string;
  readonly sitemap?: boolean;
  /** Left out of the published site, or behind a password of its own: never listed for search engines or AI answers. */
  readonly hidden?: boolean;
  readonly private?: boolean;
};
/** Site settings (site.json's "settings"), each optional: absent, the default. */
export type SeoSettings = {
  readonly title?: string;
  readonly description?: string;
  readonly language?: string;
  /** Layout direction: false keeps a right-to-left language's layout left to right; true or absent, turned round. */
  readonly rtl?: boolean;
  readonly calmMotion?: boolean;
  readonly favicon?: string;
  readonly faviconDark?: string;
  readonly socialImage?: string;
  /** The whole site kept out of search engines. */
  readonly noindex?: boolean;
  /** The default title ("{page} – {site}") and description of a page without its own. */
  readonly sitemap?: boolean;
  readonly robots?: string;
  readonly llms?: boolean;
  readonly llmsText?: string;
  readonly structuredData?: string;
  readonly visits?: boolean;
  readonly googleTag?: string;
  readonly metaPixel?: string;
};
export type SeoSite = {
  readonly name: string;
  readonly tagline?: string;
  readonly settings?: SeoSettings;
  readonly pages: ReadonlyArray<SeoPage>;
};

const file = (name: string) => path.join(process.cwd(), name);
const readJson = (name: string): Record<string, unknown> => {
  try {
    const read = JSON.parse(readFileSync(file(name), "utf8")) as unknown;
    return typeof read === "object" && read !== null && !Array.isArray(read) ? (read as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};
const readText = (name: string) => {
  try {
    return readFileSync(file(name), "utf8");
  } catch {
    return "";
  }
};

const textOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** site.json, read from disk each time (the builder rewrites it while the preview runs). */
export const readSeoSite = (): SeoSite => {
  const site = readJson("site.json");
  return {
    name: typeof site.name === "string" ? site.name : "",
    ...(typeof site.tagline === "string" ? { tagline: site.tagline } : {}),
    ...(typeof site.settings === "object" && site.settings !== null && !Array.isArray(site.settings) ? { settings: site.settings as SeoSettings } : {}),
    pages: Array.isArray(site.pages) ? (site.pages as ReadonlyArray<SeoPage>) : [],
  };
};

/** The site's address (its origin, no trailing slash), or undefined when it has none: the preview, an unpublished export. */
export const siteUrl = (): string | undefined => {
  const raw = process.env.ORIGINKIT_SITE_URL?.trim() ?? "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : undefined;
  } catch {
    return undefined;
  }
};

/**
 * A page's absolute address on the site, in the one form the canonical, og:url, sitemap, llms.txt and JSON-LD all use:
 * no trailing slash (the static host serves /about as about.html, and Next writes Home's canonical as the bare origin).
 */
export const pageUrl = (base: string, page: Pick<SeoPage, "path">) => (page.path === "/" ? base : `${base}${page.path}`);

/**
 * A page's title (contracts' `pageHeadTitle`): its own when it has one; else the site's title (Site settings', else a
 * build's site-meta.json "title"), or its name and its tagline: Home's as it is, any other page's after the page's own.
 */
export const pageTitle = (site: SeoSite, page: SeoPage) => {
  const own = typeof page.seoTitle === "string" ? page.seoTitle.trim() : "";
  if (own !== "") return own;
  const built = readJson("site-meta.json").title;
  const siteTitle = typeof site.settings?.title === "string" ? site.settings.title.trim() : "";
  // A build's own <title> (site-meta.json's "title") until Site settings give one.
  const fallback = siteTitle !== "" ? siteTitle : typeof built === "string" ? built.trim() : "";
  if (page.path !== "/") return `${page.title} – ${fallback === "" ? site.name : nameInTitle(fallback, site.name)}`;
  if (fallback !== "") return fallback;
  const tagline = site.tagline?.trim() ?? "";
  return tagline === "" ? site.name : `${site.name} — ${tagline}`;
};

/** The site's name as its title says it (contracts' `nameInTitle`): the part that is its name, else the first. */
const nameInTitle = (title: string, name: string) => {
  const parts = title.split(/\s+[-|–—·]\s+/).flatMap((part) => (part.trim() === "" ? [] : [part.trim()]));
  return parts.find((part) => part.toLowerCase() === name.trim().toLowerCase()) ?? parts[0] ?? name;
};

/** What every page without words of its own is described as: Site settings' description, a build's, the tagline. */
const siteDescription = (site: SeoSite) => {
  const meta = readJson("site-meta.json").meta as { description?: unknown } | undefined;
  return textOf(site.settings?.description) || textOf(meta?.description) || textOf(site.tagline);
};

/** What search results show under a page's title: its meta description, else its own, else the site's ("" when none). */
export const pageDescription = (site: SeoSite, page: SeoPage) => textOf(page.seoDescription) || textOf(page.description) || siteDescription(site);

/** What a page says of itself in link previews, llms.txt and its structured data: its own description first. */
export const sharedDescription = (site: SeoSite, page: SeoPage) => textOf(page.description) || textOf(page.seoDescription) || siteDescription(site);

/** A picture the settings name ("/meta/favicon-1a2b3c4d.png") when public/ has it: a plain address, never out of public/. */
export const publicFile = (address: unknown): string | undefined =>
  typeof address === "string" && /^\/[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(address) && !address.includes("..") && existsSync(file(`public${address}`))
    ? address
    : undefined;

const PICTURE_TYPES: Readonly<Record<string, string>> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  ico: "image/x-icon",
  svg: "image/svg+xml",
};
const typeOf = (address: string) => PICTURE_TYPES[address.split(".").pop()?.toLowerCase() ?? ""];

/** The site's mark: its own public/icon.svg when Claude drew one, else the builder's, made from its initial and accent. */
export const iconPath = () => (existsSync(file("public/icon.svg")) ? "/icon.svg" : "/originkit-icon.svg");

/**
 * The browser tab's icons: the settings' favicon, else the site's mark; with a dark one too, each for its scheme (a
 * browser in dark mode shows the dark one).
 */
const iconOf = (url: string, media?: string) => {
  const type = typeOf(url);
  return { url, ...(type === undefined ? {} : { type }), ...(media === undefined ? {} : { media }) };
};

export const siteIcons = (site: SeoSite) => {
  const light = publicFile(site.settings?.favicon) ?? iconPath();
  const dark = publicFile(site.settings?.faviconDark);
  return dark === undefined ? [iconOf(light)] : [iconOf(light, "(prefers-color-scheme: light)"), iconOf(dark, "(prefers-color-scheme: dark)")];
};

/** The site's apple-touch-icon (180×180 PNG): its own, or the one a publish drew from its icon; none in the preview. */
export const touchIconPath = () => (existsSync(file("public/apple-touch-icon.png")) ? "/apple-touch-icon.png" : undefined);

/**
 * The link preview's picture, 1200×630: the page's own (Site settings), else the site's, else the site's own
 * public/og.png or og.jpg (a publish captures og.jpg).
 */
export const ogImagePath = (site?: SeoSite, page?: SeoPage) =>
  publicFile(page?.socialImage) ??
  publicFile(site?.settings?.socialImage) ??
  ["og.png", "og.jpg"].map((name) => `/${name}`).find((name) => existsSync(file(`public${name}`)));

const LANGUAGE_TAG = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/;

/** The site's language: Site settings', else site-meta.json's html.lang, "en" when neither says one. */
export const siteLanguage = () => {
  const own = readSeoSite().settings?.language;
  if (typeof own === "string" && LANGUAGE_TAG.test(own)) return own;
  const html = readJson("site-meta.json").html as { lang?: unknown } | undefined;
  return typeof html?.lang === "string" && LANGUAGE_TAG.test(html.lang) ? html.lang : "en";
};

/**
 * Right to left only for a language written that way (Arabic, Hebrew, Persian, Urdu…), unless Site settings' Layout
 * direction is off (`rtl: false`); a left-to-right language is never turned round, as Framer's Reverse layout.
 */
export const siteDirection = (): "rtl" | undefined => {
  if (readSeoSite().settings?.rtl === false) return undefined;
  return ["ar", "he", "fa", "ur", "ps", "sd", "ug", "yi", "dv", "ckb"].includes(siteLanguage().split("-")[0]!.toLowerCase()) ? "rtl" : undefined;
};

/** Site settings' Accessibility: CSS animations and transitions stop for a visitor whose device asks for reduced motion. */
export const calmMotion = () => readSeoSite().settings?.calmMotion === true;

/** What calm motion puts in every page's head. */
export const CALM_MOTION_CSS =
  "@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:0.01ms!important;animation-iteration-count:1!important;animation-delay:0s!important;transition-duration:0.01ms!important;transition-delay:0s!important;scroll-behavior:auto!important}}";

/** Whether a page is kept out of search engines: Site settings' Search engines, its own or the whole site's. */
export const isHidden = (site: SeoSite, page: SeoPage) => site.settings?.noindex === true || page.noindex === true;

/** The pages search engines are told about: every page not kept out of them, published and open to everyone. */
export const indexedPages = (site: SeoSite) => site.pages.filter((page) => !isHidden(site, page) && page.hidden !== true && page.private !== true);

/** The pages the sitemap lists: those, but for the ones left out of it; none with the sitemap off. */
export const sitemapPages = (site: SeoSite) => (site.settings?.sitemap === false ? [] : indexedPages(site).filter((page) => page.sitemap !== false));

/**
 * When the site last changed, for the sitemap: what a publish says (ORIGINKIT_SITE_UPDATED, the date its content was
 * first published, so an unchanged site's sitemap stays byte for byte the same), else when site.json last changed.
 */
export const siteChanged = () => {
  const published = new Date(process.env.ORIGINKIT_SITE_UPDATED ?? "");
  if (!Number.isNaN(published.getTime())) return published;
  try {
    return statSync(file("site.json")).mtime;
  } catch {
    return new Date();
  }
};

/** A page's metadata: title and description, then, with the site's address, its canonical URL, Open Graph and Twitter card. */
export const pageMetadata = (site: SeoSite, page: SeoPage): Metadata => {
  const title = pageTitle(site, page);
  const description = pageDescription(site, page);
  const base = siteUrl();
  const image = ogImagePath(site, page);
  const touch = touchIconPath();
  const images = image === undefined ? undefined : [{ url: image, width: 1200, height: 630, alt: site.name }];
  const preview = sharedDescription(site, page);
  const shared = { title, ...(preview === "" ? {} : { description: preview }) };
  return {
    title,
    ...(description === "" ? {} : { description }),
    ...(isHidden(site, page) ? { robots: { index: false, follow: true } } : {}),
    icons: {
      icon: siteIcons(site),
      ...(touch === undefined ? {} : { apple: [{ url: touch, sizes: "180x180", type: "image/png" }] }),
    },
    ...(base === undefined
      ? {}
      : {
          metadataBase: new URL(base),
          alternates: { canonical: pageUrl(base, page) },
          openGraph: {
            ...shared,
            url: pageUrl(base, page),
            siteName: site.name,
            type: "website",
            locale: siteLanguage().replace("-", "_"),
            ...(images === undefined ? {} : { images }),
          },
          twitter: { card: images === undefined ? "summary" : "summary_large_image", ...shared, ...(images === undefined ? {} : { images }) },
        }),
  };
};

/** Site settings' own structured data for Home: the objects its JSON holds, each with an "@type" (or an "@graph" of them). */
const settingsJsonLd = (site: SeoSite): ReadonlyArray<Record<string, unknown>> => {
  try {
    const text = textOf(site.settings?.structuredData).replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "");
    const read = JSON.parse(text === "" ? "[]" : text) as unknown;
    return (Array.isArray(read) ? (read as ReadonlyArray<unknown>) : [read]).filter(
      (each): each is Record<string, unknown> => typeof each === "object" && each !== null && !Array.isArray(each) && ("@type" in each || "@graph" in each),
    );
  } catch {
    return [];
  }
};

/**
 * The page's JSON-LD: on Home the site as a WebSite and its owner as an Organization (name, address, logo, description)
 * and what Site settings add, then whatever site-meta.json's "jsonLd" holds for this page's path (Claude's: a LocalBusiness with its hours, a
 * FAQPage, a Product), each an object with an "@type".
 */
export const pageJsonLd = (site: SeoSite, page: SeoPage): ReadonlyArray<Record<string, unknown>> => {
  const base = siteUrl();
  const description = sharedDescription(site, page);
  const own = (readJson("site-meta.json").jsonLd ?? {}) as Record<string, unknown>;
  const extra = (Array.isArray(own[page.path]) ? (own[page.path] as ReadonlyArray<unknown>) : []).filter(
    (each): each is Record<string, unknown> => typeof each === "object" && each !== null && !Array.isArray(each) && "@type" in each,
  );
  const at = base === undefined ? {} : { url: pageUrl(base, { path: "/" }) };
  const home =
    page.path !== "/"
      ? []
      : [
          { "@context": "https://schema.org", "@type": "WebSite", name: site.name, ...at, ...(description === "" ? {} : { description }) },
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: site.name,
            ...at,
            ...(base === undefined ? {} : { logo: `${base}${iconPath()}` }),
            ...(description === "" ? {} : { description }),
          },
        ];
  return [...home, ...[...(page.path === "/" ? settingsJsonLd(site) : []), ...extra].map((each) => ({ "@context": "https://schema.org", ...each }))];
};

/** JSON for a <script type="application/ld+json">: "<" escaped, so no value can close the script. */
export const jsonLdScript = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

/**
 * llms.txt (llmstxt.org): Site settings' own words, else the site's name, what it is, and each page with its address and
 * description, in Markdown. Turned off, it's empty (and a publish leaves the file out).
 */
export const llmsText = (site: SeoSite) => {
  if (site.settings?.llms === false) return "";
  const own = textOf(site.settings?.llmsText);
  if (own !== "") return `${own}\n`;
  const base = siteUrl() ?? "";
  const home = site.pages.find((page) => page.path === "/");
  const summary = home === undefined ? site.tagline?.trim() ?? "" : sharedDescription(site, home);
  return [
    `# ${site.name}`,
    ...(summary === "" ? [] : ["", `> ${summary}`]),
    "",
    "## Pages",
    "",
    ...indexedPages(site).map((page) => {
      const description = sharedDescription(site, page);
      return `- [${page.title}](${base === "" ? page.path : pageUrl(base, page)})${description === "" ? "" : `: ${description}`}`;
    }),
    "",
  ].join("\n");
};

/** Site settings' robots.txt: its groups of rules, its sitemaps and host, as Next writes them. Undefined when it has none. */
export const ownRobots = (site: SeoSite) => {
  const text = textOf(site.settings?.robots);
  if (text === "") return undefined;
  type Rule = { userAgent: Array<string>; allow: Array<string>; disallow: Array<string>; crawlDelay?: number };
  const rules: Array<Rule> = [];
  const sitemaps: Array<string> = [];
  let host: string | undefined;
  let naming = false;
  for (const line of text.split(/\r?\n/)) {
    const match = /^(user-agent|allow|disallow|crawl-delay|sitemap|host)\s*:\s*(.*)$/i.exec(line.replace(/#.*$/, "").trim());
    if (match === null) continue;
    const [name, value] = [match[1]!.toLowerCase(), match[2]!.trim()];
    if (name === "sitemap") sitemaps.push(value);
    else if (name === "host") host = value;
    else if (name === "user-agent") {
      // Several agents one after another share the rules that follow.
      if (naming) rules.at(-1)!.userAgent.push(value);
      else rules.push({ userAgent: [value], allow: [], disallow: [] });
      naming = true;
    } else {
      naming = false;
      const rule = rules.at(-1);
      if (rule === undefined) continue;
      if (name === "allow") rule.allow.push(value);
      else if (name === "disallow") rule.disallow.push(value);
      else if (Number.isFinite(Number(value))) rule.crawlDelay = Number(value);
    }
  }
  return { rules, sitemaps, host };
};

/** Site settings' Google tag and Meta Pixel, each only when it's an ID of theirs: nothing else is ever written into a script. */
export const googleTag = (site: SeoSite) => (/^((G|GT|AW)-[A-Z0-9]{4,20}|GTM-[A-Z0-9]{4,20})$/.test(textOf(site.settings?.googleTag)) ? textOf(site.settings?.googleTag) : undefined);
export const metaPixel = (site: SeoSite) => (/^\d{8,20}$/.test(textOf(site.settings?.metaPixel)) ? textOf(site.settings?.metaPixel) : undefined);

const SAFE_COLOR = /^(#[0-9a-fA-F]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\([0-9a-zA-Z.,%\s/+-]+\))$/;

/** The site's accent: a colour variable app/site.css names accent, brand or primary, else the legacy theme's, else ink. */
export const accentColor = () => {
  for (const css of [readText("app/site.css"), readText("app/theme.css")]) {
    for (const match of css.matchAll(/--[\w-]*(?:accent|brand|primary)[\w-]*\s*:\s*([^;}{]+)[;}]/gi)) {
      const value = match[1]!.trim();
      if (SAFE_COLOR.test(value) && !/foreground|text|contrast/i.test(match[0].split(":")[0]!)) return value;
    }
  }
  return "#18181b";
};

/** Dark text on a light hex accent, white otherwise. */
const inkOn = (color: string) => {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1];
  if (hex === undefined) return "#ffffff";
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.6 ? "#111111" : "#ffffff";
};

const escapeXml = (text: string) => text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The builder's icon for a site without its own mark: its initial on its accent, a rounded square. */
export const iconSvg = (site: SeoSite) => {
  const initial = escapeXml([...(site.name.trim() || "•")][0]!.toUpperCase());
  const accent = accentColor();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${accent}"/><text x="32" y="32" dy=".35em" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Helvetica,Arial,sans-serif" font-size="36" font-weight="700" fill="${inkOn(accent)}">${initial}</text></svg>`;
};
