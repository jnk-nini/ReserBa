import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/icon";
import Reveal, { Motion } from "@/components/reveal";
import SiteFooter from "@/components/site-footer";
import SiteHeader from "@/components/site-header";
import Story from "@/components/welcome-story";
import { CountUp, Float, ScrollBar, ScrollWords } from "@/components/welcome-motion";

export const metadata: Metadata = {
  title: "ReserBa for HOA officers | Amenity booking for homeowners associations",
  description:
    "One calendar for the clubhouse, court, and pool. ReserBa refuses double bookings, computes the fees, and keeps a record of every approval.",
};

// The marketing page, written for the people who run an HOA. It is a story
// told by scrolling: a progress line, a hero card that floats, a statement
// that lights up word by word, three scenes that change as the section is
// pinned, and numbers that count up. Every number here is a fact of the
// system or its tests; nothing is invented.

const sections = [
  { href: "#story", label: "How a request travels" },
  { href: "#replaces", label: "What it replaces" },
  { href: "#proof", label: "What it keeps" },
];

const replaces: Array<{ today: string; now: string }> = [
  {
    today: "Two people ask for Saturday. You find out at the gate.",
    now: "The second request is refused when it is saved, and the person is told why.",
  },
  {
    today: "Fees added up by hand, a little different each time.",
    now: "Hours times the rate, plus equipment, computed the same way every time.",
  },
  {
    today: "Who approved what? Scroll the group chat.",
    now: "An audit log with the name and the time of every approval, rejection, and payment.",
  },
  {
    today: "A proof of payment sitting in someone's gallery.",
    now: "Proofs kept in private storage, attached to the reservation they belong to.",
  },
];

// A small picture of the administrator's first screen. Sample numbers.
function WaitingCard() {
  return (
    <div className="grid grid-cols-2 gap-3" aria-hidden="true">
      <div className="col-span-2 flex items-end justify-between gap-4 rounded-3xl bg-stage p-6 text-on-stage shadow-high">
        <div>
          <p className="display number text-7xl text-lime">3</p>
          <p className="mt-1 text-[0.9375rem] text-on-stage/80">requests to decide</p>
        </div>
        <span className="flex items-center gap-1 text-sm font-semibold">
          Decide
          <Icon name="chevron-right" className="size-4" />
        </span>
      </div>
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-low">
        <p className="display number text-4xl">1</p>
        <p className="mt-1 text-sm text-ink-soft">resident to verify</p>
      </div>
      <div className="rounded-3xl border border-line bg-surface p-5 shadow-low">
        <p className="display number text-4xl">2</p>
        <p className="mt-1 text-sm text-ink-soft">payment proofs to check</p>
      </div>
    </div>
  );
}

export default function WelcomePage() {
  return (
    <Motion>
      <a
        href="#main"
        className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to the page
      </a>
      <ScrollBar />
      <SiteHeader sections={sections} />

      <main id="main" className="flex-1">
        {/* The hero: one loud line, one button, and the screen an officer will
            open every day. The card drifts slower than the page. */}
        <section className="mx-auto w-full max-w-6xl px-4 pt-28 pb-16 sm:px-6 sm:pt-36 lg:pb-28">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,25rem)] lg:items-center lg:gap-16">
            <div>
              <p className="eyebrow animate-fade-up">For HOA officers and boards</p>
              <h1 className="display mt-5 animate-fade-up text-[2.75rem] [animation-delay:80ms] sm:text-7xl lg:text-[4.25rem]">
                Your amenity schedule, out of the notebook and <em className="text-brand">the group chat.</em>
              </h1>
              <p className="mt-6 max-w-[34rem] animate-fade-up text-base text-ink-soft [animation-delay:160ms] sm:text-lg">
                ReserBa keeps one calendar for the clubhouse, the court, and the pool. It refuses double bookings,
                computes the fees, and keeps a record of every approval.
              </p>
              <div className="mt-8 flex animate-fade-up flex-col gap-4 [animation-delay:240ms] sm:flex-row sm:items-center sm:gap-6">
                <Link href="/signup" className="btn btn-primary btn-large">
                  Create an account
                  <Icon name="arrow" />
                </Link>
                <a href="#story" className="link flex min-h-11 items-center justify-center text-base sm:justify-start">
                  See how a request travels
                </a>
              </div>
            </div>
            <div className="animate-fade-up [animation-delay:320ms]">
              <Float>
                <WaitingCard />
              </Float>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-4xl px-4 py-20 sm:px-6 lg:py-36">
          <ScrollWords
            className="display text-[2rem] sm:text-5xl lg:text-6xl"
            text="A notebook cannot tell that two people want the same Saturday. A group chat cannot show who approved what. ReserBa checks every request against every other one, and writes down every decision."
          />
        </section>

        {/* The story, in evergreen. Pinned on a computer; stacked on a phone. */}
        <section id="story" className="bg-stage text-on-stage">
          <div className="mx-auto w-full max-w-6xl px-4 pt-20 pb-20 sm:px-6 lg:pt-28 lg:pb-0">
            <Reveal>
              <p className="flex items-center gap-3 text-[0.6875rem] font-semibold tracking-[0.14em] text-lime uppercase">
                How a request travels
              </p>
              <h2 className="display mt-5 max-w-3xl text-[2rem] sm:text-5xl">
                From a resident&rsquo;s phone to the gate, in three scenes.
              </h2>
            </Reveal>
            <div className="mt-10 lg:mt-6">
              <Story />
            </div>
          </div>
        </section>

        <section id="replaces" className="mx-auto w-full max-w-6xl px-3 py-20 sm:px-6 lg:py-32">
          <Reveal>
            <h2 className="display max-w-3xl text-[2rem] sm:text-5xl">What it replaces, and what takes its place.</h2>
          </Reveal>
          <ul className="mt-8 flex flex-col gap-3 sm:gap-4 lg:mt-12">
            {replaces.map((row) => (
              <Reveal as="li" key={row.today} className="grid overflow-hidden rounded-3xl border border-line sm:grid-cols-2">
                <div className="bg-closed-tint p-5 sm:p-7">
                  <p className="eyebrow">Today</p>
                  <p className="mt-2 text-base text-ink-soft sm:text-lg">{row.today}</p>
                </div>
                <div className="bg-surface p-5 sm:p-7">
                  <p className="eyebrow text-approved">With ReserBa</p>
                  <p className="mt-2 text-base font-medium sm:text-lg">{row.now}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </section>

        <section id="proof" className="mx-auto w-full max-w-6xl px-3 pb-20 sm:px-6 lg:pb-32">
          <Reveal>
            <h2 className="display max-w-3xl text-[2rem] sm:text-5xl">
              What it keeps, <em className="text-brand">so you do not have to.</em>
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-3 sm:grid-cols-3 sm:gap-4 lg:mt-12">
            <Reveal className="rounded-3xl bg-stage p-6 text-on-stage sm:p-7">
              <CountUp to={30} className="display number text-7xl text-lime" />
              <p className="mt-3 text-on-stage/80">
                double-booking and conflict cases tested against the database. All of them pass.
              </p>
            </Reveal>
            <Reveal delay={0.08} className="rounded-3xl border border-line bg-surface p-6 shadow-low sm:p-7">
              <CountUp to={3} className="display number text-7xl text-brand" />
              <p className="mt-3 text-ink-soft">
                kinds of users: residents, the administrator, and guards. Each sees only their own screens.
              </p>
            </Reveal>
            <Reveal delay={0.16} className="rounded-3xl bg-lime p-6 text-on-lime sm:p-7">
              <CountUp to={48} className="display number text-7xl" />
              <p className="mt-3 text-on-lime/85">
                hours, and a request with no proof of payment gives its time back on its own.
              </p>
            </Reveal>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-3 pb-20 sm:px-6 lg:pb-32">
          <Reveal className="grid items-end gap-8 rounded-3xl bg-stage p-6 text-on-stage sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:p-14">
            <div>
              <h2 className="display max-w-3xl text-[2rem] sm:text-5xl">See it with your own eyes.</h2>
              <p className="mt-4 max-w-[34rem] text-base text-on-stage/75 sm:text-lg">
                Create an account, look at the calendar, and try a booking. Already have one? Log in.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/signup" className="btn btn-large bg-lime text-on-lime hover:bg-lime/90">
                Create an account
                <Icon name="arrow" />
              </Link>
              <Link href="/login" className="btn btn-large border border-on-stage/30 text-on-stage hover:bg-on-stage/10">
                Log in
              </Link>
            </div>
          </Reveal>
        </section>
      </main>

      <SiteFooter sections={sections} />
    </Motion>
  );
}
