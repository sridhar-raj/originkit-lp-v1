import { iconSvg, readSeoSite } from "../_originkit/seo";

// OriginKit Builder manages this file: the site's icon when it has none of its own (public/icon.svg), its initial on
// its accent colour.
export const dynamic = "force-static";

export function GET() {
  return new Response(iconSvg(readSeoSite()), { headers: { "content-type": "image/svg+xml" } });
}
