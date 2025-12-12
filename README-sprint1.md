# PR Genius - Sprint 1

AI-powered PR review automation for GitHub repositories.

## Required Secrets

Add these secrets to your GitHub repository:

- `CODERABBIT_API_KEY`: Your CodeRabbit API key
- `VERCEL_KV_URL`: Vercel KV REST API URL (e.g., `https://your-kv-store.kv.vercel-storage.com`)
- `VERCEL_KV_TOKEN`: Vercel KV REST API token

Note: `GITHUB_TOKEN` is automatically provided by GitHub Actions.

## Setup Steps

1. Copy the `.github/` folder to your repository root
2. Add the required secrets to your repository settings
3. Ensure you have a `docs/` folder in your repository root (create if needed)
4. The action will trigger automatically on PR events

## Local Testing

To test the action logic locally:

1. Set environment variables:
```bash
export GITHUB_TOKEN="your_github_token"
export CODERABBIT_API_KEY="your_coderabbit_key"
export VERCEL_KV_URL="your_kv_url"
export VERCEL_KV_TOKEN="your_kv_token"
export GITHUB_EVENT_PATH="path/to/test/event.json"
```

2. Create a test event file with PR data (see examples/)
3. Run: `cd .github/actions/pr-genius && node index.js`

## Expected Outputs

When a PR is opened/updated, the action will:

1. **Post a summary comment** with score and AI review summary
2. **Post inline comments** on specific lines if issues are found
3. **Commit documentation** to `docs/pr-<number>.md` if changelog is generated
4. **Write to Vercel KV** for dashboard consumption

## Verification Commands

Check KV storage:
```bash
curl -H "Authorization: Bearer $VERCEL_KV_TOKEN" \
     "$VERCEL_KV_URL/pr:owner:repo:123"
```

## Test Strategy

Basic smoke test approach:
1. Create a test repository with intentional code issues
2. Open a PR with the changes
3. Verify the action runs without errors
4. Check that comments appear on the PR
5. Verify KV record is created
6. Confirm docs are committed if generated

## Assumptions Made

- CodeRabbit API endpoint is `https://api.coderabbit.ai/v1/review`
- CodeRabbit returns structured JSON with `summary`, `score`, `comments[]`, `patches[]`, `docs{changelog}`
- Vercel KV uses REST API with PUT method for writes
- GitHub API v3 is used for all GitHub operations

## Demo Dashboard

🚀 **Coming in Sprint 2**: [Dashboard URL Placeholder]

## Notes

- The action includes safety banners in comments
- Scores are normalized to 0-10 with 2 decimal places
- All secrets are handled securely with no logging
- The action exits with non-zero code on fatal errors