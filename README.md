# Mars Watch

[Explore the orbital survey](https://gazhenko.dev/mars/)

Mars Watch tracks unusual terrain in Mars Reconnaissance Orbiter imagery. Open **Ridge and mound** to compare the same terrain in 2008, 2019 and 2024. The scan log links to mission records, previews and raw products.

A shape alone cannot establish an artificial origin. The method page explains the selection criteria and image processing. [Survey instructions](survey/README.md) cover the screening tools and how to add a finding.

## Development

Use Node.js 22.13 or newer and run `npm ci`. Start the local app with `npm run dev`. Run `npm test` for the server build and survey checks.

## GitHub Pages

Pushes to `main` build, test and deploy the static site with [GitHub Actions](https://github.com/gazhenko/mars/actions/workflows/pages.yml). The daily survey publishes its reviewed data to `public/survey/` in one commit. This includes both scan logs, the catalog summary, findings, crop coordinates and the corresponding WebP images. The archive cache stays outside Git. A run with no changes skips the commit.

Run `npm run build:pages` followed by `node --test tests/pages.test.mjs` to verify the export in `out/`. For a different deployment, set `PAGES_URL` to the full site URL including the trailing slash before running both commands.

## Image credits

- CTX imagery courtesy of NASA/JPL-Caltech/MSSS. [Mars Orbital Data Explorer](https://ode.rsl.wustl.edu/mars/)
- HiRISE imagery courtesy of NASA/JPL-Caltech/University of Arizona. [HiRISE archive](https://hirise.lpl.arizona.edu/)
- Header adapted from the [Viking global mosaic](https://science.nasa.gov/photojournal/global-color-views-of-mars/). The social preview is an illustration.

Mars Watch is an independent project.
