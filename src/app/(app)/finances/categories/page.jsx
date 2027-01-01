import { PageHeader } from "@/components/page-header";
import { CategoryManager } from "@/features/finances/categories/category-manager";
import { listCategories } from "@/features/finances/categories/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Categories" />
      <CategoryManager categories={await listCategories(user.id)} />
    </>
  );
}
