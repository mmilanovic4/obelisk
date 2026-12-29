"use client";

import { FingerprintIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { startSetup } from "@/features/security/actions";
import { callPasskey } from "@/features/security/call-passkey";
import { describePasskeyError } from "@/features/security/passkey-error";
import { authClient } from "@/lib/auth-client";
import { HOME_PATH } from "@/lib/href";

/**
 * The token travels in the URL fragment, which browsers never send in requests,
 * and is exchanged here for an HTTP-only cookie. Returns the next status.
 */
const exchangeToken = () =>
  startSetup(window.location.hash.slice(1)).then(
    (isValid) => (isValid ? "ready" : "invalid"),
    () => "unreachable",
  );

export function SetupPasskey() {
  const router = useRouter();
  const [status, setStatus] = useState("checking");
  const [error, setError] = useState(null);

  useEffect(() => {
    let isCurrent = true;
    void exchangeToken().then((next) => {
      if (isCurrent) setStatus(next);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  async function checkAgain() {
    setStatus("checking");
    setStatus(await exchangeToken());
  }

  async function register() {
    setStatus("pending");
    setError(null);
    const result = await callPasskey((options) =>
      authClient.passkey.addPasskey({ createSession: true }, options),
    );
    if (result.error?.code === "ANSWER_LOST") {
      setStatus("uncertain");
      return;
    }
    if (result.error) {
      setError(describePasskeyError(result.error));
      setStatus("ready");
      return;
    }
    router.replace(HOME_PATH);
    router.refresh();
  }

  if (status === "invalid") {
    return <Message>This setup link is invalid or has expired.</Message>;
  }

  if (status === "unreachable") {
    return (
      <div className="flex w-full flex-col gap-3">
        <Button size="lg" onClick={checkAgain}>
          Try again
        </Button>
        <Message>
          The setup link could not be checked. Obelisk or its database cannot be reached.
        </Message>
      </div>
    );
  }

  if (status === "uncertain") {
    return (
      <div className="flex w-full flex-col gap-3">
        <Button asChild size="lg">
          <Link href="/login">Go to sign in</Link>
        </Button>
        <Message>
          The connection was lost, so it is not known whether the passkey was saved. Try
          to sign in with it first. If that fails, open the setup link again.
        </Message>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <PendingButton size="lg" onClick={register} isPending={status !== "ready"}>
        <FingerprintIcon />
        Create passkey
      </PendingButton>
      <Message>{error}</Message>
    </div>
  );
}

function Message({ children }) {
  return (
    <p role="alert" className="text-center text-sm text-destructive empty:hidden">
      {children}
    </p>
  );
}
