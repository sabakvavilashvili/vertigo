"use client";

import { createContext, useContext } from "react";
import type { SiteContent } from "@/lib/content-schema";

const ContentContext = createContext<SiteContent | null>(null);

export function ContentProvider({ content, children }: { content: SiteContent; children: React.ReactNode }) {
  return <ContentContext.Provider value={content}>{children}</ContentContext.Provider>;
}

export function useContent(): SiteContent {
  const content = useContext(ContentContext);
  if (!content) throw new Error("ContentProvider is missing.");
  return content;
}
