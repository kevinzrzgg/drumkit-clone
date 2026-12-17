import raw from "@/lib/site-config.json";
import type { SiteConfig } from "@/lib/site-config";

export const site = raw as unknown as SiteConfig;
