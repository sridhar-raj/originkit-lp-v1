import { readFileSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";
import type { ComponentType } from "react";
import { notFound } from "next/navigation";

import siteModule from "../../site.json";
import { ContentItemPage, ContentListPage, contentMetadata, contentParams, type ContentRoute, contentRoute } from "../_originkit/content";
import { KeepSection } from "../_originkit/section";
import { jsonLdScript, pageJsonLd, pageMetadata } from "../_originkit/seo";
import { sectionLoaders } from "../sections.generated";

// OriginKit Builder manages this file: it renders every page of site.json at its path ("/" is Home, "/about" a page
// called About; anything else is Next's 404), each section in a <div data-section-id data-section-slug> that the
// builder's preview finds sections by, with its anchor as id (its slug; "-2", "-3"… for a slug shown again on the
// page) for the nav's "#…" links. One route for all of them, reading site.json from disk on each request (the
// import keeps it in the module graph, so a change still refreshes the page): next dev can hand a request the copy of
// site.json it loaded before the builder's last write, and a page added while the preview runs would 404. A section that
// throws as it renders keeps what it last showed (app/_originkit/section.tsx) instead of taking the page down, and its
// module is loaded inside it, so one that fails as it loads (a top-level `window` in a server section) does too.
// The site's CMS (app/_originkit/content.tsx) has its pages here too: /<collection>/<item> for each item of a collection
// with an address, and /<collection> for its list when the site has no page there, between Home's header and footer.

/** `anchor`: the address a link to it uses (#showcase), when the slug (#wall-c-magnetic-letters) reads as code. */
type SectionInstance = { readonly id: string; readonly slug: string; readonly anchor?: string; readonly props: Record<string, unknown> };
type SitePage = {
  readonly id: string;
  readonly path: string;
  readonly title: string;
  readonly sections: ReadonlyArray<SectionInstance>;
  readonly description?: string;
  /** Left out of the published site (Layers' Hide page): the preview still shows it, a build doesn't. */
  readonly hidden?: boolean;
  /** The CMS collection whose item pages this hidden page is the design of (its sections read the item from the address). */
  readonly item?: string;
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
  const page = parts.length > 1 ? undefined : pages.find((each) => each.path === wanted);
  return { site, page: page?.hidden === true && process.env.NODE_ENV === "production" ? undefined : page };
};

// Each page of site.json for the static build that publishing runs (next dev still renders any path on request), but
// a hidden one: it's the builder's until it's shown; then the CMS's pages.
export function generateStaticParams(): Array<{ readonly page: ReadonlyArray<string> }> {
  const pages: ReadonlyArray<SitePage> = readSite().pages;
  return [
    ...pages.filter((page) => page.hidden !== true).map((page) => ({ page: page.path === "/" ? [] : [page.path.slice(1)] })),
    ...contentParams(pages.map((page) => page.path)),
  ];
}

/** The CMS's page at this address, when no page of site.json is there. */
const contentOf = async ({ params }: Props, site: Site, page: SitePage | undefined): Promise<ContentRoute | undefined> =>
  page === undefined ? contentRoute((await params).page ?? [], (site.pages as ReadonlyArray<SitePage>).map((each) => each.path)) : undefined;

// Each page's title, description, icon and, once the site has its address (a publish, an export of a published site),
// its canonical URL, Open Graph and Twitter card: app/_originkit/seo.ts.
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { site, page } = await pageOf(props);
  if (page !== undefined) return pageMetadata(site, page);
  const content = await contentOf(props, site, page);
  return content === undefined ? {} : contentMetadata(content);
}

// The site's own page may have put its sections in a <main> (or a wrapper) with a class or data-* attributes of its own:
// site-meta.json's "main", carried onto this <main>; a page laid out on its own has its own in "mains", by its path.
const mainAttributes = (at: string): Record<string, string> => {
  try {
    const { main, mains } = JSON.parse(readFileSync(path.join(process.cwd(), "site-meta.json"), "utf8")) as { main?: unknown; mains?: Record<string, unknown> };
    const read = mains?.[at] ?? main;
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

/** Home's header and footer sections (by their slug) around a CMS page, so it sits in the site like any other. */
const frameOf = (site: Site): { readonly top: ReadonlyArray<SectionInstance>; readonly bottom: ReadonlyArray<SectionInstance> } => {
  const home = (site.pages as ReadonlyArray<SitePage>).find((each) => each.path === "/")?.sections ?? [];
  const first = home[0];
  const last = home.at(-1);
  return {
    top: first !== undefined && /(^|-)(nav|navbar|navigation|header|menu)(-|$)/.test(first.slug) ? [first] : [],
    bottom: last !== undefined && last !== first && /(^|-)footer(-|$)/.test(last.slug) ? [last] : [],
  };
};

function FramedSection({ section }: { readonly section: SectionInstance }) {
  const load = sectionLoaders[section.slug];
  return (
    <div data-section-slug={section.slug}>
      {load !== undefined && (
        <KeepSection id={section.id}>
          <LoadSection load={load} />
        </KeepSection>
      )}
    </div>
  );
}

export default async function Page(props: Props) {
  const { site, page } = await pageOf(props);
  if (page === undefined) {
    const content = await contentOf(props, site, page);
    if (content === undefined) notFound();
    // An item page whose collection has a design page (a bring-in copies the builder's): drawn with its sections.
    const design = content.kind === "item" ? (site.pages as ReadonlyArray<SitePage>).find((each) => each.item === content.collection.slug) : undefined;
    if (design !== undefined && design.sections.length > 0) return sitePageView(site, design);
    const { top, bottom } = frameOf(site);
    return (
      <main className="min-h-screen">
        {top.map((section) => (
          <FramedSection key={section.id} section={section} />
        ))}
        {content.kind === "item" ? <ContentItemPage route={content} /> : <ContentListPage route={content} />}
        {bottom.map((section) => (
          <FramedSection key={section.id} section={section} />
        ))}
      </main>
    );
  }
  return sitePageView(site, page);
}

/** A page of site.json, its sections in order (an item page's design too, at each item's address): the same tree a page always had. */
function sitePageView(site: Site, page: SitePage) {
  const { class: mainClass, ...main } = mainAttributes(page.path);
  return (
    <main className={mainClass === undefined ? "min-h-screen" : `min-h-screen ${mainClass}`} {...main}>
      {pageJsonLd(site, page).map((data, index) => (
        // Structured data for search engines and AI answers (_originkit/seo.ts's pageJsonLd).
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }} />
      ))}
      {page.sections.length === 0 ? (
        // data-originkit-empty: the builder's first-build blueprint (app/_originkit/build.ts) hides it while it draws.
        <div data-originkit-empty="" className="flex min-h-screen flex-col items-center justify-center gap-2 px-6 text-center">
          <h1 className="font-ok-display text-2xl font-semibold">{page.path === "/" ? site.name : page.title}</h1>
          <p className="text-ok-muted">Add a section to start</p>
        </div>
      ) : (
        page.sections.map((section, index) => {
          const load = sectionLoaders[section.slug];
          const anchor = section.anchor ?? anchorsOf(page.sections.map((each) => each.slug))[index];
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
