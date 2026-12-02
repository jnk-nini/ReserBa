import Link from "next/link";
import Faq from "@/components/faq";
import Icon from "@/components/icon";
import Logo from "@/components/logo";
import Reveal, { Motion } from "@/components/reveal";
import RoleShowcase from "@/components/role-showcase";
import SiteHeader from "@/components/site-header";
import StatusBadge from "@/components/status-badge";
import TryATime from "@/components/try-a-time";

// The first page a visitor sees, laid out for a phone first. From top to
// bottom: the bar with the links; a dark "stage" with the promise, one main
// button, and a working box to try a time (the product itself is the picture);
// how a booking goes as three tiles; what each kind of user gets; the rules the
// system keeps as a grid of tiles; common questions; the last invitation.
// Everything shown here is sample data.

const sections = [
  { href: "#how", label: "How it works" },
  { href: "#roles", label: "Who it is for" },
  { href: "#rules", label: "The rules it keeps" },
  { href: "#questions", label: "Questions" },
];

const questions: Array<{ question: string; answer: string }> = [
  {
    question: "Who can create an account?",
    answer:
      "Residents of the subdivision. After you sign up, you upload a proof of residency such as a utility bill, a title, or a lease. The HOA administrator checks it, and then you can book.",
  },
  {
    question: "Do I pay through the website?",
    answer:
      "No. You pay the HOA the same way you do today. Then you upload a photo of your proof of payment, and the administrator records it on your reservation.",
  },
  {
    question: "What happens if two people want the same time?",
    answer:
      "The first request that is saved holds the time. The second one is refused at once and is told why, so it can pick another hour instead of waiting for an answer that will be no.",
  },
  {
    question: "Can I change a reservation after sending it?",
    answer:
      "A saved reservation is not edited. Cancel it and send a new one, so the schedule and the fee always match what was approved.",
  },
  {
    question: "What does the guard see about me?",
    answer:
      "Only what is needed at the gate: the name on the booking, the amenity, the time, and the reference number.",
  },
  {
    question: "Is my personal information protected?",
    answer:
      "You give consent when you sign up, as the Data Privacy Act of 2012 (RA 10173) asks. Your details are used only to manage amenity bookings, and uploaded files are kept in private storage.",
  },
];

const rules: Array<{ title: string; text: string }> = [
  {
    title: "No double booking",
    text: "The database itself refuses two reservations for the same amenity at the same time, even when two people press the button in the same second.",
  },
  {
    title: "Buffer time between bookings",
    text: "Time stays free after each booking for cleaning and turnover.",
  },
  {
    title: "Blocked dates stay blocked",
    text: "Maintenance days and HOA events are marked once. No request can land on them.",
  },
  {
    title: "Fees computed the same way",
    text: "Hours times the rate, plus any equipment. Nobody adds it up by hand.",
  },
  {
    title: "A record of every change",
    text: "Approvals, rejections, and payments go to an audit log with the name and the time.",
  },
  {
    title: "Each person sees only what they should",
    text: "Residents see their own reservations. Guards see today. Proofs of residency and payment stay in private storage.",
  },
];

// The three steps of a booking. Each one has a small drawing of the screen
// where it happens.
const steps: Array<{ title: string; text: string }> = [
  {
    title: "Check the calendar",
    text: "Every amenity shows its taken and free hours, so you know what is open before you ask.",
  },
  {
    title: "Send a request",
    text: "The fee and the deposit are computed for you. The HOA administrator approves it or tells you why not.",
  },
  {
    title: "Show your slip",
    text: "An approved booking gets a reference number. The guard confirms it at the gate on the day.",
  },
];

function CalendarDrawing() {
  return (
    <div className="flex flex-col gap-4">
      {[
        ["Clubhouse", "left-[36%] w-[28%]", "Free from 5 PM"],
        ["Basketball court", "left-[10%] w-[22%]", "Free until 4 PM"],
        ["Swimming pool", "left-[55%] w-[30%]", "Free all morning"],
      ].map(([name, bar, note]) => (
        <div key={name}>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-medium">{name}</span>
            <span className="text-ink-soft">{note}</span>
          </div>
          <div className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-closed-tint">
            <span className={`absolute inset-y-0 rounded-full bg-approved ${bar}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

function RequestDrawing() {
  return (
    <div>
      <dl className="number flex flex-col gap-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">Clubhouse, 4 hours at ₱500.00</dt>
          <dd className="font-medium">₱2,000.00</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">50 monobloc chairs</dt>
          <dd className="font-medium">₱250.00</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">Deposit</dt>
          <dd className="font-medium">₱1,000.00</dd>
        </div>
        <div className="mt-1 flex items-center justify-between gap-3 border-t border-line pt-3 text-base">
          <dt className="font-semibold">To pay</dt>
          <dd className="font-semibold">₱3,250.00</dd>
        </div>
      </dl>
      <div className="mt-3">
        <StatusBadge status="pending" />
      </div>
    </div>
  );
}

function SlipDrawing() {
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Reference number</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-wider">RB-0013</p>
        </div>
        <StatusBadge status="approved" />
      </div>
      <div className="mt-4 border-t border-dashed border-line-strong pt-4 text-sm">
        <p className="font-medium">Clubhouse</p>
        <p className="number text-ink-soft">Sat, Nov 21, 2026, 1:00 PM to 5:00 PM</p>
      </div>
    </div>
  );
}

const drawings = [CalendarDrawing, RequestDrawing, SlipDrawing];

// One tile of a bento grid. `tone` picks the surface: plain, evergreen, or lime.
function Tile({
  tone = "plain",
  className = "",
  children,
}: {
  tone?: "plain" | "dark" | "lime";
  className?: string;
  children: React.ReactNode;
}) {
  const tones = {
    plain: "border-line bg-surface shadow-low",
    dark: "border-transparent bg-brand text-on-brand",
    lime: "border-transparent bg-lime text-brand",
  };
  return (
    <div
      className={`rounded-3xl border p-5 transition-[transform,box-shadow] duration-300 ease-settle hover:-translate-y-0.5 sm:p-7 ${tones[tone]} ${className}`}
    >
      {children}
    </div>
  );
}

export default function Home() {
  return (
    <Motion>
      <a
        href="#main"
        className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to the page
      </a>

      <SiteHeader sections={sections} />

      <main id="main" className="flex-1">
        {/* The stage. The answer to "what is this?" is the loudest thing; the
            lime button is the only bright thing, so it is the next place the
            eye goes; the working box below it proves the claim. */}
        <section className="mx-auto w-full max-w-6xl px-3 pt-20 sm:px-6 sm:pt-24">
          <div className="grid gap-8 rounded-3xl bg-brand p-5 text-on-brand sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:items-center lg:gap-14 lg:p-14">
            <div>
              <p className="inline-flex animate-fade-up items-center gap-2 rounded-full bg-on-brand/10 px-3 py-1 text-[0.8125rem] font-semibold">
                <span className="size-1.5 rounded-full bg-lime" aria-hidden="true" />
                For homeowners associations
              </p>
              <h1 className="display mt-5 animate-fade-up text-[2.5rem] [animation-delay:80ms] sm:text-6xl lg:text-[3.75rem]">
                Reserve the clubhouse, <em className="text-lime">without the back-and-forth.</em>
              </h1>
              <p className="mt-5 max-w-[33rem] animate-fade-up text-base text-on-brand/75 [animation-delay:160ms] sm:text-lg">
                See your subdivision&rsquo;s free hours, send a request from your phone, and show a reference
                number at the gate. Two bookings for the same time are refused, so no one is double booked.
              </p>
              <div className="mt-7 flex animate-fade-up flex-col gap-4 [animation-delay:240ms] sm:flex-row sm:items-center sm:gap-6">
                <Link href="/signup" className="btn btn-large bg-lime text-brand hover:bg-lime/90">
                  Create a resident account
                  <Icon name="arrow" />
                </Link>
                <Link
                  href="/login"
                  className="text-center text-base font-medium text-on-brand/85 underline decoration-on-brand/30 underline-offset-4 hover:decoration-on-brand sm:text-left"
                >
                  I already have an account
                </Link>
              </div>
            </div>

            <div className="animate-fade-up text-ink [animation-delay:320ms]">
              <TryATime />
            </div>
          </div>
        </section>

        {/* How it goes: three tiles. The last one is the payoff (the slip at
            the gate), so it is the dark one and spans the full width. */}
        <section id="how" className="mx-auto w-full max-w-6xl px-3 py-16 sm:px-6 lg:py-28">
          <Reveal>
            <h2 className="display max-w-3xl text-[2rem] sm:text-5xl">From a free hour to the gate, in three steps.</h2>
            <p className="mt-4 max-w-[34rem] text-base text-ink-soft sm:text-lg">
              The HOA still decides every request. ReserBa keeps the schedule, the fees, and the record in order
              while it does.
            </p>
          </Reveal>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:mt-12">
            {[0, 1].map((index) => {
              const Drawing = drawings[index];
              return (
                <Reveal key={steps[index].title} delay={index * 0.08}>
                  <Tile className="h-full">
                    <span className="display text-4xl text-brass" aria-hidden="true">
                      {index + 1}
                    </span>
                    <h3 className="display mt-3 text-2xl sm:text-[1.75rem]">{steps[index].title}</h3>
                    <p className="mt-2 text-ink-soft">{steps[index].text}</p>
                    <div className="mt-6 rounded-2xl bg-ground p-4 sm:p-5" aria-hidden="true">
                      <Drawing />
                    </div>
                  </Tile>
                </Reveal>
              );
            })}
            <Reveal delay={0.16} className="sm:col-span-2">
              <Tile tone="dark" className="grid gap-6 sm:gap-8 md:grid-cols-2 md:items-center">
                <div>
                  <span className="display text-4xl text-lime" aria-hidden="true">
                    3
                  </span>
                  <h3 className="display mt-3 text-2xl sm:text-[1.75rem]">{steps[2].title}</h3>
                  <p className="mt-2 max-w-md text-on-brand/75">{steps[2].text}</p>
                </div>
                <div className="rounded-2xl bg-surface p-4 text-ink sm:p-5" aria-hidden="true">
                  <SlipDrawing />
                </div>
              </Tile>
            </Reveal>
          </div>
        </section>

        <section id="roles" className="border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-6xl px-3 py-16 sm:px-6 lg:py-28">
            <Reveal>
              <h2 className="display max-w-2xl text-[2rem] sm:text-5xl">One schedule, three kinds of users.</h2>
              <p className="mt-4 max-w-[34rem] text-base text-ink-soft sm:text-lg">
                Each person signs in to the screens made for their part of the work, and to nothing else.
              </p>
            </Reveal>
            <Reveal delay={0.1} className="mt-8 lg:mt-10">
              <RoleShowcase />
            </Reveal>
          </div>
        </section>

        {/* The rules, as tiles. The first is the headline rule, so it is the
            big lime one; the others are small and equal. */}
        <section id="rules" className="mx-auto w-full max-w-6xl px-3 py-16 sm:px-6 lg:py-28">
          <Reveal>
            <h2 className="display max-w-3xl text-[2rem] sm:text-5xl">
              The rules are kept by the system, <em className="text-brand">not by memory.</em>
            </h2>
            <p className="mt-4 max-w-[34rem] text-base text-ink-soft sm:text-lg">
              A busy officer can miss an overlap in a notebook or a group chat. These checks run on every request,
              every time.
            </p>
          </Reveal>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:mt-12 lg:grid-cols-4">
            {rules.map((rule, index) => (
              <Reveal
                key={rule.title}
                delay={(index % 2) * 0.08}
                className={index === 0 ? "sm:col-span-2 lg:row-span-2" : index === rules.length - 1 ? "sm:col-span-2 lg:col-span-4" : ""}
              >
                <Tile tone={index === 0 ? "lime" : index === 3 ? "dark" : "plain"} className="h-full">
                  <span className={`number text-[0.8125rem] font-semibold ${index === 0 ? "text-brand/70" : index === 3 ? "text-lime" : "text-brass"}`} aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className={`display mt-3 ${index === 0 ? "text-3xl sm:text-4xl lg:mt-24" : "text-xl sm:text-2xl"}`}>
                    {rule.title}
                  </h3>
                  <p className={`mt-2 ${index === 0 ? "max-w-sm text-brand/80" : index === 3 ? "text-on-brand/75" : "text-ink-soft"}`}>
                    {rule.text}
                  </p>
                </Tile>
              </Reveal>
            ))}
          </div>
        </section>

        <section
          id="questions"
          className="mx-auto grid w-full max-w-6xl gap-x-16 gap-y-8 px-4 pb-16 sm:px-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:pb-28"
        >
          <Reveal>
            <h2 className="display text-[2rem] sm:text-5xl">Questions residents ask first.</h2>
            <p className="mt-4 text-base text-ink-soft sm:text-lg">
              Something else? Ask your HOA office. They run ReserBa for your subdivision.
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <Faq items={questions} />
          </Reveal>
        </section>

        <section className="mx-auto w-full max-w-6xl px-3 pb-16 sm:px-6 lg:pb-28">
          <Reveal className="grid items-end gap-8 rounded-3xl bg-brand p-6 text-on-brand sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:p-14">
            <div>
              <h2 className="display max-w-3xl text-[2rem] sm:text-5xl">Your next booking starts with a free hour.</h2>
              <p className="mt-4 max-w-[34rem] text-base text-on-brand/75 sm:text-lg">
                Create your account, upload your proof of residency, and book once the HOA verifies it.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/signup" className="btn btn-large bg-lime text-brand hover:bg-lime/90">
                Create a resident account
                <Icon name="arrow" />
              </Link>
              <Link href="/login" className="btn btn-large border border-on-brand/30 text-on-brand hover:bg-on-brand/10">
                Log in
              </Link>
            </div>
          </Reveal>
        </section>
      </main>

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
              <li>
                <Link href="/login" className="text-ink-soft transition-colors duration-150 hover:text-ink">
                  Log in
                </Link>
              </li>
              <li>
                <Link href="/signup" className="text-ink-soft transition-colors duration-150 hover:text-ink">
                  Sign up
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-ink-soft transition-colors duration-150 hover:text-ink">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-ink-soft transition-colors duration-150 hover:text-ink">
                  Terms
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </footer>
    </Motion>
  );
}
