import { SITE_HOME } from "@/lib/site-home";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function HomePage() {
  redirect(SITE_HOME.href);
}
