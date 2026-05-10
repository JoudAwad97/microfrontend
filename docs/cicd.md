# Independent CI/CD

The post's deployment principle is: each remote owns its own pipeline and the shell does not redeploy when a remote changes.

## Workflow Shape

```mermaid
flowchart TD
  Push[Git push] --> Changed{Changed path}
  Changed -->|apps/shell/**| Shell[deploy-shell.yml]
  Changed -->|apps/dashboard/**| Dashboard[deploy-dashboard.yml]
  Changed -->|apps/profile/**| Profile[deploy-profile.yml]
  Changed -->|apps/cart/**| Cart[deploy-cart.yml]
  Changed -->|packages/**| All[validate affected apps]
  Dashboard --> Runtime[Shell loads new remoteEntry.js at runtime]
  Profile --> Runtime
  Cart --> Runtime
```

## Cache Rule

Remote chunks can be cached for a year when their filenames are content-hashed:

```bash
aws s3 sync apps/dashboard/dist/ s3://$S3_BUCKET/dashboard/ \
  --cache-control "public, max-age=31536000, immutable" \
  --exclude "remoteEntry.js"
```

`remoteEntry.js` keeps the same filename across deploys, so it must stay fresh:

```bash
aws s3 cp apps/dashboard/dist/remoteEntry.js \
  s3://$S3_BUCKET/dashboard/remoteEntry.js \
  --cache-control "no-cache, no-store, must-revalidate"
```

Then invalidate only the remote entry:

```bash
aws cloudfront create-invalidation \
  --distribution-id "$CF_DISTRIBUTION_ID" \
  --paths "/dashboard/remoteEntry.js"
```

Shared package changes should trigger all affected app pipelines because `packages/contracts` and `packages/ui` are part of the runtime contract between shell and remotes.
