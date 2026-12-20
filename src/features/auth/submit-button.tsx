"use client";

import { LoaderCircle } from "lucide-react";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

const subscribe = () => () => {};

/**
 * Whether React has taken over the page. Before that, the browser would send the form itself,
 * and the values would never reach the form's own handler.
 */
function useReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * Full-width primary submit with a pending state. It stays disabled until the page is ready, which
 * also stops the Enter key from sending the form. Forms that use it also say `method="post"`, so
 * that a form sent some other way never puts its values in the address.
 */
export function SubmitButton({
  pending,
  pendingLabel,
  children,
}: {
  pending: boolean;
  pendingLabel: string;
  children: React.ReactNode;
}) {
  const ready = useReady();
  return (
    <Button
      type="submit"
      size="lg"
      className="w-full"
      disabled={pending || !ready}
      aria-busy={pending}
    >
      {pending ? (
        <>
          <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
