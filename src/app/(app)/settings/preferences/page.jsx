import { PreferencesForm } from "@/features/preferences/preferences-form";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Preferences" };

export default async function PreferencesPage() {
  const user = await requireUser();
  return <PreferencesForm preferences={await getPreferences(user.id)} />;
}
