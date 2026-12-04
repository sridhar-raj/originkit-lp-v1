import { readFileSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";
import type { ComponentType } from "react";
import { notFound } from "next/navigation";

import siteModule from "../../site.json";
import { KeepSection } from "../originkit-section";
import { jsonLdScript, pageJsonLd, pageMetadata } from "../originkit-seo";
import { sectionLoaders } from "../sections.generated";

// OriginKit Builder manages this file: it renders every page of site.json at its path ("/" is Home, "/about" a page
// called About; anything else is Next's 404), each section in a <div data-section-id data-section-slug> that the
// builder's preview finds sections by, with its anchor as id (its slug; "-2", "-3"… for a slug shown again on the
// page) for the nav's "#…" links. One route for all of them, reading site.json from disk on each request (the
// import keeps it in the module graph, so a change still refreshes the page): next dev can hand a request the copy of
// site.json it loaded before the builder's last write, and a page added while the preview runs would 404. A section that
// throws as it renders keeps what it last showed (app/originkit-section.tsx) instead of taking the page down, and its
// module is loaded inside it, so one that fails as it loads (a top-level `window` in a server section) does too.

type SectionInstance = { readonly id: string; readonly slug: string; readonly props: Record<string, unknown> };
type SitePage = {
  readonly id: string;
  readonly path: string;
  readonly title: string;
  readonly sections: ReadonlyArray<SectionInstance>;
  readonly description?: string;
};
type Props = { readonly params: Promise<{ readonly page?: ReadonlyArray<string> }> };

type Site = typeof siteModule & { readonly tagline?: string };

const readSite = (): Site => {
  try {
    return JSON.parse(readFileSync(path.join(process.cwd(), "site.json"), "utf8")) as Site;
  } catch {
    return siteModule;
  }
};

const pageOf = async ({ params }: Props): Promise<{ readonly site: Site; readonly page: SitePage | undefined }> => {
  const site = readSite();
  const pages: ReadonlyArray<SitePage> = site.pages;
  const parts = (await params).page ?? [];
  const wanted = `/${parts[0] ?? ""}`;
  return { site, page: parts.length > 1 ? undefined : pages.find((page) => page.path === wanted) };
};

// Each page of site.json for the static build that publishing runs (next dev still renders any path on request).
export function generateStaticParams(): Array<{ readonly page: ReadonlyArray<string> }> {
  const pages: ReadonlyArray<SitePage> = readSite().pages;
  return pages.map((page) => ({ page: page.path === "/" ? [] : [page.path.slice(1)] }));
}

// Each page's title, description, icon and, once the site has its address (a publish, an export of a published site),
// its canonical URL, Open Graph and Twitter card: app/originkit-seo.ts.
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { site, page } = await pageOf(props);
  return page === undefined ? {} : pageMetadata(site, page);
}

// The site's own page may have put its sections in a <main> (or a wrapper) with a class or data-* attributes of its own:
// site-meta.json's "main", carried onto this <main>.
const mainAttributes = (): Record<string, string> => {
  try {
    const read = (JSON.parse(readFileSync(path.join(process.cwd(), "site-meta.json"), "utf8")) as { main?: unknown }).main;
    return Object.fromEntries(
      Object.entries(typeof read === "object" && read !== null ? read : {}).filter(
        (entry): entry is [string, string] => (entry[0] === "class" || /^data-[a-z0-9_.-]+$/.test(entry[0])) && typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
};

/** Each section's anchor: its slug, numbered from 2 when the page shows it again (contracts' `sectionAnchors`). */
const anchorsOf = (slugs: ReadonlyArray<string>): ReadonlyArray<string> => {
  const seen = new Map<string, number>();
  return slugs.map((slug) => {
    const count = (seen.get(slug) ?? 0) + 1;
    seen.set(slug, count);
    return count === 1 ? slug : `${slug}-${count}`;
  });
};

/** A section's module, loaded inside its KeepSection: a module that throws as it loads is the section's error. */
async function LoadSection({ load }: { readonly load: () => Promise<{ readonly default: ComponentType }> }) {
  const { default: Section } = await load();
  return <Section />;
}

export default async function Page(props: Props) {
  const { site, page } = await pageOf(props);
  if (page === undefined) notFound();
  const { class: mainClass, ...main } = mainAttributes();
  return (
    <main className={mainClass === undefined ? "min-h-screen" : `min-h-screen ${mainClass}`} {...main}>
      {pageJsonLd(site, page).map((data, index) => (
        // Structured data for search engines and AI answers (originkit-seo.ts's pageJsonLd).
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }} />
      ))}
      {page.sections.length === 0 ? (
        // data-originkit-empty: the builder's first-build blueprint (app/originkit-build.ts) hides it while it draws.
        <div data-originkit-empty="" className="flex min-h-screen flex-col items-center justify-center gap-2 px-6 text-center">
          <h1 className="font-ok-display text-2xl font-semibold">{page.path === "/" ? site.name : page.title}</h1>
          <p className="text-ok-muted">Add a section to start</p>
        </div>
      ) : (
        page.sections.map((section, index) => {
          const load = sectionLoaders[section.slug];
          const anchor = anchorsOf(page.sections.map((each) => each.slug))[index];
          return (
            // scroll-mt: a sticky header doesn't cover the top of the section a nav link lands on.
            <div key={section.id} id={anchor} className="scroll-mt-24" data-section-id={section.id} data-section-slug={section.slug}>
              {load !== undefined && (
                <KeepSection id={section.id}>
                  <LoadSection load={load} />
                </KeepSection>
              )}
            </div>
          );
        })
      )}
    </main>
  );
}
