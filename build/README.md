# Build and development tools

This directory contains the Node.js scripts for local Foundry development, Vite builds, compendiums, and release packaging.

Run the npm commands from the repository root.

| File              | Command                                                             | Purpose                                                                                       |
| ----------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| clean.js          | `npm run clean`                                                     | Clean marked module output while preserving live compendiums                                  |
| packs.js          | `npm run pack` / `npm run unpack`                                   | Compile or extract declared compendiums                                                       |
| link.js           | `npm run link`                                                      | Link the built module to the configured Foundry Data directory                                |
| foundry.js        | `npm run foundry -- --version 14`                                   | Start the selected local Foundry installation                                                 |
| upstream.js       | `npm run upstream:check`                                            | Explicitly compare the reviewed upstream source files                                         |
| check-source.js   | `npm run lint:json`                                                 | Validate JSON, literal identity constants, three-way version equality, and translation source |
| build.js          | `npm run build` / `npm run dev` / `npm run watch` / `npm run stage` | Build the module using Vite                                                                   |
| release.js        | `npm run release:prepare`                                           | Build and package a release in isolated staging                                               |
| check-dist.js     | `npm run check`                                                     | Check the production distribution using freshly compiled packs in temporary storage           |
| verify-package.js | `npm run verify:package`                                            | Verify a built module or release archive                                                      |

## Module identity

Edit the [module identity files](../wiki/development.md#module-identity) directly. Each `src/lang/*.json` file must have a single root key equal to the manifest ID. The build validates and copies the original translation files unchanged.

## Work with one compendium

Select a pack by its exact name in `src/module.json`. To compile the example macro, run

```sh
npm run pack -- --pack scene-transitions-macros
```

Without `--pack`, the command processes every declared pack. Unknown names fail before loading the compendium library. Existing output requires `--force`. Close Foundry and preserve any edits before replacing it.

Pack sources live in packs-src/&lt;pack-name&gt;/ and compiled databases live in dist/&lt;module-id&gt;/packs/. The tools do not apply game-system-specific migrations, reset document ownership, or normalize authored item names.

## Shared implementation

The commands use `config.js` for project paths and module metadata. The build reuses `clean.js` to preserve development compendiums. Release preparation runs `packs.js` against its own staging directory.

The [development guide](../wiki/development.md) covers setup, configuration and verification in Foundry. Build scripts are excluded from the installed module and its release ZIP.
