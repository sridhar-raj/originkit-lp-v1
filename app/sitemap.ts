import type { MetadataRoute } from "next";

import { contentSitemap } from "./_originkit/content";
import { pageUrl, readSeoSite, siteChanged, sitemapPages, siteUrl } from "./_originkit/seo";

// OriginKit Builder manages this file: sitemap.xml lists every page of site.json not kept out of search engines
// or of the sitemap (Site settings), Home first, each changed when site.json last did, then the CMS's pages (app/_originkit/content.tsx). Absolute addresses only, so without the site's address (the preview) it lists none.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  if (base === undefined) return [];
  const lastModified = siteChanged();
  const site = readSeoSite();
  if (site.settings?.sitemap === false) return [];
  return [
    ...sitemapPages(site).map((page) => ({ url: pageUrl(base, page), lastModified, priority: page.path === "/" ? 1 : 0.8 })),
    ...contentSitemap(site.pages.map((page) => page.path)).map((url) => ({ url, lastModified, priority: 0.6 })),
  ];
}
