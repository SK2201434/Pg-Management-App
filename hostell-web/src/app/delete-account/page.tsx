import type { Metadata } from "next";

import { DeleteAccountInfo } from "@/components/legal/delete-account";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Delete your account",
  description: "How to delete your HOSTELL account in the app, or request deletion by email, and what happens to your data.",
  path: "/delete-account",
});

export default function DeleteAccount() {
  return <DeleteAccountInfo />;
}
