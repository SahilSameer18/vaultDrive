import LegalDocument from "../components/public/LegalDocument";

const SECTIONS = [
  { id: "acceptance", title: "1. Acceptance of Terms" },
  { id: "security", title: "2. Account Security & Credentials" },
  { id: "ownership", title: "3. File Ownership & Zero-Access" },
  { id: "storage", title: "4. Storage Limits & Acceptable Use" },
  { id: "sharing", title: "5. Link Sharing & Access Control" },
  { id: "deletion", title: "6. Data Deletion & Trash Recovery" },
  { id: "modifications", title: "7. Modifications & Inquiries" },
];

export default function TermsPage() {
  return <LegalDocument title="Terms of Service" sections={SECTIONS} updated="Last updated: December 2026" related={{ path: "/privacy", label: "Privacy Policy" }}>
<section id="acceptance" tabIndex={-1}>
              <h2>
                <span>§ 1.0</span> Acceptance of Terms
              </h2>
              <p>
                By creating an account, signing in via Google, or otherwise using VaultDrive, you agree to these Terms of Service. If you do not accept these terms, please do not use VaultDrive.
              </p>
            </section>

<section id="security" tabIndex={-1}>
              <h2>
                <span>§ 2.0</span> Account Security & Credentials
              </h2>
              <p>
                You're responsible for keeping your account credentials and active sessions confidential. Any activity from an authenticated session on your account will be attributed to you.
              </p>

              {/* Callout box */}
              <div>
                <div>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  Session Security
                </div>
                <p>
                  Changing your password keeps this browser signed in and revokes your other sessions. Requests using those sessions or their private file tickets are rejected.
                </p>
              </div>
            </section>

<section id="ownership" tabIndex={-1}>
              <h2>
                <span>§ 3.0</span> File Ownership & Zero-Access
              </h2>
              <p>
                <strong>You own the files you upload</strong> to VaultDrive, including documents, media, and folder structures. VaultDrive claims no ownership, licensing, or distribution rights over your content.
              </p>
              <p>
                We don't sell your data or files for advertising or AI training.
              </p>
            </section>

<section id="storage" tabIndex={-1}>
              <h2>
                <span>§ 4.0</span> Storage Limits & Acceptable Use
              </h2>
              <p>
                Every account gets 1GB of storage. You agree not to misuse the service, including:
              </p>
              <ul>
                <li>Uploading malware or malicious code.</li>
                <li>Transmitting or hosting unlawful content or unauthorized copyrighted material.</li>
                <li>Attempting denial-of-service attacks, automated scraping, or attempting to bypass storage or security limits.</li>
              </ul>
            </section>

<section id="sharing" tabIndex={-1}>
              <h2>
                <span>§ 5.0</span> Link Sharing & Access Control
              </h2>
              <p>
                You control the distribution and revocation of public links and account-based access. Public links have no passcode or configurable expiry. Revocation blocks future requests; it cannot remove copies already downloaded by recipients.
              </p>
            </section>

<section id="deletion" tabIndex={-1}>
              <h2>
                <span>§ 6.0</span> Data Deletion & Trash Recovery
              </h2>
              <p>
                Deleted files move to Trash, where you can restore them. Permanent deletion requests remove file records and request storage removal. Provider failures may require reconciliation; deletion is not an instant erasure guarantee.
              </p>
            </section>

<section id="modifications" tabIndex={-1}>
              <h2>
                <span>§ 7.0</span> Modifications & Inquiries
              </h2>
              <p>
                We may update these terms from time to time. Continued use of your account after changes are published means you accept the updated terms.
              </p>
            </section>
  </LegalDocument>;
}
