import { PageHeader } from "@/components/page-header";
import { TabNav } from "@/components/tab-nav";
import { CATALOG, CATALOG_TYPES } from "@/features/fitness/catalog/config";

export default function CatalogLayout({ children }) {
  return (
    <>
      <PageHeader title="Catalog" />
      <TabNav
        label="Catalog"
        tabs={CATALOG_TYPES.map((type) => ({
          href: `/fitness/catalog/${type}`,
          label: CATALOG[type].label,
        }))}
      />
      {children}
    </>
  );
}
