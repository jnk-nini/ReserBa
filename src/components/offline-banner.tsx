"use client";

import { useEffect, useState } from "react";

// A bar at the top of every page while the phone has no internet, so a tap
// that does nothing is not a mystery. It goes away by itself when the
// connection is back.
export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;
  return (
    <p role="status" className="fixed inset-x-0 top-0 z-50 bg-ink px-4 py-2 text-center text-sm font-medium text-ground">
      You are offline. Saving and loading wait until the internet is back.
    </p>
  );
}
