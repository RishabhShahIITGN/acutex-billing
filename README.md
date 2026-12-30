# ACUTEX ENGINEERS — Invoice Generator (`acutex-billing`)

A simple, offline-friendly Tax Invoice Generator built with **React + TypeScript + Vite**, designed to digitally recreate the printed ACUTEX ENGINEERS invoice verbatim on A4 portrait paper.

- **No backend or cloud database required** — all invoices, drafts, saved customers, and settings are stored locally in the browser using **IndexedDB**.
- **Exact integer-paise arithmetic** (`BigInt` rational math) for line amounts, manual overrides, CGST/SGST, and Net Total.
- **Browser print & PDF export** using physical `mm` CSS dimensions and `@media print` / `@page` rules, with automatic multi-page overflow handling and selectable vector text.
- **JSON Backup & Restore** built into **Company Settings** (and quick export from **Invoice History**).

---

## Local Development

Requires **Node.js 20+**. *(On this machine, a portable Node 20 runtime is located at `./.node`, which is gitignored.)*

```bash
npm install
npm test        # Run domain unit tests (Vitest)
npm run build   # Type-check and build dist/
npm run dev     # Start dev server at http://127.0.0.1:5173/acutex-billing/
```

---

## GitHub Pages Deployment Guide

### 1. Create the GitHub repository (`acutex-billing`)

Create a new empty repository named **`acutex-billing`** under your GitHub account (do **not** initialize it with a README, `.gitignore`, or license):

- **Via GitHub website:** Go to https://github.com/new, set Repository name to `acutex-billing`, choose Public (required for GitHub Pages on Free plans), and click **Create repository**.
- **Via GitHub CLI (`gh`):**
  ```bash
  gh repo create acutex-billing --public --source=. --remote=origin
  ```

### 2. Push the project

If you created the repository on the website, connect `origin` and push `main`:

```bash
git remote add origin https://github.com/RishabhShahIITGN/acutex-billing.git
git push -u origin main
```

### 3. Enable GitHub Pages

1. Open `https://github.com/RishabhShahIITGN/acutex-billing/settings/pages`.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
   *(Do not choose "Deploy from a branch".)*

### 4. Deploy the application

Once **GitHub Actions** is selected as the Pages source, `.github/workflows/deploy.yml` runs automatically on every push to `main`:

1. Checks out the repository.
2. Sets up Node.js 20 and installs dependencies (`npm ci`).
3. Runs unit tests (`npm test`).
4. Type-checks and builds `dist/` (`npm run build`) with `base: '/acutex-billing/'`.
5. Uploads `dist/` and publishes it to GitHub Pages.

To trigger a deploy manually at any time: go to the **Actions** tab → **Deploy to GitHub Pages** → **Run workflow**.

Your live site URL will be:
`https://RishabhShahIITGN.github.io/acutex-billing/`

### 5. Update the website after future code changes

Make your edits, test locally, then commit and push to `main`:

```bash
npm test && npm run build
git status
git add .
git commit -m "Describe your change"
git push origin main
```

GitHub Actions will automatically re-test, rebuild, and redeploy within ~1 minute.

---

## Important Notes

- **IndexedDB storage is per browser & per site URL:** Invoices saved locally at `http://127.0.0.1:5173` are separate from invoices saved at `https://<username>.github.io/acutex-billing/`. Use **Export JSON Backup** and **Restore from JSON Backup** (under **Company Settings**) to move data between browsers, devices, or URLs.
- **Saving as PDF:** Click **Download / Save as PDF**, select **Save as PDF**, enable **Background graphics** (so the pale table header tint prints), and disable **Headers and footers**.
- **Repository name change:** If you ever rename the repository, update `base` in `vite.config.ts` to `'/<new-repo-name>/'` and push again.
