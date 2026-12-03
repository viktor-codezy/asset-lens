# Data structure

![Database tables and how they connect](./diagrams/data-structure.svg)

A `?` after a type means the value may be empty.

## Tables

| Table                  | One row is                                              | Must be unique                         |
| ---------------------- | ------------------------------------------------------- | -------------------------------------- |
| `asset_import`         | One uploaded file                                       |                                        |
| `import_sheet`         | One table found in the file. A sheet can hold several   | `asset_import_id` + `position`         |
| `column_mapping`       | The meaning of one column                               | `import_sheet_id` + `column_index`     |
| `asset`                | One device                                              | `import_sheet_id` + `source_row_index` |
| `asset_storage`        | One group of equal drives in a device, such as 4 x 2 TB | `asset_id` + `position`                |
| `asset_field_evidence` | Where one value came from, and how sure the app is      | `asset_id` + `field_name`              |
| `learned_mapping`      | A column meaning the app was asked to remember          | `normalized_header`                    |
| `app_user`             | One account                                             | `email`, always in lower case          |

TypeORM also keeps a `schema_migration` table, which lists the migrations already run.

## How they connect

- Each line is a foreign key with `ON DELETE CASCADE`. Deleting an import deletes everything under it.
- `learned_mapping` stands alone, so remembered choices survive when an import is deleted.
- `app_user` stands alone, because signed-in people share the same imports.

## Why it looks like this

- **The original cells are saved in `raw_cells`, not the file.** The app can read a sheet again when a column is corrected.
- **Evidence has its own table.** Every value keeps its source cell, score and reason.
- **`serial_number` is not unique.** Real files contain duplicates. The app warns about them instead of rejecting the file.
- **`is_computer` can be empty.** Empty means the app could not decide.
- **`extra_fields` is JSON.** Files contain useful columns nobody can predict.
- **Primary keys are UUIDv7.** They cannot be guessed easily, and new ones sort after old ones.
- **Drive sizes use 1 TB = 1000 GB.** RAM uses 1 GB = 1024 MB.
- **Warnings are not saved.** They are worked out each time, because an edit can change the warnings of other assets.

Postgres also checks the values: for example, RAM must be above zero and confidence must be between 0 and 1.
