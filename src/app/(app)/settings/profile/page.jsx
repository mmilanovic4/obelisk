import { ProfileForm } from "@/features/profile/profile-form";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { firstName, lastName, email } = await requireUser();
  return <ProfileForm profile={{ firstName, lastName }} email={email} />;
}
