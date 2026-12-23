# CareerPilot

A browser-based job workspace with live Remotive and Arbeitnow feeds, resume-based keyword matching, location filters, saved jobs, cover-letter preparation and application tracking.

## Run locally

Serve this directory using any static web server, for example `python3 -m http.server 8000`, then open http://localhost:8000.

## GitHub Pages

The workflow deploys the repository on pushes to main. Enable Pages with GitHub Actions as the source under Settings → Pages if automatic enablement is unavailable.

## How it works

Enter your profile and resume in My profile. Matching uses transparent keyword overlap between the role, skills and resume and the listing. Worldwide remote roles are included for any selected location. The feeds provide only their own available listings and may be unavailable or rate-limited.

Application preparation creates an editable draft and links to the employer’s application page. You must complete the employer form and update the tracker after submitting. This static app cannot automatically submit applications to external systems, authenticate to employers or run in the background. Profile and tracker data are stored in browser localStorage on this device. Avoid using a shared browser for sensitive information. Clearing browser data removes the workspace. PDF extraction loads PDF.js from a CDN; text paste and .txt import work without it.

## Future improvements

A production agent would need a private backend, user authentication, encrypted storage, scheduled feed ingestion, approved employer integrations, consent controls and an audit trail. These are not included in the static deployment.
