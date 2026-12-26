"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main
      id="main"
      className="wrap grid flex-1 place-content-center justify-items-center gap-6 py-20 text-center"
    >
      <h1 className="text-5xl font-extrabold">The film tore.</h1>
      <p className="text-soft max-w-md text-lg">
        Something went wrong on this page. Try it once more.
      </p>
      <button type="button" onClick={reset} className="cta">
        Try again
      </button>
    </main>
  );
}
