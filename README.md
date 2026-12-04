# Asset Lens

Upload a messy IT spreadsheet. Get one clean list of laptops, desktops and servers.

The main idea: **every value can be checked.** Click an asset to see its original spreadsheet row, which cells each value came from, and how sure the app is.

## Demo

[![Sign in, upload a file, review and correct the result](docs/demo/asset-lens-demo.gif)](docs/demo/asset-lens-demo.mp4)

Click the picture to open the [full video](docs/demo/asset-lens-demo.mp4) (67 seconds, no sound).

## Run it

You need Docker. Nothing else.

```bash
docker compose up --build
```

Open http://localhost:3000 and sign in with the demo account in [.env.example](.env.example). The API docs are at http://localhost:3001/docs.

### Develop

You need Node 24, pnpm 11 and Docker.

```bash
pnpm install
docker compose up -d --wait postgres
pnpm turbo run build --filter=@asset-lens/api
pnpm --filter @asset-lens/api migration:run
USER_EMAIL=you@example.com USER_PASSWORD=your-long-password pnpm --filter @asset-lens/api user:create
pnpm dev
```

## How it works

1. **Read** every sheet of an `.xlsx`, or a `.csv` with any common separator or text encoding.
2. **Find the tables.** Headers can be on any row, span two rows or be missing. A sheet can hold several tables, or a sideways one.
3. **Understand each column** from its name (synonyms, typos, some Vietnamese, German and French) _and_ from its values. "Misc 1" full of "16GB" is RAM.
4. **Split cells** such as `HP EliteBook 840 G8 / i5 / 16GB / 256GB SSD / 14in`.
5. **Tidy values.** `16 gig`, `16GB` and `16384 MB` all become 16 GB.
6. **Classify** each row as a computer, not a computer, or not sure. Totals and section headings are left out, and listed so you can check.
7. **Explain.** Each value keeps its source cell, a confidence score and a reason.

If a column is wrong, **Fix columns** reads the sheet again. The app can remember your choice for future files.

## Structure

| Folder                       | What it does                                                    |
| ---------------------------- | --------------------------------------------------------------- |
| `apps/web`                   | Next.js user interface                                          |
| `apps/api`                   | NestJS API, TypeORM and Postgres                                |
| `packages/extraction-engine` | Reads and understands files. Plain TypeScript with no framework |
| `packages/contracts`         | Types and formatting shared by both apps                        |
| `fixtures`                   | Sample files used by the tests                                  |

More detail, with diagrams: [data structure](docs/data-structure.md) and [data flow](docs/data-flow.md).

## Decisions

- **Rules instead of an LLM in the app.** Results are fast, free, repeatable and cannot be invented. Company data stays on your own servers. The cost: very unusual wording may need the Fix columns screen. An LLM could later suggest meanings for low-confidence columns only.
- **Separate engine.** It can be tested without a server or database.
- **Serial numbers are not unique in the database.** Real files contain duplicates. We report them instead of rejecting the file.
- **The database is optional for reading.** If it is down, people who are already signed in can still upload, review and download.
- **Original cells are saved, not the file.** That is enough to read a sheet again after a mapping change.
- **No queue or file storage yet.** Files are limited to 10 MB and 20,000 rows, so they are handled in one request.

## Sign-in

- There is no sign-up page. `user:create` makes an account, or changes its password.
- Passwords are hashed with Argon2id. The JWT lasts 8 hours and sits in an `httpOnly`, `SameSite=Strict` cookie.
- Every API route needs a sign-in, except login, logout and health.
- Ten login attempts per account are allowed each minute. The count is kept in memory, so several API servers would need a shared store.
- Signed-in people share the same imports. There are no roles.
- Signing out clears the cookie, but a copied token stays valid until it expires. Changing `JWT_SECRET` ends every session.

## Database

Tables use singular names. `synchronize` is off, and every change goes through a generated migration:

```bash
pnpm --filter @asset-lens/api migration:generate src/database/migrations/YourChange
pnpm --filter @asset-lens/api migration:run
pnpm --filter @asset-lens/api migration:revert
pnpm --filter @asset-lens/api migration:check
```

TypeORM compares `CHECK` rules by name only. If you change a rule, rename it too, for example `ck_asset_type_v2`.

## Tests

| Command                                     | What it checks                       | Needs                  |
| ------------------------------------------- | ------------------------------------ | ---------------------- |
| `pnpm test`                                 | Engine, API and web unit tests       | Nothing                |
| `pnpm test:integration`                     | API and migrations on real Postgres  | Postgres from Compose  |
| `pnpm --filter @asset-lens/web test:e2e`    | Main user journeys in a browser      | The full Compose stack |
| `pnpm --filter @asset-lens/web test:visual` | Screenshots of the five main screens | The full Compose stack |

Before the first browser test, run `pnpm --filter @asset-lens/web exec playwright install chromium`.

To accept a new look, add `--update-snapshots` to the screenshot command. CI has two files: `backend.yml` and `frontend.yml`.

Integration tests use a separate database, `asset_lens_test`, which is recreated each time.

## Known limits

- `.xls`, password-protected files and pictures of tables are not supported.
- A file with no headers and no units is partly guesswork. Those values are marked for checking.
- Reading a sheet again replaces manual edits in that sheet. The app warns first.
- Docker Compose opens ports on this computer only. Before going online, use https, `COOKIE_SECURE=true`, your own `JWT_SECRET` and a new account.
- `sample_assets_1_recreated.xlsx` was retyped from screenshots of the sample.

## Use of AI

Claude Code wrote the code, tests and this README from the author's decisions on the stack and database design. The interface follows general principles from the [Taste Skill](https://www.tasteskill.dev/) design guide, which is not installed. The app itself does not use an LLM.
