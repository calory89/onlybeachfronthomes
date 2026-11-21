# Publishing onlybeachfronthomes.com

Push to `main`. `.github/workflows/deploy.yml` builds, checks and publishes.
It supports two targets and uses whichever has its secrets set, so the host can change
without touching the code.

## Target A — Cloudflare Pages (same stack as ecobeachcity.com)

Repository secrets needed (the same two values already in `calory89/claude-ops`):

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Settings, then Secrets and variables, then Actions, then New repository secret.
The workflow runs `wrangler pages deploy public --project-name=onlybeachfronthomes`.

For the domain itself the zone has to be on Cloudflare. Copy the existing DNS across
first, especially `MX` and the SPF `TXT`, or email to @onlybeachfronthomes.com stops.
Only then change the nameservers at the registrar.

## Target B — the current host (RaiolaCP, 91.134.186.54)

Nothing about DNS changes. Secrets needed:

- `FTP_HOST` — the server hostname
- `FTP_USER`, `FTP_PASSWORD` — the FTP account the panel generates for the domain

The workflow uploads `public/` into `web/onlybeachfronthomes.com/public_html/`.

## Rolling back

Every publish is a commit. `git revert <sha>` and push: the Action republishes the
previous state. The server holds no state the repository does not.

## What not to do

- Do not edit `public/index.html`. It is generated and ignored by git.
- Do not run a global find-and-replace over the built file. That is what broke every
  outbound link and every photo. Edit `src/template.html`.
- Do not upload files through the hosting panel by hand. The repository stops being
  the truth the moment you do.
