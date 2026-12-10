# DJ registration form

Next.js form where DJs register for an event. On submit it:

1. checks the hCaptcha token,
2. uploads the optional artist picture to S3,
3. adds a row to a SharePoint list through Microsoft Graph.

The flow lives in `lib/DJFormUseCase.ts`; the services that implement each step are in `services/`.

## Artist picture

Any image size is accepted. The picture goes through two steps:

1. **In the browser** (`workers/imageResize.worker.ts`): a Web Worker decodes the photo, applies its EXIF rotation,
   and re-encodes it as a JPEG of at most 2560 px on the long edge, aiming for 2.5 MB or less. Big phone photos never
   leave the device at full size, and the page stays responsive. Browsers without `OffscreenCanvas` run the same code on
   the main thread.
2. **On the server** (`services/SharpImageProcessor.ts`): nothing from the browser is trusted. `sharp` checks the real
   bytes are a JPEG/PNG/WebP/GIF/AVIF (SVG, HTML and polyglots are refused), rejects images claiming more than
   40 megapixels (decompression bombs), strips all metadata including GPS location, and re-encodes to JPEG before the S3 upload.

Limits live in `lib/image/limits.ts`.

## Local development

```bash
cp .env.example .env   # fill in the values
npm install
npm run dev
```

Or with Docker (no local Node needed):

```bash
docker compose up dev                                              # http://localhost:3000, hot reload, uses .env
docker compose --env-file .env.production --profile prod up --build prod   # http://localhost:3001, production image, uses .env.production
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npx tsx --env-file=.env scripts/sharepoint-columns.ts` | Lists the SharePoint list's columns and checks the app can reach it |
| `npx tsx --env-file=.env scripts/sharepoint-smoke-test.ts` | Creates a "TEST - delete me" item, checks every field, then deletes it |

In Docker, run them with `docker compose exec dev npx tsx scripts/<name>.ts`. After editing `.env`, recreate the container with `docker compose up -d dev` (`restart` keeps the old values).

## SharePoint / Entra ID

The app signs in as itself (client credentials), so it needs an Entra ID app registration:

1. **App registrations → New registration** (single tenant, no redirect URI). Note the client and tenant IDs.
2. **Certificates & secrets → New client secret.** Note its value and expiry date.
3. **API permissions → Microsoft Graph → Application → `Sites.Selected`**, then **Grant admin consent**.
4. Grant the app write access to the one site:
   ```powershell
   Grant-PnPAzureADAppSitePermission -AppId <client-id> -DisplayName "DJ Form" -Site https://<tenant>.sharepoint.com/sites/<Site> -Permissions Write
   ```

Form fields map to list columns by display name in `COLUMN_MAP` (`services/formRepository.ts`); internal names are looked up at runtime.

### Secret expiry reminder

The client secret expires (currently **2027-12-10**). `.github/workflows/secret-expiry.yml` runs daily and, from 30 days
before, opens an issue assigned to the repo owner (GitHub emails you), with more reminders at 14, 7, 3 and 1 days.
After renewing, update the repository variable `AZURE_CLIENT_SECRET_EXPIRES`; the issue then closes itself.
If the secret does expire, the server logs say so explicitly.

## Deployment

Every push to `main` runs lint, type-check, tests, `npm audit` and a build, then publishes a Docker image to
`ghcr.io/<owner>/br_djform` (tags `latest` and the short commit SHA).

The image contains **no secrets**. Public `NEXT_PUBLIC_*` values come from the repository's Actions *variables*;
everything else is passed when the container starts:

```bash
docker pull ghcr.io/<owner>/br_djform:latest
docker run -d -p 3000:3000 --env-file .env.production ghcr.io/<owner>/br_djform:latest
```

## Security checks

- **CI:** `npm audit --audit-level=high` on every push and PR.
- **CodeQL** (`security-extended` queries) on PRs, pushes to `main` and weekly.
- **gitleaks** secret scan on PRs and pushes.
- **Dependency review** on PRs, failing on high-severity additions.
- **Dependabot** weekly updates for npm and GitHub Actions.
