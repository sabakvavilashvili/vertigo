import type { Metadata } from "next";
import "@/styles/globals.css";
import { LanguageProvider } from "@/components/providers/LanguageProvider";
import { ContentProvider } from "@/components/providers/ContentProvider";
import { SiteShell } from "@/components/layout/SiteShell";
import { readContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { copy: { site } } = await readContent();
  return {
  title: site.title.ka,
  description:
    "Professional rope access solutions for complex work in places conventional access cannot reach.",
  openGraph: {
    title: site.title.ka,
    description:
      "Professional rope access solutions for complex work in places conventional access cannot reach.",
    type: "website",
    url: "https://example.com"
  }
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const content = await readContent();
  return (
    <html lang="ka">
      <body>
        <ContentProvider content={content}>
          <LanguageProvider><SiteShell>{children}</SiteShell></LanguageProvider>
        </ContentProvider>
      </body>
    </html>
  );
}
