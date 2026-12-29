# Submissions open a pull request; the curator still merges

`.github/workflows/submission.yml` runs on submission issues (`opened`, `edited`, `labeled`). `scripts/submission.mjs` parses the issue form, verifies the GitHub repository through the API, rejects duplicates by repository name, and pushes one branch `submission/issue-<N>` that adds the **Project** to `data/projects.json`. It opens a pull request and comments the link on the issue. The curator gate in ADR 0003 stays: nothing reaches `main` or the site until Ben merges the pull request.

## Considered Options

- Appending straight to `data/projects.json` on the issue event: no review step, and a bad submission would go live automatically.
- A long-lived bot branch that batches submissions: conflicts between concurrent submissions and a single noisy diff; one branch per issue keeps each proposal reviewable on its own.
- Appending to an existing submission pull request: forces unrelated entries to be merged together.

## Consequences

- The workflow needs `contents: write`, `pull-requests: write` and `issues: write` with the built-in token.
- Invalid or duplicate submissions get a comment and the `needs-info` label instead of a pull request; editing the issue re-runs the check.
- Pull requests opened with the built-in token do not trigger other workflows, so the curator merges and Pages deploys from `main` as usual.
