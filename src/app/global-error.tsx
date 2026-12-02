"use client";

// The last safety net: used when even the page frame fails. It cannot use the
// site's styles, so it is plain.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "4rem 1rem", background: "#f4f2ed", color: "#1a1a1a" }}>
        <main style={{ maxWidth: "28rem", margin: "0 auto" }}>
          <h1 style={{ fontSize: "1.75rem" }}>ReserBa could not load.</h1>
          <p>The internet may be slow or off. Check your connection and try again.</p>
          <button
            type="button"
            onClick={reset}
            style={{ padding: "0.75rem 1.25rem", background: "#14392d", color: "white", border: 0, borderRadius: "0.5rem", fontSize: "1rem" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
