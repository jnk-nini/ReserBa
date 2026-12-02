import type { Metadata } from "next";
import LegalPage from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Privacy notice | ReserBa",
};

// Draft written for the study. Before real residents use the system, the HOA
// adds its name and the name and email of its data protection contact, and the
// adviser checks the text against the Data Privacy Act of 2012 (RA 10173).
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy notice" updated="December 2, 2026">
      <p>
        ReserBa helps your homeowners association (HOA) take bookings for its amenities. This page says what
        personal information the system keeps, why, who can see it, and what you can do about it. It follows the
        Data Privacy Act of 2012 (Republic Act 10173).
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Your full name, email, contact number, and home address in the subdivision.</li>
        <li>A proof of residency (a photo or PDF), so the HOA can check that you live here.</li>
        <li>Your reservations, your proofs of payment, and the payments the HOA records.</li>
        <li>A record of when you agreed to this notice.</li>
      </ul>
      <p>We do not collect more than the HOA needs to take and check a booking. Please do not upload a government ID number you do not need to show.</p>

      <h2>Why</h2>
      <p>
        To check who lives in the subdivision, take bookings without double booking, record payments, show a
        reference number at the gate, and keep the amenity fund in order. We do not sell your information, use it
        for advertising, or send it to anyone outside the HOA.
      </p>

      <h2>Who can see it</h2>
      <ul>
        <li>You see your own details, reservations, and payments.</li>
        <li>HOA administrators see residents, reservations, payments, proofs, reports, and the audit log.</li>
        <li>Guards see only today&apos;s approved reservations: the reference number, the amenity, the time, and the name.</li>
        <li>
          The system runs on Supabase (database and files, Singapore) and Vercel (website). They store the data for
          us and do not use it for their own purposes.
        </li>
        <li>Your proofs are kept in private storage. A link to a file stops working after 5 minutes.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>
        We keep your account while you live in the subdivision and use ReserBa. Records the HOA needs for its
        accounts, such as bookings, payments, and the audit log, are kept as long as the HOA needs them.
      </p>

      <h2>Your rights</h2>
      <ul>
        <li>See and fix your name, contact number, and address on the Account page.</li>
        <li>
          Delete your account yourself on the Settings page. Your name, email, username, contact number, address,
          proof of residency, uploaded files, and login are removed. Bookings, payments, and the audit log stay for
          the HOA&apos;s accounts, without your name. You cannot delete while you have an approved reservation that
          has not happened yet.
        </li>
        <li>Ask the HOA administrator for a copy of your information.</li>
        <li>Withdraw your consent. We will then close your account.</li>
        <li>Complain to the National Privacy Commission (privacy.gov.ph) if you think your rights were not respected.</li>
      </ul>

      <h2>If something goes wrong</h2>
      <p>
        If your personal information is exposed, the HOA tells you and the National Privacy Commission within 72
        hours of knowing.
      </p>

      <h2>Who to contact</h2>
      <p>The HOA administrator, through the HOA office. Ask there for the name of the HOA&apos;s data protection contact.</p>
    </LegalPage>
  );
}
