import Link from "next/link";

import { PRIVACY_CONTACT_EMAIL } from "@/lib/contact";
import styles from "./legal.module.css";

const REQUEST_SUBJECT = "HOSTELL account deletion request";
const REQUEST_BODY =
  "Please delete my HOSTELL account.\n\nName:\nEmail used for the account:\nPhone number on the account:\nAccount type (property owner or tenant):";

const mailto = `mailto:${PRIVACY_CONTACT_EMAIL}?subject=${encodeURIComponent(REQUEST_SUBJECT)}&body=${encodeURIComponent(REQUEST_BODY)}`;

export function DeleteAccountInfo() {
  return (
    <div className={styles.page}>
      <article className={`container ${styles.article}`}>
        <h1 className={styles.title}>Delete your HOSTELL account</h1>
        <p className={styles.intro}>
          You can delete your HOSTELL account yourself in the app, or ask us to do it. This page explains both, and what happens to your
          data.
        </p>

        <h2 className={styles.h2}>Option 1: delete it in the app</h2>
        <ol className={styles.list}>
          <li>Open the HOSTELL app and sign in.</li>
          <li>Open your profile (My Profile) and choose <strong>Data &amp; privacy</strong>.</li>
          <li>In the Danger zone, choose <strong>I want to delete my account</strong>.</li>
          <li>Follow the three steps: read what will happen, confirm you understand, then type DELETE and confirm your password (or your Google account).</li>
        </ol>

        <h2 className={styles.h2}>Option 2: ask us to delete it</h2>
        <p className={styles.p}>
          If you cannot use the app, email{" "}
          <a className={styles.link} href={mailto}>
            {PRIVACY_CONTACT_EMAIL}
          </a>{" "}
          from the email address on your account, with your name, phone number and whether you are a property owner or a tenant. We
          will confirm the request and process it.
        </p>

        <h2 className={styles.h2}>What happens to your data</h2>
        <ul className={styles.list}>
          <li>You are signed out, and the account can no longer be used.</li>
          <li>
            <strong>Property owners:</strong> your properties are switched off, so they disappear from the app and from the public
            listings.
          </li>
          <li>
            Your account, properties and stay history are kept so you can sign in again, view your history and restore the account.
          </li>
          <li>
            If you want your personal information permanently erased instead, say so in your email. We will delete or anonymise it,
            except for records we must keep by law or to resolve disputes.
          </li>
        </ul>

        <p className={styles.p}>
          More about how we handle your information is in our <Link className={styles.link} href="/privacy">Privacy Policy</Link>.
        </p>
      </article>
    </div>
  );
}
