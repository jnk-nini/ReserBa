import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist_Mono, Hanken_Grotesk } from "next/font/google";
import ClickRipple from "@/components/click-ripple";
import OfflineBanner from "@/components/offline-banner";
import "./globals.css";

// Titles and big numbers are set in a bold, slightly quirky grotesque;
// everything that is read or tapped is set in a plain sans, so forms and
// tables stay easy to scan. "latin-ext" carries the peso sign.
const title = Bricolage_Grotesque({
  variable: "--font-title",
  subsets: ["latin", "latin-ext"],
});

// "latin-ext" carries the peso sign.
const body = Hanken_Grotesk({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
});

// Used only for reference numbers such as RB-0013, so each character is clear.
const code = Geist_Mono({
  variable: "--font-code",
  subsets: ["latin"],
});

const description =
  "ReserBa lets residents see free hours, request the clubhouse, court, or pool, and show a reference number at the gate. The system refuses overlapping bookings.";

export const metadata: Metadata = {
  title: "ReserBa | Amenity booking for homeowners associations",
  description,
  applicationName: "ReserBa",
  openGraph: {
    title: "ReserBa | Amenity booking for homeowners associations",
    description,
    type: "website",
    locale: "en_PH",
  },
};

export const viewport: Viewport = {
  themeColor: "#0c1310",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${title.variable} ${body.variable} ${code.variable} h-full antialiased`}
      // The script below may set data-theme before React runs.
      suppressHydrationWarning
    >
      <head>
        {/* Dark is the default. This runs before the first paint so a person who chose light never sees a dark flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("theme")==="light")document.documentElement.dataset.theme="light"}catch(e){}`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <OfflineBanner />
        {children}
        <ClickRipple />
      </body>
    </html>
  );
}
