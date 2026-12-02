import { getDynamicFetchOptions, sanityFetch } from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";
import { queryFooterData } from "@workspace/sanity/query";
import type {
  QueryFooterDataResult,
  QueryGlobalSeoSettingsResult,
} from "@workspace/sanity/types";
import Link from "next/link";
import type { JSX } from "react";

import { FooterBottomBar } from "@/components/footer-bottom-bar";
import { FooterBrand } from "@/components/footer-brand";
import { FooterMark, FooterTopBar } from "@/components/footer-decor";
import { getGlobalSettings } from "@/lib/navigation";

interface FooterProps {
  data: NonNullable<QueryFooterDataResult>;
  settingsData: NonNullable<QueryGlobalSeoSettingsResult>;
}

export async function DynamicFooter(): Promise<JSX.Element> {
  const { perspective, stega } = await getDynamicFetchOptions();

  return <CachedFooter perspective={perspective} stega={stega} />;
}

export async function CachedFooter({
  perspective,
  stega,
}: DynamicFetchOptions): Promise<JSX.Element | null> {
  "use cache";

  const [response, settingsData] = await Promise.all([
    sanityFetch({ query: queryFooterData, perspective, stega }),
    getGlobalSettings({ perspective, stega }),
  ]);

  if (!(response.data && settingsData)) {
    return null;
  }

  return <Footer data={response.data} settingsData={settingsData} />;
}

/** The link columns, each a title over its links. */
function FooterColumns({
  columns,
}: Readonly<{ columns: NonNullable<FooterProps["data"]["columns"]> }>) {
  return (
    <div className="grid w-full grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4 sm:gap-14 lg:w-auto">
      {columns.map((column) => (
        <div key={column._key}>
          <h3 className="mb-2 font-mono text-sm font-light tracking-[0.28px] text-accent-green-foreground/60 uppercase">
            {column.title}
          </h3>
          {column.links && column.links.length > 0 && (
            <ul className="space-y-1 text-sm leading-6 text-accent-green-foreground">
              {column.links.map((link) => (
                <li key={link._key}>
                  <Link
                    className="link-underline focus-ring rounded-sm outline-accent-green-foreground! after:-bottom-0.5! after:transition-none!"
                    href={link.href || "#"}
                    rel={
                      link.openInNewTab === true
                        ? "noopener noreferrer"
                        : undefined
                    }
                    target={link.openInNewTab === true ? "_blank" : undefined}
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function Footer({ data, settingsData }: Readonly<FooterProps>) {
  const { subtitle, columns, copyright, credits } = data;
  const { siteTitle } = settingsData;
  // oxlint-disable-next-line react/purity -- a server component rendered once per `"use cache"` entry in CachedFooter; it never re-renders on the client
  const year = new Date().getFullYear();

  return (
    <>
      <FooterTopBar />
      <footer className="relative flex flex-col border-t border-accent-green-foreground/10 bg-accent-green text-accent-green-foreground max-sm:min-h-[calc(100lvh+3rem)] sm:min-h-0 sm:flex-1">
        <div className="container flex flex-col items-start gap-10 pt-12 text-start lg:flex-row lg:items-start lg:justify-between">
          <FooterBrand settingsData={settingsData} subtitle={subtitle} />
          {Array.isArray(columns) && columns.length > 0 && (
            <FooterColumns columns={columns} />
          )}
        </div>
        <FooterBottomBar
          copyright={copyright}
          credits={credits}
          siteTitle={siteTitle}
          year={year}
        />
        <FooterMark />
      </footer>
    </>
  );
}
