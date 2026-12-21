import { PRIVACY_CONTACT_EMAIL } from "@/lib/contact";
import styles from "./legal.module.css";

/** Update this date whenever the policy text changes. */
export const PRIVACY_LAST_UPDATED = "21 December 2026";

export function PrivacyPolicy() {
  return (
    <div className={styles.page}>
      <article className={`container ${styles.article}`}>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.updated}>Last updated: {PRIVACY_LAST_UPDATED}</p>
        <p className={styles.intro}>
          HOSTELL (“we”, “us”) provides the HOSTELL mobile app and the website at hostell.in. They help people discover hostels and PGs,
          and help property owners and residents manage a stay. This policy explains what information we collect, why we collect it,
          who we share it with and the choices you have.
        </p>

        <h2 className={styles.h2}>1. Information we collect</h2>
        <p className={styles.p}>
          <strong>Account information.</strong> When you create an account we collect your name, email address, phone number, gender, and
          whether you are signing up as a property owner or a tenant (hosteller). If you sign in with Google, we receive your name and
          email address from Google. We do not receive your Google password.
        </p>
        <p className={styles.p}>
          <strong>Property and stay information.</strong> Owners can add properties, rooms and beds, and records of the tenants who stay
          with them. Tenants can join a property using an owner’s invite, and the app then holds their stay details, rent and payment
          records, requests to the owner, move-out and stay-change requests, and notifications.
        </p>
        <p className={styles.p}>
          <strong>Reviews.</strong> Residents who joined a property through its owner’s invite can write a review of it. Reviews are
          linked to your account.
        </p>
        <p className={styles.p}>
          <strong>Photos.</strong> If you choose, you can upload photos of a property or its rooms from your camera or gallery. We only
          access the photos you select or take.
        </p>
        <p className={styles.p}>
          <strong>Location.</strong> If you allow it, the app reads your device location once, while you are using it, to fill in a
          property’s address. We do not track your location in the background.
        </p>
        <p className={styles.p}>
          <strong>Usage and device information.</strong> Our website uses privacy-focused analytics and performance measurement to learn
          which pages are visited and how fast they load. The app and our service providers may also log technical information such as
          device type, operating system version and error reports.
        </p>

        <h2 className={styles.h2}>2. How we use information</h2>
        <ul className={styles.list}>
          <li>To create and secure your account and sign you in.</li>
          <li>To show property listings and let owners and residents manage stays, rent records and requests.</li>
          <li>To show reviews from verified residents.</li>
          <li>To send account emails, such as password reset and verification messages, and in-app notifications.</li>
          <li>To keep the service safe, prevent misuse, fix problems and improve the app and website.</li>
          <li>To comply with the law.</li>
        </ul>
        <p className={styles.p}>We do not sell your personal information and we do not use it for third-party advertising.</p>

        <h2 className={styles.h2}>3. Who can see your information</h2>
        <ul className={styles.list}>
          <li>
            <strong>Public listings.</strong> Property details such as photos, location, rent range and sharing options may be shown on
            the website and in the app. Owner contact details are not published on the public website.
          </li>
          <li>
            <strong>Owners and their residents.</strong> A property owner can see the details of tenants of that property, and a tenant
            can see the details of the property they live in and its owner’s contact details, as needed to run the stay.
          </li>
          <li>
            <strong>Reviews.</strong> A review you write is shown with the property it relates to.
          </li>
        </ul>

        <h2 className={styles.h2}>4. Service providers</h2>
        <p className={styles.p}>We use trusted providers to run HOSTELL. They process data only to provide their service to us:</p>
        <ul className={styles.list}>
          <li>Google Firebase (authentication, database and file storage) and Google Sign-In.</li>
          <li>Cloudinary (storing and delivering uploaded property photos).</li>
          <li>Our hosting providers, including Vercel for the website, and analytics and performance tools.</li>
        </ul>
        <p className={styles.p}>
          We may also disclose information if required by law, or to protect the rights, safety and security of our users and service.
        </p>

        <h2 className={styles.h2}>5. How long we keep information</h2>
        <p className={styles.p}>
          We keep your information while your account is active. You can delete your account in the app (Profile, then Data &amp; privacy).
          Deleting it signs you out and switches off your properties, but does not erase your data straight away: your account, properties
          and stay history are kept so you can sign in again, view your history and restore the account. To have your personal information
          permanently erased, email us at the address below and we will delete or anonymise it, except where we must keep certain records,
          for example to meet legal obligations or resolve disputes.
        </p>

        <h2 className={styles.h2}>6. Security</h2>
        <p className={styles.p}>
          Data is sent over encrypted connections and access to it is restricted by account and role. No online service is completely
          secure, so we cannot guarantee absolute security.
        </p>

        <h2 className={styles.h2}>7. Your choices and rights</h2>
        <ul className={styles.list}>
          <li>You can view and update your name and phone number in the app’s profile section.</li>
          <li>You can deny or withdraw location, camera and photo permissions in your device settings. The app still works without them, but you will need to type addresses and cannot add photos.</li>
          <li>
            You can delete or restore your account in the app (see <a className={styles.link} href="/delete-account">how to delete your account</a>). You can also ask us to access, correct or permanently erase your information by emailing{" "}
            <a className={styles.link} href={`mailto:${PRIVACY_CONTACT_EMAIL}`}>
              {PRIVACY_CONTACT_EMAIL}
            </a>
            .
          </li>
        </ul>

        <h2 className={styles.h2}>8. Children</h2>
        <p className={styles.p}>
          HOSTELL is not directed at children under 13, and we do not knowingly collect their personal information. If you believe a
          child has given us information, contact us and we will delete it.
        </p>

        <h2 className={styles.h2}>9. Changes to this policy</h2>
        <p className={styles.p}>
          We may update this policy from time to time. We will change the “Last updated” date above, and where a change is significant we
          will tell you in the app or by email.
        </p>

        <h2 className={styles.h2}>10. Contact us</h2>
        <p className={styles.p}>
          Questions or requests about this policy or your data:{" "}
          <a className={styles.link} href={`mailto:${PRIVACY_CONTACT_EMAIL}`}>
            {PRIVACY_CONTACT_EMAIL}
          </a>
          .
        </p>
      </article>
    </div>
  );
}
