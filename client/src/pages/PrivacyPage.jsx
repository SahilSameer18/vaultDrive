import LegalDocument from "../components/public/LegalDocument";

const SECTIONS = [
  { id: "principle", title: "1. Core Privacy Principle" },
  { id: "collection", title: "2. Information We Collect" },
  { id: "handling", title: "3. How Your Files Are Stored" },
  { id: "sharing", title: "4. Sharing & Access" },
  { id: "rights", title: "5. Your Data, Your Control" },
];

export default function PrivacyPage() {
  return <LegalDocument title="Privacy Policy" sections={SECTIONS} updated="Last updated: December 2026" related={{ path: "/terms", label: "Terms of Service" }}>
<section id="principle" tabIndex={-1}>
              <h2>
                <span>§ 1.0</span> Core Privacy Principle
              </h2>
              <p>
                At VaultDrive, <strong>your data belongs to you</strong>. We don't sell your data or files, and we don't scan your files for advertising purposes.
              </p>
            </section>

<section id="collection" tabIndex={-1}>
              <h2>
                <span>§ 2.0</span> Information We Collect
              </h2>
              <p>
                We collect only what we need to run the service:
              </p>
              
              <div>
                <div>
                  <div>
                    Identity & Auth
                  </div>
                  <p>
                    Name, email address, and your password, which is hashed with bcrypt before storage. Plaintext passwords never touch our logs.
                  </p>
                </div>

                <div>
                  <div>
                    File Metadata
                  </div>
                  <p>
                    File sizes, types, and folder structure — what we need to show your files and folders in the dashboard.
                  </p>
                </div>
              </div>
            </section>

<section id="handling" tabIndex={-1}>
              <h2>
                <span>§ 3.0</span> How Your Files Are Stored
              </h2>
              <p>
                Files are uploaded directly over HTTPS to our cloud storage provider. Files are not end-to-end encrypted — this lets us provide previews, downloads, and sharing links — but access to a file is restricted to you and anyone you explicitly share it with.
              </p>

              {/* Callout box */}
              <div>
                <div>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Access Control
                </div>
                <p>
                  Only you, or recipients with a valid, unrevoked share link, can access a file.
                </p>
              </div>
            </section>

<section id="sharing" tabIndex={-1}>
              <h2>
                <span>§ 4.0</span> Sharing & Access
              </h2>
              <p>
                Anyone with an active public link can access its file. Public links have no passcode or configurable expiry. You can revoke a link or remove account-based access to stop future requests. Recipients may retain copies they already downloaded. Office previews may send the document URL to Google Viewer.
              </p>
            </section>

<section id="rights" tabIndex={-1}>
              <h2>
                <span>§ 5.0</span> Your Data, Your Control
              </h2>
              <p>
                You can restore items from trash or request permanent deletion through the app. Storage-provider failures may require deletion to be retried. Self-service account closure is not currently available.
              </p>
            </section>
  </LegalDocument>;
}
