import { llmsText, readSeoSite } from "../_originkit/seo";

// OriginKit Builder manages this file: /llms.txt (llmstxt.org), the site and its pages in Markdown for AI answers.
export const dynamic = "force-static";

export function GET() {
  return new Response(llmsText(readSeoSite()), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
