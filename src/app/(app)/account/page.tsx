import type { Metadata } from "next";
import Link from "next/link";
import ActionForm from "@/components/action-form";
import AvatarPicker from "@/components/avatar-picker";
import PageHeader from "@/components/page-header";
import PasswordInput from "@/components/password-input";
import ProofUpload from "@/components/proof-upload";
import StatusBadge from "@/components/status-badge";
import { requireUser } from "@/lib/auth";
import { isPlaceholderEmail } from "@/lib/username";
import { proofLink } from "@/lib/links";
import { setNewPassword } from "@/app/auth-actions";
import { changeEmail, deleteMyAccount, saveProfile } from "./actions";

export const metadata: Metadata = {
  title: "Settings | ReserBa",
};

export default async function AccountPage() {
  const user = await requireUser();
  const isResident = user.role === "resident";

  return (
    <>
      <PageHeader
        title="Settings"
        description={[user.username && `Username: ${user.username}`, !isPlaceholderEmail(user.email) && user.email].filter(Boolean).join(" · ")}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {isResident && (
          <section className="panel flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Residency</h2>
              <StatusBadge status={user.residency_status} />
            </div>
            {user.residency_status === "verified" && (
              <p className="text-base">
                Verified as a {user.resident_type}. You can book amenities.
              </p>
            )}
            {user.residency_status === "pending" && (
              <p className="text-base">
                {user.proof_of_residency_url
                  ? "Your proof was received. The HOA administrator will verify it."
                  : "Upload a proof of residency so the HOA administrator can verify you."}
              </p>
            )}
            {user.residency_status === "rejected" && (
              <p className="notice notice-error">
                Not verified. Reason from the administrator: {user.residency_note ?? "none given"}. Upload
                a new proof and your account goes back to the administrator for another look.
              </p>
            )}
            {user.proof_of_residency_url && (
              <a
                href={proofLink("residency-proofs", user.proof_of_residency_url)}
                target="_blank"
                rel="noreferrer"
                className="link"
              >
                Open the proof you uploaded
              </a>
            )}
            {user.residency_status !== "verified" && (
              <ProofUpload userId={user.user_id} hasProof={Boolean(user.proof_of_residency_url)} />
            )}
          </section>
        )}

        <section className="panel">
          <h2 className="mb-4 text-base font-semibold">Profile</h2>
          <ActionForm action={saveProfile} submitLabel="Save profile">
            <label className="label">
              Full name
              <input name="full_name" required defaultValue={user.full_name} autoComplete="name" className="input" />
            </label>
            <label className="label">
              Contact number
              <input
                name="contact_no"
                type="tel"
                defaultValue={user.contact_no ?? ""}
                autoComplete="tel"
                className="input"
              />
            </label>
            <label className="label">
              Username
              <input
                name="username"
                defaultValue={user.username ?? ""}
                minLength={3}
                maxLength={20}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                className="input"
              />
              <span className="hint">
                To log in with instead of your email. 3 to 20 letters, numbers, dots, or underscores. You can
                change it any time.
              </span>
            </label>
            {isResident && (
              <label className="label">
                Home address in the subdivision
                <input
                  name="address"
                  defaultValue={user.address ?? ""}
                  autoComplete="street-address"
                  className="input"
                />
              </label>
            )}
            <AvatarPicker current={user.avatar_color} />
          </ActionForm>
        </section>

        <section className="panel">
          <h2 className="mb-4 text-base font-semibold">Change your password</h2>
          <ActionForm action={setNewPassword} submitLabel="Change password" pendingLabel="Saving...">
            <label className="label">
              New password
              <PasswordInput name="password" required minLength={8} autoComplete="new-password" />
              <span className="hint">At least 8 characters.</span>
            </label>
            <label className="label">
              Confirm password
              <PasswordInput name="confirm_password" required minLength={8} autoComplete="new-password" />
            </label>
          </ActionForm>
        </section>

        <section className="panel">
          <h2 className="mb-4 text-base font-semibold">Change your email</h2>
          <ActionForm action={changeEmail} submitLabel="Send confirmation link" pendingLabel="Sending...">
            <label className="label">
              New email
              <input name="email" type="email" required autoComplete="email" className="input" />
              <span className="hint">
                {isPlaceholderEmail(user.email) ? "You have no email yet." : `Now: ${user.email}.`} The change
                happens after you open the link we send.
              </span>
            </label>
          </ActionForm>
        </section>

        <section className="panel flex flex-col gap-4 lg:col-span-2">
          <h2 className="text-base font-semibold">Delete my account</h2>
          {user.role === "admin" ? (
            <p className="text-base text-ink-soft">
              An administrator account cannot be deleted here, so the HOA is never left without one. Ask another
              administrator to change your role first.
            </p>
          ) : (
            <>
              <p className="text-base text-ink-soft">
                This removes your name, email, username, contact number, address, proof of residency, uploaded
                files, and your login. You cannot undo it. Your bookings and payments stay in the HOA&apos;s
                records, shown as &quot;Deleted user&quot;. You cannot delete the account while you have an
                approved reservation that has not happened yet. See the{" "}
                <Link href="/privacy" className="link">
                  privacy notice
                </Link>
                .
              </p>
              <ActionForm
                action={deleteMyAccount}
                submitLabel="Delete my account"
                pendingLabel="Deleting..."
                buttonClass="btn btn-danger self-start"
                confirmMessage="Delete your account for good? Your details and files are removed and you are logged out."
              >
                <label className="label max-w-xs">
                  Type DELETE to confirm
                  <input name="confirm" required autoComplete="off" autoCapitalize="characters" className="input" />
                </label>
              </ActionForm>
            </>
          )}
        </section>
      </div>
    </>
  );
}
