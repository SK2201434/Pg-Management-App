import type { Metadata } from "next";

import { PrivacyPolicy } from "@/components/legal/privacy-policy";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description: "What information HOSTELL collects, how it is used and shared, and the choices you have.",
  path: "/privacy",
});

export default function Privacy() {
  return <PrivacyPolicy />;
}
