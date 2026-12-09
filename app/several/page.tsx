import type { Metadata } from "next";
import { Several } from "@/components/several/several";

export const metadata: Metadata = { title: "Several films · Dive Deep" };

export default function SeveralPage() {
  return <Several />;
}
