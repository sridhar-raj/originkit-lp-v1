import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";
import type { ReactNode } from "react";

import { pageUrl, readSeoSite, siteUrl } from "./seo";

// OriginKit Builder manages this file: the site's CMS (content/<collection>.json, written by the builder from its
// Database view and an import from Framer, Webflow or another site builder's CMS). A collection with an address ("/case-study") has a page per item at
// /case-study/<item> and, when the site has no page of its own there, a list of its items at /case-study. Only
// published items are in the files, so a draft is never built. Sections read the same files with readContent().

export type ContentFieldType = "text" | "richText" | "number" | "checkbox" | "url" | "select" | "date" | "color" | "image" | "file" | "gallery" | "reference" | "references";
export type ContentField = { readonly key: string; readonly label: string; readonly type: ContentFieldType; readonly collection?: string };
export type ContentPicture = { readonly src: string; readonly alt?: string; readonly width?: number; readonly height?: number };
export type ContentEntry = { readonly slug: string; readonly data: Readonly<Record<string, unknown>> };
export type ContentCollection = {
  readonly slug: string;
  readonly name: string;
  /** Where its items are ("/case-study"), or null when they have no page each. */
  readonly path: string | null;
  readonly fields: ReadonlyArray<ContentField>;
  readonly items: ReadonlyArray<ContentEntry>;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PATH = /^\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Every collection in content/, read on each call (the builder rewrites them while next dev runs); a broken file is left out. */
export const readContent = (): ReadonlyArray<ContentCollection> => {
  const dir = path.join(process.cwd(), "content");
  let names: Array<string>;
  try {
    names = readdirSync(dir).filter((name) => name.endsWith(".json"));
  } catch {
    return [];
  }
  return names.toSorted().flatMap((name) => {
    try {
      const raw = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as unknown;
      if (!isRecord(raw) || typeof raw.slug !== "string" || !SLUG.test(raw.slug) || !Array.isArray(raw.items)) return [];
      return [
        {
          slug: raw.slug,
          name: typeof raw.name === "string" ? raw.name : raw.slug,
          path: typeof raw.path === "string" && PATH.test(raw.path) ? raw.path : null,
          fields: (Array.isArray(raw.fields) ? raw.fields : []).filter(
            (field): field is ContentField => isRecord(field) && typeof field.key === "string" && typeof field.type === "string",
          ),
          items: raw.items.filter((item): item is ContentEntry => isRecord(item) && typeof item.slug === "string" && SLUG.test(item.slug) && isRecord(item.data)),
        },
      ];
    } catch {
      return [];
    }
  });
};

/** One collection's items by its slug (for a section: `contentItems("case-study")`), none when it isn't there. */
export const contentItems = (slug: string): ReadonlyArray<ContentEntry> => readContent().find((each) => each.slug === slug)?.items ?? [];

export type ContentRoute =
  | { readonly kind: "item"; readonly collection: ContentCollection; readonly item: ContentEntry; readonly all: ReadonlyArray<ContentCollection> }
  | { readonly kind: "list"; readonly collection: ContentCollection };

/** What a path's parts are in the CMS: an item's page, a collection's list (when no page of the site is there), or nothing. */
export const contentRoute = (parts: ReadonlyArray<string>, pagePaths: ReadonlyArray<string>): ContentRoute | undefined => {
  if (parts.length === 0 || parts.length > 2) return undefined;
  const all = readContent();
  const collection = all.find((each) => each.path === `/${parts[0]}`);
  if (collection === undefined) return undefined;
  if (parts.length === 1) return pagePaths.includes(collection.path ?? "") ? undefined : { kind: "list", collection };
  const item = collection.items.find((each) => each.slug === parts[1]);
  return item === undefined ? undefined : { kind: "item", collection, item, all };
};

/** The static build's params for every item page and every list the site has no page of its own for. */
export const contentParams = (pagePaths: ReadonlyArray<string>): Array<{ readonly page: ReadonlyArray<string> }> =>
  readContent().flatMap((collection) => {
    if (collection.path === null) return [];
    const at = collection.path.slice(1);
    return [...(pagePaths.includes(collection.path) ? [] : [{ page: [at] }]), ...collection.items.map((item) => ({ page: [at, item.slug] }))];
  });

/** sitemap.xml's entries for the CMS: each item page and each list (none without the site's address). */
export const contentSitemap = (pagePaths: ReadonlyArray<string>): ReadonlyArray<string> => {
  const base = siteUrl();
  if (base === undefined || readSeoSite().settings?.noindex === true) return [];
  return contentParams(pagePaths).map(({ page }) => `${base}/${page.join("/")}`);
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const pictureOf = (value: unknown): ContentPicture | undefined => {
  if (!isRecord(value) || typeof value.src !== "string" || !/^(\/(?!\/)|https:\/\/)/.test(value.src)) return undefined;
  return {
    src: value.src,
    ...(typeof value.alt === "string" ? { alt: value.alt } : {}),
    ...(typeof value.width === "number" ? { width: value.width } : {}),
    ...(typeof value.height === "number" ? { height: value.height } : {}),
  };
};
const safeHref = (href: string) => /^(\/(?!\/)|https?:\/\/|mailto:|tel:|#)/i.test(href) && !/[\s"'<>`]/.test(href);

/** The item's title: its title or name field, else its first text field, else its address. */
export const itemTitle = (collection: ContentCollection, item: ContentEntry): string => {
  const named = collection.fields.find((field) => field.type === "text" && /^(title|name|heading)$/i.test(field.key));
  const first = collection.fields.find((field) => field.type === "text" && text(item.data[field.key]) !== "");
  return text(item.data[(named ?? first)?.key ?? ""]) || item.slug;
};
const titleKey = (collection: ContentCollection, item: ContentEntry) =>
  (
    collection.fields.find((field) => field.type === "text" && /^(title|name|heading)$/i.test(field.key)) ??
    collection.fields.find((field) => field.type === "text" && text(item.data[field.key]) !== "")
  )?.key;
const descriptionOf = (collection: ContentCollection, item: ContentEntry): string => {
  const field = collection.fields.find((each) => each.type === "text" && /(description|summary|excerpt|intro|subtitle)/i.test(each.key));
  return text(item.data[field?.key ?? ""]).slice(0, 300);
};
const coverOf = (collection: ContentCollection, item: ContentEntry): ContentPicture | undefined => {
  for (const field of collection.fields) if (field.type === "image") {
    const picture = pictureOf(item.data[field.key]);
    if (picture !== undefined) return picture;
  }
  return undefined;
};

/** An item page's title, description, picture and address for search engines and link previews. */
export const contentMetadata = (route: ContentRoute): Metadata => {
  const site = readSeoSite();
  const base = siteUrl();
  const at = route.kind === "item" ? `${route.collection.path}/${route.item.slug}` : (route.collection.path ?? "/");
  const title = route.kind === "item" ? itemTitle(route.collection, route.item) : route.collection.name;
  const description = route.kind === "item" ? descriptionOf(route.collection, route.item) : "";
  const cover = route.kind === "item" ? coverOf(route.collection, route.item) : undefined;
  const full = site.name === "" ? title : `${title} | ${site.name}`;
  return {
    title: full,
    ...(description === "" ? {} : { description }),
    ...(site.settings?.noindex === true ? { robots: { index: false, follow: true } } : {}),
    ...(base === undefined
      ? {}
      : {
          metadataBase: new URL(base),
          alternates: { canonical: pageUrl(base, { path: at }) },
          openGraph: {
            title: full,
            ...(description === "" ? {} : { description }),
            url: pageUrl(base, { path: at }),
            siteName: site.name,
            type: route.kind === "item" ? "article" : "website",
            ...(cover === undefined ? {} : { images: [{ url: cover.src, ...(cover.width === undefined ? {} : { width: cover.width, height: cover.height }) }] }),
          },
        }),
  };
};

// Rich text came in as HTML (the import's, escaped as it was made); it is cleaned again here, since an edit can change
// it: only these tags, only these attributes, links and pictures only to safe addresses.
const TAGS = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "em", "code", "pre", "br", "hr", "ul", "ol", "li", "blockquote", "a", "img", "table", "thead", "tbody", "tr", "th", "td", "figure", "figcaption", "span"]);
const VOID = new Set(["br", "hr", "img"]);
const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag)?.[1];
const escapeAttr = (value: string) => value.replace(/&(?!(?:amp|lt|gt|quot|#\d+);)/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
export const cleanHtml = (html: string): string =>
  html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<[^>]*>?/g, (tag) => {
      const match = /^<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b/.exec(tag);
      const name = match?.[2]?.toLowerCase() ?? "";
      if (match === null || !TAGS.has(name)) return "";
      if (match[1] === "/") return VOID.has(name) ? "" : `</${name}>`;
      if (name === "a") {
        const href = attr(tag, "href");
        return href !== undefined && safeHref(href) ? `<a href="${escapeAttr(href)}"${/^https?:/i.test(href) ? ' rel="noopener noreferrer"' : ""}>` : "<a>";
      }
      if (name === "img") {
        const src = attr(tag, "src");
        if (src === undefined || !/^(\/(?!\/)|https:\/\/)/.test(src) || /[\s"'<>`]/.test(src)) return "";
        const alt = attr(tag, "alt") ?? "";
        const size = ["width", "height"].map((key) => (/^\d{1,5}$/.test(attr(tag, key) ?? "") ? ` ${key}="${attr(tag, key)}"` : "")).join("");
        return `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}"${size} loading="lazy">`;
      }
      return `<${name}>`;
    });

const linkOf = (all: ReadonlyArray<ContentCollection>, collectionSlug: string | undefined, slug: string): { readonly href?: string; readonly label: string } => {
  const target = all.find((each) => each.slug === collectionSlug);
  const item = target?.items.find((each) => each.slug === slug);
  if (target === undefined || item === undefined) return { label: slug };
  return { ...(target.path === null ? {} : { href: `${target.path}/${item.slug}` }), label: itemTitle(target, item) };
};

function Picture({ picture, className }: { readonly picture: ContentPicture; readonly className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the site's own files, at their own size
    <img src={picture.src} alt={picture.alt ?? ""} width={picture.width} height={picture.height} loading="lazy" className={className} />
  );
}

function FieldValue({ field, value, all }: { readonly field: ContentField; readonly value: unknown; readonly all: ReadonlyArray<ContentCollection> }): ReactNode {
  switch (field.type) {
    case "richText":
      return typeof value === "string" ? <div className="ok-content-prose" dangerouslySetInnerHTML={{ __html: cleanHtml(value) }} /> : null;
    case "image": {
      const picture = pictureOf(value);
      return picture === undefined ? null : <Picture picture={picture} className="h-auto w-full rounded-ok" />;
    }
    case "gallery":
      return Array.isArray(value) ? (
        <div className="grid grid-cols-2 gap-4">
          {value.flatMap((each, index) => {
            const picture = pictureOf(each);
            return picture === undefined ? [] : [<Picture key={index} picture={picture} className="h-auto w-full rounded-ok" />];
          })}
        </div>
      ) : null;
    case "url":
    case "file": {
      const href = typeof value === "string" ? value : pictureOf(value)?.src;
      return href !== undefined && safeHref(href) ? (
        <a href={href} className="underline" {...(/^https?:/i.test(href) ? { rel: "noopener noreferrer" } : {})}>
          {field.type === "file" ? field.label : href}
        </a>
      ) : null;
    }
    case "checkbox":
      return value === true ? <p>{field.label}</p> : null;
    case "date": {
      const when = typeof value === "string" ? new Date(value) : undefined;
      return when === undefined || Number.isNaN(when.getTime()) ? null : <time dateTime={when.toISOString()}>{when.toLocaleDateString("en", { dateStyle: "long", timeZone: "UTC" })}</time>;
    }
    case "color":
      return null;
    case "reference":
    case "references": {
      const slugs = (Array.isArray(value) ? value : [value]).filter((each): each is string => typeof each === "string");
      if (slugs.length === 0) return null;
      return (
        <p className="flex flex-wrap gap-x-3">
          {slugs.map((slug) => {
            const link = linkOf(all, field.collection, slug);
            return link.href === undefined ? <span key={slug}>{link.label}</span> : <a key={slug} href={link.href} className="underline">{link.label}</a>;
          })}
        </p>
      );
    }
    default:
      return typeof value === "string" || typeof value === "number" ? <p>{String(value)}</p> : null;
  }
}

/** An item's own page: its title, its cover, then each of its fields in the collection's order, in the site's look. */
export function ContentItemPage({ route }: { readonly route: Extract<ContentRoute, { kind: "item" }> }) {
  const { collection, item, all } = route;
  const title = titleKey(collection, item);
  const cover = coverOf(collection, item);
  const coverKey = collection.fields.find((field) => field.type === "image" && pictureOf(item.data[field.key]) === cover)?.key;
  return (
    <article data-originkit-content={collection.slug} className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-16">
      {collection.path !== null && (
        <a href={collection.path} className="text-sm text-ok-muted">
          {collection.name}
        </a>
      )}
      <h1 className="font-ok-display text-4xl font-semibold">{itemTitle(collection, item)}</h1>
      {cover !== undefined && <Picture picture={cover} className="h-auto w-full rounded-ok" />}
      {collection.fields
        .filter((field) => field.key !== title && field.key !== coverKey)
        .map((field) => {
          const value = item.data[field.key];
          if (value === undefined || value === null || value === "") return null;
          return (
            <div key={field.key} data-field={field.key}>
              <FieldValue field={field} value={value} all={all} />
            </div>
          );
        })}
    </article>
  );
}

/** A collection's list page: each item's cover, title and description, linking to its page. */
export function ContentListPage({ route }: { readonly route: Extract<ContentRoute, { kind: "list" }> }) {
  const { collection } = route;
  return (
    <section data-originkit-content={collection.slug} className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-16">
      <h1 className="font-ok-display text-4xl font-semibold">{collection.name}</h1>
      <ul className="grid gap-8 sm:grid-cols-2">
        {collection.items.map((item) => {
          const cover = coverOf(collection, item);
          const description = descriptionOf(collection, item);
          return (
            <li key={item.slug}>
              <a href={`${collection.path}/${item.slug}`} className="flex flex-col gap-3">
                {cover !== undefined && <Picture picture={cover} className="aspect-[16/10] h-auto w-full rounded-ok object-cover" />}
                <span className="font-ok-display text-xl font-semibold">{itemTitle(collection, item)}</span>
                {description !== "" && <span className="text-ok-muted">{description}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
