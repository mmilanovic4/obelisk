import { Logo } from "@/components/logo";
import { PageTitle } from "@/components/page-header";

export function AuthScreen({ children }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center p-6">
      <div className="flex w-full max-w-64 flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-3">
          <Logo className="size-14" />
          <PageTitle>Obelisk</PageTitle>
        </div>
        {children}
      </div>
    </main>
  );
}
