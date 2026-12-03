# Data flow

## Uploading a file

![The path of an uploaded file](./diagrams/data-flow.svg)

1. **Upload.** The browser sends the file. Next.js passes `/api` requests on to NestJS.
2. **Check.** NestJS checks the session cookie and the 10 MB limit.
3. **Read.** The engine reads the file in memory. The file is never written to disk.
4. **Find tables.** It looks for headers, several tables in a sheet, and sideways tables.
5. **Map columns.** It uses remembered choices first, then column names and values.
6. **Extract.** Each row becomes an asset. Each value gets a score and a reason.
7. **Save.** Everything is saved in one transaction: all of it, or nothing.
8. **Respond.** The API reads the import back, adds warnings and sends JSON.

## When something goes wrong

| Problem              | What happens                                              |
| -------------------- | --------------------------------------------------------- |
| Not signed in        | 401. The web app opens the sign-in page                   |
| File over 10 MB      | Refused, and nothing is saved                             |
| File cannot be read  | A clear message. The import is listed as failed           |
| No assets found      | The import is saved, and the user can choose the columns  |
| Database unavailable | The result is shown but not saved. Nobody new can sign in |

## Fixing a column

1. The user picks the right meaning: `PATCH /imports/:importId/mapping`.
2. The API loads the cells saved in `raw_cells`.
3. The engine extracts the sheet again with the new meaning.
4. One transaction replaces that sheet's columns and assets. **Manual edits in the sheet are lost**, and the app warns first.
5. If asked, the same transaction saves the choice in `learned_mapping`.

## Editing a value

1. The browser sends only the changed values: `PATCH /assets/:assetId`.
2. One transaction saves them and marks their evidence as "Edited by you".
3. The API returns the whole import, because duplicate warnings on other assets may change.

## Downloading

The download buttons build the CSV or JSON in the browser, so they work without a database. `GET /imports/:importId/export` offers the same formats to other programs. Cells that look like formulas are made safe in CSV.

## Signing in

1. The API compares the password with the Argon2id hash in `app_user`.
2. It sends a signed JWT in a cookie that page scripts cannot read. It lasts 8 hours.
3. Later requests are checked by signature, without asking the database.
