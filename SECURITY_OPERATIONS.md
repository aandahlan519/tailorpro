# Firebase Spark operations

## What runs on Spark

The web app uses Firebase Authentication, Firestore, and Firebase Hosting. It does not call Cloud Functions for login, orders, or payments. Order creation and payment updates run through Firestore transactions; the rules require each payment document and its matching `paidTotal` update to commit together.

Role custom claims are still server-authoritative. The local Admin SDK script provisions users and backfills existing payment totals. Do not deploy the new Firestore rules until provisioning and the backfill are complete.

Spark limitations:

- User-role provisioning and data migrations are manual Admin SDK operations; the app cannot grant roles.
- Scheduled backups, server-side audit triggers, and Cloud Functions monitoring are unavailable. Managed scheduled exports/backups require billing.
- The client writes best-effort audit records in the same Firestore batch/transaction as supported data changes. These identify the authenticated actor, but are not an immutable, server-attested financial audit log.
- App Check can be configured for the web app and enforced for Firestore from Firebase Console after verifying valid traffic.

## Customer portal and account activation

The customer portal uses Firebase email/password or Google sign-in. Customer accounts are provisioned by an administrator; the public portal does not create accounts or assign roles. Create the account in Firebase Authentication or have the customer sign in with Google once, verify the email, then link it to the existing customer profile with the local Admin SDK command below. The verified email must exactly match the email on that profile. The command assigns the `customer` custom claim and membership; customers can read only their own profile, orders, payments, and active products.

Cloud Functions are not required for this Spark-compatible provisioning flow. Never grant customer roles or edit membership documents from the web client.

To onboard a customer, first ensure their customer profile has the correct email. Create their email/password account in Firebase Authentication and send a password-reset link so they choose their own password, or ask them to sign in with Google once. After the Auth email is verified, use the customer profile ID shown in the app:

```powershell
Set-Location 'C:\Tailor pro\functions'
node scripts\spark-admin.cjs provision-customer customer@example.com cus-customer-id
```

The command refuses unverified accounts, role conflicts, duplicate email matches, and profiles already linked to a different Auth user. Ask the customer to sign out and back in after provisioning.

## One-time setup and rollout

1. Create/verify the Owner and Kasir Firebase Authentication accounts, including verified email addresses. Enable Google as an Authentication provider if those accounts will use Google sign-in.
2. Provide Admin SDK credentials to the local shell only. Use Application Default Credentials or set `GOOGLE_APPLICATION_CREDENTIALS` to a service-account key stored outside the repository. Never commit, copy into the project, or share that key.
3. From PowerShell, provision the roles. Replace the sample email addresses with the accounts in Firebase Authentication:

   ```powershell
   $env:GCLOUD_PROJECT = 'tailor-pro-4cc80'
   $env:GOOGLE_APPLICATION_CREDENTIALS = 'C:\secure\firebase-admin-key.json'
   Set-Location 'C:\Tailor pro\functions'
   node scripts\spark-admin.cjs provision owner@example.com owner
   node scripts\spark-admin.cjs provision cashier@example.com kasir
   ```

4. Backfill `paidTotal` and `lastPaymentId` from existing payment documents before enabling the rules:

   ```powershell
   node scripts\spark-admin.cjs backfill-paid-total
   ```

   The command is safe to rerun. It stops without writing if it finds invalid, orphaned, or overpaid payment data; resolve those records before continuing.

5. Build and deploy only Firestore rules and Hosting. This deliberately does not deploy Functions:

   ```powershell
   Set-Location 'C:\Tailor pro'
   npm.cmd run build
   firebase.cmd deploy --only firestore:rules,hosting --project tailor-pro-4cc80
   ```

6. Ask each provisioned user to sign out and sign in again so Firebase refreshes their custom-claims token. Verify Owner and Kasir access separately.
7. Register the web app with the score-based reCAPTCHA Enterprise (Fraud Defense) provider. Restrict its key to the production hosting domain, leave domain verification enabled, and set its public site key as `VITE_FIREBASE_APPCHECK_SITE_KEY` in `.env.local`. Rebuild and deploy Hosting, then verify valid App Check traffic while enforcement remains off. Enable Firestore enforcement only after token validity is confirmed.

If existing users lose access after the rules deploy, check the Firebase Auth custom claims and the matching `tenants/dahlan-tailor/users/{uid}` membership document with an Admin SDK credential. Do not weaken the rules or add a client-side role fallback.

## Repeatable administration

The provisioning command is:

```powershell
node scripts\spark-admin.cjs provision <email> <owner|kasir>
node scripts\spark-admin.cjs provision-customer <email> <customerId>
```

The backfill command can be rerun after importing legacy orders/payments:

```powershell
node scripts\spark-admin.cjs backfill-paid-total
```

Changing a user's role requires rerunning `provision` with the desired role. The script updates the tenant membership and custom claim as one administrative procedure; the user must sign in again to receive the new claim.

## Backups, logs, and upgrade path

Spark does not provide the scheduled Cloud Functions backup or server-side audit triggers in this project. Keep an independently verified backup and recovery process appropriate to the data's importance; automated managed Firestore exports/backups require a billing-enabled plan. Do not treat client audit records as tamper-proof records of financial activity.

The existing `functions` source is retained for a future billing-enabled deployment, but the Spark deployment commands above intentionally omit it. Review and test that backend before switching plans; do not deploy it as part of the Spark rollout.

## Tests

Run unit tests:

```powershell
npm.cmd test
```

Run direct Firestore authorization tests against the local emulator:

```powershell
npm.cmd run test:security
```

The rules tests cover tenant isolation, role boundaries, protected role documents, atomic payment updates, initial payments, and overpayment rejection.
