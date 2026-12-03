# Documentation

| Page                                  | Answers                                          |
| ------------------------------------- | ------------------------------------------------ |
| [Data structure](./data-structure.md) | What is saved, in which table, and why?          |
| [Data flow](./data-flow.md)           | What happens when someone uploads or edits data? |

## Changing a diagram

The pictures were made with [Archify](https://github.com/tt-a1i/archify) 3.3.4. It is not a dependency of this project.

1. Edit the `.json` file in `diagrams`.
2. Run Archify's `finalize` command to make an HTML page. The type is `erd` or `dataflow`.
3. Run its `export-svg.mjs` script with the theme `auto`, and replace the `.svg` file.
