# QuotePro

QuotePro is a quotation management workspace based on the existing QuotePro app. It keeps the quotation editor, customer records, document formats, live preview, print/PDF and Word export, image uploads, local backup, and optional Firebase sync.

The new Vite shell provides React, TypeScript, React Router routes, Tailwind CSS, Lucide icons, responsive navigation, and an optional Firebase sign-in gate. The existing quotation engine is retained in `legacy-app.html` so saved data formats and business workflows continue to work.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

1. Open this project folder in a terminal.
2. Install dependencies:

   ```sh
   npm ci
   ```

3. Start the development server:

   ```sh
   npm run dev
   ```

4. Open the local URL printed by Vite.

The app uses device-local storage by default. Use the Settings screen to export a JSON backup before changing browsers or devices.

## Firebase cloud sync (optional)

QuotePro reads Firebase web settings from Vite during the build. The standalone `app.js` file does not configure the React app. The API key, auth domain, project ID and app ID are required. If any are missing, **Formats & sync** lists the missing names and keeps backup available in local mode. For a fresh checkout, copy `.env.example` to `.env.local` and fill in the settings from your Firebase web app.

```dotenv
VITE_FIREBASE_API_KEY=your-web-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
```

These `VITE_` values are public web configuration. Never add service account JSON, private keys, or admin credentials. Keep local environment files out of GitHub.

1. Before switching from local mode, use **Formats & sync → Export Backup (.json)** on each device with saved quotes.
2. Enable **Authentication → Sign-in method → Email/Password** in Firebase and create your user under **Users**. An Authentication error such as `CONFIGURATION_NOT_FOUND` means the project setup needs attention before you deploy.
3. Check the default Firestore database. Review its current rules before publishing any changes. The included rules allow every authenticated account to use the same three collections. For a private workspace, restrict access to the intended Firebase user IDs. Preserve rules for any other apps sharing the database.
4. Restart Vite after changing local values. In Vercel, import the six variables under **Settings → Environment Variables** for **Production** and redeploy. Configure Preview separately if needed.
5. Sign in first on the device with your original quotes. When all three cloud locations are empty, QuotePro uploads the original device data before starting live updates. If the cloud already has data, it takes precedence. The original device database remains available through **Export pre-sync backup**. Compare both exports before importing a backup, since matching IDs can overwrite existing records.
6. **Force Sync Now** requires a server response. Check the status under **Formats & sync** if the connection fails. The button stays disabled when cloud sync is unconfigured.

To apply Firestore rules with the Firebase CLI:

```sh
npm install --global firebase-tools
firebase login
firebase use YOUR_FIREBASE_PROJECT_ID
firebase deploy --only firestore:rules
```

Alternatively, paste `firestore.rules` into **Firebase Console → Firestore Database → Rules** and publish.

## Firestore rules editor

Open **Firebase rules** in the sidebar and connect a Google account with Firebase Rules IAM permissions for the configured project. The editor loads the published rules for the default Firestore database. Edit the source, validate it, review the changes and select **Publish rules**. Firebase applies published rules to requests from all apps using that database. Propagation can take several minutes.

Google sign-in must be enabled in Firebase Authentication, and the website hostname must be listed under Authentication → Settings → Authorized domains. The Google account needs permission to read and publish Firebase Rules. Its OAuth access token is held in memory for the editor session. Disconnect or leave the page to discard it. Validation creates an unpublished ruleset. The editor checks for a newer release before publishing and can restore the previous draft during the session.

The editor manages Firestore rules only. Realtime Database and Storage rules are outside its scope. Keep a copy of your rules in source control and review access restrictions before publishing.

## Type check and production build

```sh
npm run typecheck
npm run build
npm run preview
```

Vite generates `dist/` during the build. The source works from a clean Git checkout without any prebuilt files.

## Update the existing GitHub and Vercel project

1. Export a JSON backup on the browser holding the original quotes before enabling cloud sync.
2. Set the six Firebase variables above in **Vercel → Settings → Environment Variables → Production**. Use the separate environment file only in Vercel. Verify Firebase Email/Password sign-in and Firestore access first.
3. Extract the source ZIP. Copy its contents directly into the repository root, keeping `package.json`, `vercel.json`, `.gitignore` and `index.html` together. Skip the ZIP itself. Commit and push the updated source files to the branch linked to Vercel.
4. Vercel uses the Vite preset in `vercel.json`, runs `npm run build` and serves the generated `dist/`. Use the repository root as the Vercel project root. Redeploy if you changed environment variables after the build.
5. Open `/settings` in the original browser, sign in and check **Formats & sync → Force Sync Now**.

## Project files

All authored files are in the project root. `dist/` and `node_modules/` are generated by Vite and npm and are excluded from GitHub.
