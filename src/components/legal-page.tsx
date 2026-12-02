import Link from "next/link";
import Logo from "@/components/logo";

// The frame of the privacy notice and the terms: a plain reading column.
export default function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10">
      <Link href="/" className="self-start rounded-lg" aria-label="ReserBa, home">
        <Logo />
      </Link>
      <div>
        <h1 className="display text-4xl sm:text-5xl">{title}</h1>
        <p className="mt-2 text-sm text-ink-soft">Last updated {updated}</p>
      </div>
      <div className="flex flex-col gap-4 text-base [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
        {children}
      </div>
      <p className="border-t border-line pt-5 text-sm text-ink-soft">
        <Link href="/privacy" className="link">
          Privacy notice
        </Link>
        {" · "}
        <Link href="/terms" className="link">
          Terms of use
        </Link>
        {" · "}
        <Link href="/" className="link">
          Back to the first page
        </Link>
      </p>
    </main>
  );
}
