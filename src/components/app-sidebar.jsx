"use client";

import { ActivityIcon, LibraryIcon, LogOutIcon, SettingsIcon } from "lucide-react";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { authClient } from "@/lib/auth-client";

const FITNESS_LINKS = [
  { href: "/fitness/activities", label: "Activities", icon: ActivityIcon },
  { href: "/fitness/catalog", label: "Catalog", icon: LibraryIcon },
];

const SETTINGS_LINK = {
  href: "/settings",
  label: "Settings",
  icon: SettingsIcon,
};

function getInitials(name) {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((word) => [...word][0]?.toUpperCase()).join("");
}

function NavLink({ href, label, icon: Icon }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive}>
        <Link
          href={href}
          aria-current={isActive ? "page" : undefined}
          onClick={(event) => {
            // A clicked link would keep the focus and show its ring at the next key
            // press. Opening it with the keyboard (detail 0) keeps the focus.
            if (event.detail > 0) event.currentTarget.blur();
            setOpenMobile(false);
          }}
        >
          <Icon />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar({ userName }) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function signOut() {
    setIsSigningOut(true);
    try {
      const { error } = await authClient.signOut();
      if (error) {
        setIsSigningOut(false);
        toast.error("Could not sign out. Try again.");
        return;
      }
    } catch {
      // A lost connection rejects.
      setIsSigningOut(false);
      toast.error("The connection was lost, so you may still be signed in. Try again.");
      return;
    }
    router.replace("/login");
    router.refresh(); // Discards pages cached in the browser.
  }

  return (
    <Sidebar>
      <SidebarHeader>
        <Link
          href="/fitness/activities"
          className="flex items-center gap-2 rounded-md p-2 font-semibold tracking-tight text-sidebar-accent-foreground ring-sidebar-ring outline-hidden focus-visible:ring-2"
        >
          <Logo className="size-6" />
          Obelisk
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Fitness</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {FITNESS_LINKS.map((link) => (
                <NavLink key={link.href} {...link} />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <NavLink {...SETTINGS_LINK} />
        </SidebarMenu>
        <div className="flex items-center gap-2 border-t border-sidebar-border px-2 pt-2">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sidebar-accent text-xs font-medium text-sidebar-accent-foreground"
          >
            {getInitials(userName)}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm">{userName}</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="border-sidebar-border bg-transparent hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:border-sidebar-ring focus-visible:ring-sidebar-ring"
                aria-label="Log out"
                onClick={signOut}
                disabled={isSigningOut}
              >
                <LogOutIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Log out</TooltipContent>
          </Tooltip>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
