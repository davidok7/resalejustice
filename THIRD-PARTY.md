# Third-party licences

ResaleJustice is released under the MIT License (see `LICENSE`). It uses the following open-source packages:

## Runtime dependencies

| Package | Version | Licence |
|---|---|---|
| react | 19.3.1 | MIT |
| react-dom | 19.3.1 | MIT |
| react-router-dom | 7.18.8 | MIT |
| zustand | 5.1.0 | MIT |
| pdf-lib | 1.17.1 | MIT |
| exifr | 7.1.3 | MIT |
| date-fns | 4.4.0 | MIT |
| @fontsource-variable/inter | 5.3.2 | SIL Open Font License 1.1 (Inter by Rasmus Andersson) |
| @fontsource/source-serif-4 | 5.3.2 | SIL Open Font License 1.1 (Source Serif 4 by Adobe) |

## Development dependencies

| Package | Version | Licence |
|---|---|---|
| vite | 8.4.4 | MIT |
| @vitejs/plugin-react | 6.3.1 | MIT |
| typescript | 7.1.2 | Apache-2.0 |
| vitest | 5.1.2 | MIT |
| @playwright/test | 1.66.0 | Apache-2.0 |
| @types/node | 26.6.12 | MIT |
| @types/react | 19.3.4 | MIT |
| @types/react-dom | 19.3.0 | MIT |

## Fonts inside generated PDFs

The PDFs use the standard PDF fonts Helvetica and Times (via `pdf-lib` standard fonts). No font files are embedded and no third-party font licence applies to the generated documents.

## Sample images

All images in `public/samples/` and `tests/fixtures/` are fictional, drawn for this project, and released under the same MIT License. Names, order numbers, tracking numbers and messages are invented.
