import Link from "next/link";
import Logo from "./logo";

// The foot of the public pages: the mark, one line about the system, and the
// links. `sections` are the anchors of the page it sits on.
export default function SiteFooter({ sections }: { sections: Array<{ href: string; label: string }> }) {
  const links = [
    { href: "/welcome", label: "For HOA officers" },
    { href: "/login", label: "Log in" },
    { href: "/signup", label: "Sign up" },
    { href: "/privacy", label: "Privacy" },
    { href: "/terms", label: "Terms" },
  ];
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-ink-soft">
            Community amenity booking and schedule conflict detection for homeowners associations.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-7 gap-y-2 text-[0.9375rem] font-medium md:justify-end">
            {sections.map((section) => (
              <li key={section.href}>
                <a href={section.href} className="text-ink-soft transition-colors duration-150 hover:text-ink">
                  {section.label}
                </a>
              </li>
            ))}
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-ink-soft transition-colors duration-150 hover:text-ink">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
