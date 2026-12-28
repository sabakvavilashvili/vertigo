import { z } from "zod";
import { aboutSection, contactSection, heroSection, navigation, projectsSection, servicesSection, site } from "@/content";

const text = z.string().max(10000);
const localized = z.object({ ka: text.refine((value) => value.trim().length > 0, "Georgian text is required."), en: text.refine((value) => value.trim().length > 0, "English text is required.") });
const imagePath = text.refine((value) => value.startsWith("/") && !value.startsWith("//") && !/[\\\x00-\x1f]/.test(value), "Use a local image path or upload an image.");
const link = text.refine((value) => value === "#" || /^https:\/\//i.test(value), "Use an HTTPS URL or #.");
const project = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
  name: localized, location: localized, category: localized,
  year: z.string().min(1).max(20),
  image: imagePath.refine(Boolean, "A cover image is required."),
  summary: localized, scope: localized, outcome: localized,
  gallery: z.array(imagePath).max(50)
});
const service = z.object({
  title: localized, description: localized.optional(), image: imagePath,
  details: z.array(localized).min(1).max(50), custom: z.boolean().optional()
});

export const contentSchema = z.object({
  projects: z.object({
    title: localized, scopeLabel: localized, outcomeLabel: localized,
    items: z.array(project).max(200).refine(
      (items) => new Set(items.map((item) => item.slug)).size === items.length,
      "Project slugs must be unique."
    )
  }),
  services: z.object({
    title: localized, contactButton: localized, items: z.array(service).max(100)
  }),
  copy: z.object({
    site: z.object({
      brand: text, title: localized, email: text, phone: text, whatsappUrl: link,
      location: localized, social: z.array(z.object({ label: text, href: link })).max(20)
    }),
    navigation: z.object(Object.fromEntries(
      Object.keys(navigation).map((key) => [key, localized])
    ) as { [K in keyof typeof navigation]: typeof localized }),
    hero: z.object({
      title: localized, description: localized, button: localized,
      slideshowLabel: localized, scrollLabel: localized,
      slides: z.array(z.object({ src: imagePath, alt: text })).min(1).max(20)
    }),
    about: z.object({
      title: localized, introduction: localized, approachTitle: localized,
      safetyTitle: localized, safetyDescription: localized,
      steps: z.array(z.object({ number: text, title: localized, description: localized })).max(20)
    }),
    contact: z.object({ title: localized, description: localized, button: localized })
  })
});

export type SiteContent = z.infer<typeof contentSchema>;
export type ContentSection = keyof SiteContent;
export const defaultContent: SiteContent = {
  projects: projectsSection,
  services: servicesSection,
  copy: { site, navigation, hero: heroSection, about: aboutSection, contact: contactSection }
};
