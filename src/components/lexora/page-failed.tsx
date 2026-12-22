"use client";

import { Button } from "@/components/ui/button";

/** A whole page that couldn't be shown, outside the shell. Never says what went wrong inside. */
export function PageFailed() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-reading flex-col items-start justify-center gap-5 px-4 py-16 sm:px-6">
      <div className="space-y-2" role="alert">
        <h1 className="type-title text-foreground">Lexora isn’t available right now</h1>
        <p className="type-reading text-muted-foreground">
          Something went wrong on our side. What you’ve saved is safe. Please try again in a moment.
        </p>
      </div>
      {/* A full reload: the session and the page are both read again. */}
      <Button onClick={() => window.location.reload()}>Try again</Button>
    </main>
  );
}
