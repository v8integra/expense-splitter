# Expense Splitter

Split shared costs for a trip, a shared flat or a dinner. Add who paid for what and how to split it, and the app shows each person's balance and the fewest payments that make everyone even. Everything stays in your browser: no accounts, no server.

**Use it:** https://v8integra.github.io/expense-splitter/ (live once GitHub Pages is set up; see [Deploy](#deploy-to-github-pages))

Built as build-along #3 with Claude Code, one slice at a time. [`build-log.md`](build-log.md) has the notes from each slice, and [`expense-splitter-plan.md`](expense-splitter-plan.md) is the plan it was built from.

**Documentation:** [`docs/ENGINEERING.md`](docs/ENGINEERING.md) explains how the code fits together, what every module and function does, the exact money rules and their order, the design decisions, a change history by slice tag, and a troubleshooting guide. It's detailed enough to rebuild the app from.

## What it does

- **Groups:** make one for each trip or household (2–20 people). Rename it, change its currency symbol, add, rename or remove people, or delete it.
- **Expenses:** description, amount, date and who paid, split one of three ways:
  - **Equal:** evenly between the people you tick.
  - **Exact amounts:** type each person's share. A counter shows what's left or over, and Save waits until it adds up to the total.
  - **Percentages:** type each person's percent. A counter shows what's left of 100%, and each person's share in money appears beside their percent.
- **Balances:** what each person gets back or owes, in words and color, or **Settled**.
- **Settle up:** the fewest payments that make everyone even ("Sam pays Alex $42.50"). **Mark as paid** records the payment and the balances update. Paying the last one gets a small celebration.
- **Edit and delete** expenses and payments. Deleting always asks first.
- **Backup:** Settings exports everything as a JSON file and imports it again. Import checks the file and asks before replacing your data. You can also clear all data.
- Works on phones and desktops, follows your light or dark setting, and every control works from the keyboard with a screen reader label.

## How the money works

- **All money is whole cents.** `$12.50` is stored as `1250`. Amounts become cents as soon as they're typed and turn back into text only for display, so `0.1 + 0.2` problems can't happen.
- **Shares always add up to the total.** $10.00 split three ways is 334 + 333 + 333 cents. Leftover cents go one at a time to people in the group's order. For percentages, each share is rounded down and the leftover cents go to whoever lost the most in rounding.
- **Balances always add up to $0.00.** A balance is what you paid, minus your shares, plus payments you sent, minus payments you received.
- **Settle up** repeatedly matches whoever owes the most with whoever is owed the most and pays the smaller of the two, so a group of _n_ people never needs more than _n_ − 1 payments.

## Run it yourself

You need [Node.js](https://nodejs.org/) 24 or newer.

```powershell
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with live reload |
| `npm test` | Runs the tests (Vitest) in watch mode; `npm test -- --run` runs them once |
| `npm run typecheck` | TypeScript check, no output files |
| `npm run build` | Type check, then a production build into `dist/` |
| `npm run preview` | Serves the `dist/` build locally |

To try it on your phone, run `npm run dev -- --host` and open the "Network" address on a phone on the same Wi-Fi.

## Deploy to GitHub Pages

The workflow in [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) runs the tests, builds the app and publishes it on every push to `main`. If a test fails, nothing is published.

One-time setup:

1. Push this repo to GitHub.
2. In the repo, open **Settings → Pages**, and under **Build and deployment → Source**, choose **GitHub Actions**.
3. Push to `main` (or run the workflow from the **Actions** tab). When it finishes, the app is at `https://<your-username>.github.io/<repo-name>/`.

The build uses relative paths (`base: './'` in `vite.config.ts`) and keeps each screen in the URL hash (`#/group/…`), so it works under any repo name, and on any other static host, with no server settings.

## How it's built

A short summary; the full engineering document is [`docs/ENGINEERING.md`](docs/ENGINEERING.md).

- Vite + React + TypeScript (strict), plain CSS with variables, and Vitest with React Testing Library. No other libraries.
- **`src/lib/`** holds the rules as pure functions, each with tests: money parsing and formatting, splits, balances, settle-up, storage, groups, expenses, payments and backup.
- **`src/components/`** has one small component per file. **`src/hooks/`** loads and saves the data and keeps the current screen in the URL.
- Data is stored under one localStorage key, `expense-splitter:v1`. Anything loaded or imported is checked first (whole cents, real dates, splits that add up, people who belong to the group). Broken saved data starts the app fresh with a notice and isn't overwritten until you change something.

## License

No license has been chosen yet.
