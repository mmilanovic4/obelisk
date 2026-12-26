import { notFound } from "next/navigation";

import { CatalogManager } from "@/features/fitness/catalog/catalog-manager";
import { CATALOG, isCatalogType } from "@/features/fitness/catalog/config";
import { listCatalogEntries } from "@/features/fitness/catalog/queries";
import { requireUser } from "@/lib/session";

export async function generateMetadata({ params }) {
  const { type } = await params;
  return { title: isCatalogType(type) ? CATALOG[type].label : undefined };
}

export default async function CatalogTypePage({ params }) {
  const user = await requireUser();
  const { type } = await params;
  if (!isCatalogType(type)) notFound();
  return (
    <CatalogManager
      key={type}
      type={type}
      entries={await listCatalogEntries(user.id, type)}
    />
  );
}
