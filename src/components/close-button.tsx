"use client";

import { useRouter } from "next/navigation";
import Icon from "./icon";

// An X that leaves a screen opened from the bell. It goes back to where the
// person came from; if they landed here directly (a link, a reload with no
// history in this site) it goes to `fallback` instead of leaving the site.
export default function CloseButton({ fallback }: { fallback: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Close notifications"
      onClick={() => (document.referrer.startsWith(location.origin) ? router.back() : router.push(fallback))}
      className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-[background-color,transform] duration-150 hover:bg-ground active:scale-95"
    >
      <Icon name="close" />
    </button>
  );
}
