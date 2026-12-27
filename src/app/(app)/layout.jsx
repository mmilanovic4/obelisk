import { AppSidebar } from "@/components/app-sidebar";
import { Logo } from "@/components/logo";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

/** The first letter of each name, without splitting characters such as emoji. */
const getInitials = (...names) =>
  names.map((name) => [...name][0]?.toUpperCase()).join("");

export default async function AppLayout({ children }) {
  const user = await requireUser();
  const { theme } = await getPreferences(user.id);
  return (
    // globals.css reads the theme from here.
    <SidebarProvider data-theme={theme}>
      <AppSidebar
        userName={user.name}
        initials={getInitials(user.firstName, user.lastName)}
      />
      <SidebarInset className="min-w-0">
        <div className="flex h-12 items-center gap-2 border-b px-3 md:hidden">
          <SidebarTrigger />
          <Logo className="size-5" />
          <span className="font-semibold">Obelisk</span>
        </div>
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-8">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
