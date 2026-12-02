"use client";

import Icon from "./icon";

// Switches between the dark theme (the main one) and the light one. The choice
// is kept in localStorage and applied by a small script in the page head
// before the first paint (app/layout.tsx). The icon and label are swapped with
// CSS from the data-theme attribute, so the server and the browser draw the
// same thing and nothing flickers.
//
// shortcut: the phone's browser bar colour (theme-color) stays dark in light
// mode; change it from here if that matters.
export default function ThemeToggle({
  className,
  labeled = false,
  iconClass = "size-5",
}: {
  className: string;
  labeled?: boolean;
  iconClass?: string;
}) {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Private browsing: the choice lasts until the page is closed.
    }
  }

  return (
    <button type="button" onClick={toggle} className={className} aria-label="Switch between dark and light theme">
      {/* Icon replaces its default size when given a className, so the size is always passed here. */}
      <Icon name="sun" className={`${iconClass} [[data-theme=light]_&]:hidden`} />
      <Icon name="moon" className={`hidden ${iconClass} [[data-theme=light]_&]:block`} />
      {labeled && (
        <>
          <span className="[[data-theme=light]_&]:hidden">Light theme</span>
          <span className="hidden [[data-theme=light]_&]:inline">Dark theme</span>
        </>
      )}
    </button>
  );
}
