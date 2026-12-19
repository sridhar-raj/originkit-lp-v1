import type { MetadataRoute } from "next";

import { ownRobots, readSeoSite, sitemapPages, siteUrl } from "./_originkit/seo";

// OriginKit Builder manages this file: robots.txt lets every crawler in and, once the site has its address, points to
// the sitemap; or says what Site settings' robots.txt says. Written once by a static build.
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const site = readSeoSite();
  const base = siteUrl();
  const own = ownRobots(site);
  const automatic = base === undefined || sitemapPages(site).length === 0 ? [] : [`${base}/sitemap.xml`];
  if (own === undefined || own.rules.length === 0) {
    return { rules: { userAgent: "*", allow: "/" }, ...(automatic.length === 0 ? {} : { sitemap: automatic[0]! }) };
  }
  return {
    rules: own.rules.map(({ allow, disallow, ...rule }) => ({ ...rule, ...(allow.length === 0 ? {} : { allow }), ...(disallow.length === 0 ? {} : { disallow }) })),
    ...(own.sitemaps.length === 0 ? {} : { sitemap: own.sitemaps }),
    ...(own.host === undefined ? {} : { host: own.host }),
  };
}
