import { getDynamicFetchOptions, sanityFetch } from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";
import { queryFooterData } from "@workspace/sanity/query";
import type {
  QueryFooterDataResult,
  QueryGlobalSeoSettingsResult,
} from "@workspace/sanity/types";
import type { JSX } from "react";

import { FooterBottomBar } from "@/components/footer-bottom-bar";
import { FooterBrand } from "@/components/footer-brand";
import { FooterColumns } from "@/components/footer-columns";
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
