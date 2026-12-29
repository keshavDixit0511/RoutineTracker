"use client";
export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="p-8">
      <h2 className="mb-3 text-lg">This view couldn’t load.</h2>
      <button onClick={reset} className="text-primary">
        Try again
      </button>
    </section>
  );
}
