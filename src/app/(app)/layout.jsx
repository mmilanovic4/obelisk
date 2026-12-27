import { AppSidebar } from "@/components/app-sidebar";
import { Logo } from "@/components/logo";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { getPreferences } from "@/features/preferences/queries";
import { getCurrentUser, requireUser } from "@/lib/session";
import { getThemeColor } from "@/lib/theme-color";

/** The first letter of each name, without splitting characters such as emoji. */
const getInitials = (...names) =>
  names.map((name) => [...name][0]?.toUpperCase()).join("");

export async function generateViewport() {
  const user = await getCurrentUser();
  if (!user) return {}; // The layout redirects.
  const { theme } = await getPreferences(user.id);
  return { themeColor: getThemeColor(theme) };
}

export default async function AppLayout({ children }) {
  const user = await requireUser();
  const { theme } = await getPreferences(user.id);
  return (
    // globals.css reads the theme from here.
    <SidebarProvider
      data-theme={theme}
      style={{ "--sidebar-width": "calc(14rem + env(safe-area-inset-left))" }}
    >
      <AppSidebar
        userName={user.name}
        initials={getInitials(user.firstName, user.lastName)}
      />
      <SidebarInset className="min-w-0 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] max-md:pl-[env(safe-area-inset-left)]">
        {/* Sticky and opaque, so iOS does not blur it under the status bar. */}
        <div className="sticky top-0 z-20 flex h-[calc(3rem+env(safe-area-inset-top))] items-center gap-2 border-b bg-background px-3 pt-[env(safe-area-inset-top)] md:hidden">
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
