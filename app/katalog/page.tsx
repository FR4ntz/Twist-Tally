import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog-view";

export const metadata: Metadata = { title: "Katalog hadiah | Twist & Tally" };

export default function KatalogPage() {
  return <CatalogView />;
}
