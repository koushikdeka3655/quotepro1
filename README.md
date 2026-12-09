# QuotePro — Quotation Management

Static web application migrated from `quotepro4.blogspot.com`, refactored for Vercel deployment and responsive across mobile, tablet, and desktop viewports.

## Project Files
- `index.html` — Application shell and views
- `styles.css` — Responsive styles (desktop, tablet `<= 1024px`, mobile `<= 768px`, small phones `<= 360px`) and A4 print rules
- `app.js` — Application logic, Firestore sync, A4 preview scaling, and `.docx` export
- `vercel.json` — Vercel static hosting configuration, SPA rewrites, and security/cache headers
- `favicon.svg` — Site icon

## Deploy to Vercel
1. Using Vercel CLI from this folder:
   ```bash
   npx vercel
   ```
   For production:
   ```bash
   npx vercel --prod
   ```
2. Or push this folder to GitHub/GitLab/Bitbucket and import it in the Vercel dashboard (Framework Preset: **Other**, Build Command: empty, Output Directory: `.`).

## Local Preview
```bash
npm run dev
```
