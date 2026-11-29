# Deployment guide

## 1. Supabase project

Use the existing CubeSMP Supabase project. PostgreSQL schema, initial catalog, and Storage buckets have already been provisioned.

- `payment-proofs`: private; only the server can upload and create signed review URLs.
- `product-images`: public read-only images; uploads are server-side.
- `site-assets`: public read-only site branding; uploads are server-side.

## 2. Configure environment

Copy `apps/web/.env.example` to `apps/web/.env` and configure:

- `SUPABASE_URL`: CubeSMP project URL.
- `SUPABASE_SECRET_KEY`: server-only Supabase secret key from Project Settings → API Keys. Never expose this key to the browser or use a `NEXT_PUBLIC_` prefix.
- `DATABASE_URL`: Supabase pooler connection string for application runtime.
- `DIRECT_URL`: direct PostgreSQL connection string for Prisma migrations.
- `APP_URL`: public web application origin.
- `SESSION_SECRET`: at least 32 random characters.
- `OWNER_BOOTSTRAP_EMAIL`, `OWNER_BOOTSTRAP_PASSWORD`, and `OWNER_BOOTSTRAP_MINECRAFT_NAME`.
- `BRIDGE_SHARED_SECRET`: at least 32 random characters; must match the Paper plugin config.

Use the database password you configured for the Supabase project. The connector does not expose database passwords or server secret keys. Store all production values in your hosting provider's secret manager, never in Git.

## 3. Install and baseline Prisma

From the repository root:

```bash
pnpm install
pnpm --filter @cubesmp/web db:generate
```

The CubeSMP Supabase database was provisioned directly before the web runtime was connected. On its first deployment only, baseline Prisma's migration history without rerunning the initial SQL:

```bash
pnpm --filter @cubesmp/web exec prisma migrate resolve --applied 20261127000000_init
pnpm --filter @cubesmp/web exec prisma migrate resolve --applied 20261127150000_supabase_storage_security
pnpm --filter @cubesmp/web exec prisma migrate resolve --applied 20261127160000_supabase_index_and_function_hardening
```

After the baseline, use `pnpm --filter @cubesmp/web db:deploy` for future committed migrations. Do not run `prisma migrate dev` against production.

## 4. Create the first Owner

Set `OWNER_BOOTSTRAP_EMAIL`, `OWNER_BOOTSTRAP_PASSWORD`, and `OWNER_BOOTSTRAP_MINECRAFT_NAME` in the web app environment, then run:

```bash
pnpm --filter @cubesmp/web owner:create
```

Remove the bootstrap variables from the normal runtime environment after use.

## 5. Configure store and payment methods

Sign in as Owner, open Admin → Store management, and edit the sample PHP prices, product benefits, images, and delivery commands. The starter values are examples only.

Open Payment settings to configure GCash and Maya account names, numbers, QR codes, and instructions, then enable the methods. No payment gateway is connected: each payment remains pending until a human administrator checks the receipt and approves or rejects it.

## 6. Deploy the website

### Vercel deployment

1. Push the application branch to GitHub and import `veyl-dev/CubeSMP` in Vercel.
2. In **Project Settings → General**, set **Root Directory** to `apps/web`. Enable **Include files outside the Root Directory** because the pnpm workspace and shared lockfile/configuration live at the repository root.
3. Keep the Framework Preset as **Next.js**. The repository includes `apps/web/vercel.json`; it installs the pnpm workspace from the repository root and runs Prisma Client generation before the Next.js production build. Do not set a custom output directory.
4. Add the following variables under **Project Settings → Environment Variables** for Production (and Preview if you want preview deployments to use a separate/test database):

   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY` (server-only; never prefix with `NEXT_PUBLIC_`)
   - `DATABASE_URL` (Supabase Transaction Pooler, port `6543`, with `pgbouncer=true&connection_limit=1`)
   - `DIRECT_URL` (direct PostgreSQL connection, used for migrations only)
   - `APP_URL` (your final `https://...vercel.app` domain or custom domain)
   - `SESSION_SECRET` (at least 32 random characters; use a different value for Preview)
   - `BRIDGE_SHARED_SECRET` (at least 32 random characters; must match the Paper plugin config)
   - `MINECRAFT_SERVER_HOST=play.cubyn.xyz`
   - `MINECRAFT_SERVER_PORT=25596`

   `OWNER_BOOTSTRAP_EMAIL`, `OWNER_BOOTSTRAP_PASSWORD`, and `OWNER_BOOTSTRAP_MINECRAFT_NAME` are only needed temporarily when creating the first Owner. Do not leave the bootstrap password in the deployed runtime environment.
5. Before the first deployment, baseline the existing Supabase database migration history using the three `prisma migrate resolve --applied ...` commands in section 3. Run them from a trusted local environment with the production `DIRECT_URL`; do not put database passwords in Git or run `prisma migrate dev` on production.
6. Deploy. After deployment, open the Vercel URL and verify the homepage, `/api/server-status`, registration/login, account dashboard, image uploads, and an admin-only action. Set the custom domain in Vercel and update `APP_URL` to match it, then redeploy.
7. The Paper Bridge stays on your Minecraft server host, not Vercel. Set `website.url` in its config to the deployed HTTPS website origin and ensure `BRIDGE_SHARED_SECRET` matches. Vercel hosts the Next.js website/API only.

Vercel functions are stateless and may run in multiple instances. Do not store uploads, sessions, or other persistent data on the local filesystem; this app uses Supabase Postgres and Storage for those. Keep `SUPABASE_SECRET_KEY` and database credentials server-side only. Configure Supabase backups and Storage retention for uploaded proof objects.

### Other hosting providers

Build with `pnpm --filter @cubesmp/web build` and run with `pnpm --filter @cubesmp/web start`. Configure HTTPS and provide the same runtime environment variables.

## 7. Install CubeSMP Bridge

Build the plugin:

```bash
mvn -f apps/bridge/pom.xml package
```

Copy `apps/bridge/target/cubesmp-bridge-1.0.0.jar` into the Paper server's `plugins` directory and start the server once. Edit `plugins/CubeSMPBridge/config.yml`:

- `website.url`: public HTTPS origin of the CubeSMP website (no trailing slash).
- `website.api-key`: the same value as `BRIDGE_SHARED_SECRET`.
- `delivery.check-interval`: polling interval in seconds.

Restart or use `/cubesmpbridge reload`.

## 8. Verify end-to-end

Use a staging product and a small test payment. Confirm the player can submit a proof, an administrator can review it, approval creates one delivery job, the Paper plugin receives it, the configured command runs, and the backend records the result and credits the website points ledger when applicable.
