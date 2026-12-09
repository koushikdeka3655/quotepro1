# QuotePro — Vercel-ready static site

This is the current QuotePro single-page app copied from the published Blogspot source, with responsive sizing fixes for the dashboard chart and form grids. It is a static HTML site; no build step or package install is required.

## Deploy with Vercel

1. Put this folder in a Git repository and import that repository into Vercel, or run the Vercel CLI from this folder.
2. Set the project root to this folder.
3. Choose **Other** as the framework preset.
4. Leave the build command empty and set the output directory to **.** (the project root).
5. Deploy.

CLI alternative: run `vercel --prod` from this folder.

## Firebase data

The app keeps its existing browser-side Firebase configuration and Firestore collections, so the Vercel copy connects to the same cloud data as the Blogspot version. The Firebase web configuration is public client configuration, not a server credential. Set Firestore Security Rules for the intended users before making the Vercel URL public; this app does not add sign-in or server-side access control.

## Local preview

From this folder run `python -m http.server 4173`, then open `http://localhost:4173`.
