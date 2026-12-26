import { PageHeader } from "@/components/page-header";
import { TabNav } from "@/components/tab-nav";

export default function SettingsLayout({ children }) {
  return (
    <>
      <PageHeader title="Settings" />
      <TabNav
        label="Settings"
        tabs={[
          { href: "/settings/preferences", label: "Preferences" },
          { href: "/settings/security", label: "Security" },
        ]}
      />
      {children}
    </>
  );
}
