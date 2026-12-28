"use client";

import Image from "next/image";
import { useContent } from "@/components/providers/ContentProvider";

export function BrandMark() {
  const { copy: { site } } = useContent();
  return (
    <>
      <Image className="wordmark__image" src="/images/brand/vertigo-mark.png" alt="" width={184} height={363} />
      <span>{site.brand}</span>
    </>
  );
}
