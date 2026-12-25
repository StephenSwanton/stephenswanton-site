# How approved blog posts go live

1. Stephen approves a post in chat.
2. Its pull request gets the label `publish YYYY-MM-DD` and a comment `approved-commit: <sha>`.
3. On or after that date, `workflows/publish-approved.yml` merges it to `main` and Netlify deploys.

The job is set for 9:07 AM on St. Croix, but GitHub often runs it hours later. Date a post the day
before it needs to be live. Keep this repository public: on the current Netlify plan, deploys from a
private repository are blocked for anyone Netlify does not recognize, including the publishing job.
