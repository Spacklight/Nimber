# GitHub Setup — Execution Repository & Secrets

## 1. Create the Private Execution Repository

1. Create a new **private** repository on GitHub (for example `nimbus-os-runner`).
2. Copy the `.github/workflows/*.yml` files from this project into `.github/workflows/` on the default branch (`main`).

## 2. Create a Least-Privilege Fine-Grained Personal Access Token

In GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens**:

- **Resource owner**: Your GitHub account.
- **Repository access**: **Only select repositories** → select `nimbus-os-runner` (plus any private project repos you want Git Manager to access).
- **Repository permissions**:
  - **Actions**: Read and write (for workflow dispatch, cancellation, and artifact downloads)
  - **Contents**: Read and write (for project file syncing & branches)
  - **Issues / Pull requests**: Read and write (optional, for Git Manager Issues/PR tabs)
  - **Metadata**: Read-only

## 3. Configure Worker Secret (Never in Browser Code)

```bash
npx wrangler secret put GITHUB_TOKEN
```

Update `[vars]` in `wrangler.toml`:

```toml
GITHUB_OWNER = "your-github-username"
GITHUB_EXECUTION_REPO = "nimbus-os-runner"
GITHUB_DEFAULT_BRANCH = "main"
```

## 4. Test Dispatch & Artifacts

1. Open **Terminal** or **Android Studio** inside Nimbus OS.
2. Submit a job (e.g. `android-build` or `python-execution`).
3. Verify the workflow run appears in **Git Manager → Actions** and **System Monitor**.
4. Download generated ZIPs or APKs via `/api/v1/github/runs/:id/artifacts`.
