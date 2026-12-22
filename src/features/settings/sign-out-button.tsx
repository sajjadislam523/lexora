"use client";

import { LoaderCircle, LogOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { signOutAndLeave } from "@/lib/sign-out";

export function SignOutButton() {
  const button = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState(false);
  const [stayed, setStayed] = useState(false);

  useEffect(() => {
    // Disabling the button dropped keyboard focus. Give it back, unless the learner moved on.
    if (stayed && document.activeElement === document.body) button.current?.focus();
  }, [stayed]);

  return (
    <Button
      ref={button}
      variant="outline"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        setStayed(false);
        await signOutAndLeave();
        setPending(false);
        setStayed(true);
      }}
    >
      {pending ? (
        <LoaderCircle data-icon="inline-start" className="animate-spin" />
      ) : (
        <LogOut data-icon="inline-start" />
      )}
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
