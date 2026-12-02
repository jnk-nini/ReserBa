import type { Metadata } from "next";
import LegalPage from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Terms of use | ReserBa",
};

// Draft for the study. The HOA decides its own rules for payments, refunds,
// and cancellations; this page only says how ReserBa handles them.
export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="December 2, 2026">
      <p>By creating an account you agree to these terms and to the privacy notice.</p>

      <h2>Who can book</h2>
      <p>
        Residents whose residency the HOA administrator has verified. Guests do not have accounts; a resident
        sponsors them, or the administrator encodes them.
      </p>

      <h2>How a booking works</h2>
      <ul>
        <li>A request holds its time while it waits. Two active bookings of the same amenity cannot overlap, and the amenity&apos;s buffer time counts.</li>
        <li>You pay a down payment to the HOA, in cash or by e-wallet, outside this system, and send the proof here. The amount is shown when you book.</li>
        <li>A request with no payment proof after 48 hours is cancelled and the time becomes free.</li>
        <li>The administrator approves or rejects the request. A booking is confirmed only when it is approved and has a reference number.</li>
        <li>You can cancel a request that is still waiting. To change the time, cancel and make a new request.</li>
      </ul>

      <h2>Payments, deposits, and refunds</h2>
      <p>
        ReserBa records payments but does not take them. The HOA sets the fees, the down payment, the security
        deposit, and its refund and cancellation rules. The system does not return money; the HOA does, under its own rules.
      </p>

      <h2>Using the system</h2>
      <ul>
        <li>Give true information and keep your password to yourself.</li>
        <li>Upload only your own documents and real proofs of payment.</li>
        <li>Do not try to book for someone else, change prices, or get into data that is not yours.</li>
      </ul>
      <p>The HOA may close an account that breaks these rules. Administrator actions are recorded in an audit log.</p>

      <h2>Limits</h2>
      <p>
        ReserBa is a booking aid for the HOA. It can be unavailable when the internet or a service it depends on
        is down. At the gate the guard may use a printed list for that day. These terms may change; the date
        above shows the latest version.
      </p>
    </LegalPage>
  );
}
