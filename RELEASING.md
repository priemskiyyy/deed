# Releasing

The three packages have one version. Each has a tag and a GitHub release of its own: `deed-v0.1.0`, `deed-react-v0.1.0` and `deed-cli-v0.1.0`. A GitHub release starts `publish.yml`: it runs every check, packs all packages, installs the tarballs and uses them, waits for you, and publishes the one of the tag. It is the same file that was checked, and not built again. Nothing else publishes, and a push never does.

`deed` comes first, because the other two need it.

## Before a release

1. Raise the version in the three `package.json` files, in the range for `@priemskiyyy/deed` of the other two, and in the skill. `pnpm verify:release` finds what does not fit.
2. Write `CHANGELOG.md`, with the day of the release in place of `Unreleased`. A release with `Unreleased` stops.
3. Run `pnpm check` and `pnpm test:browser`, merge into `main`, and look at the checks on GitHub.
4. Create the GitHub release with the tag of the core, and approve the job that waits in the environment `npm`. Then do the same for the other two. The job refuses a package whose core is not there yet.

A version such as `0.2.0-beta.1` needs the prerelease box, and gets the tag `next` on npm. A version is never used twice. A mistake gets the next patch.

## The first release

npm can trust a workflow only for a package that exists, so you publish the first version by hand.

### On GitHub

1. Make the repository public. The packages link to it, and provenance needs it.
2. Run the workflow `check` on `main` and wait until it is green. It is the first time that Firefox and WebKit see Deed.
3. Turn on private vulnerability reporting, under Advanced Security. `SECURITY.md` sends people there.
4. Choose GitHub Actions as the source of GitHub Pages, and run the workflow `docs`.
5. Create the environment `npm`, with yourself as its reviewer.

### On npm

1. Put the day in the three headings of `CHANGELOG.md`, and merge that.
2. Run `pnpm test:package` on a clean `main`. It leaves the tarballs in `.artifacts/release`, next to their checksums.
3. Publish them, the core first:

   ```sh
   npm login
   for package in deed deed-react deed-cli; do
     (cd ".artifacts/release/@priemskiyyy/$package" \
       && shasum -a 256 -c SHA256SUMS \
       && npm publish ./*.tgz --access public) || break
   done
   ```

4. Let npm trust the workflow, and nothing else. This needs npm 11.15 or newer, and two-factor authentication on your account:

   ```sh
   for package in deed deed-react deed-cli; do
     npm trust github "@priemskiyyy/$package" --file publish.yml --repository priemskiyyy/deed --environment npm --allow-publish
     npm access set mfa=publish "@priemskiyyy/$package"
   done
   ```

5. Push the three tags without a GitHub release, because a release would publish the same version again:

   ```sh
   for package in deed deed-react deed-cli; do git tag "$package-v0.1.0"; done
   git push origin --tags
   ```

Make the second release a small one. It is the first that goes through the workflow, so look for its provenance on npm.

## What was tried

In December 2026, against a registry that ran only on one machine: the commands of the publishing job, without `--provenance`. The hooks were refused while the core was missing, and a version that was there already was refused too. An empty app then installed all three with TypeScript 7.1, React 19.3 and Zod 4.6, followed [Getting started](docs/getting-started.md) as it stands, compiled, passed its tests, and archived and undid a note in Chrome. The commands `list`, `lock`, `attack` and `stress` ran in it.

GitHub has run none of the workflows, and npm knows nothing of these packages. The environment, the approval, the trust between the two and the provenance were never tried.
