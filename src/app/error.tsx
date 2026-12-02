"use client";

// Shown when a screen fails while it loads, for example when the connection
// drops or Supabase does not answer. The menu stays; "Try again" loads the
// screen once more without losing the page.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-10">
      <div>
        <p className="eyebrow">Something went wrong</p>
        <h1 className="display mt-3 text-4xl">This screen did not load.</h1>
        <p className="mt-2 text-base text-ink-soft">
          The internet may be slow or off. Nothing you did was lost. Check your connection and try again.
        </p>
      </div>
      <button type="button" onClick={reset} className="btn btn-primary self-start">
        Try again
      </button>
    </main>
  );
}
