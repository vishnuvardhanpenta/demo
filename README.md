# CareerPilot

CareerPilot discovers recent jobs, ranks them against a resume and location, and tracks applications. The GitHub Pages dashboard provides browsing and manual review. An optional local runner can attempt supported employer forms with your consent.

## Hyderabad and application answers

New searches and recommendations are restricted to listings explicitly mentioning Hyderabad. Worldwide remote jobs without Hyderabad in the location are excluded. Existing tracker history is retained.

In Application agent, use Edit my answers to save exact questions and truthful answers. The local runner fills matching text fields and dropdowns on supported forms. It skips consent, attestations, demographic questions, radio buttons and checkboxes. Unanswered required fields go to manual review. Answers stay in browser storage and are sent to the local runner only when you start it.

## Getting started

Open the hosted website and select **Getting started**. No terminal is needed for browsing jobs, searching portals or tracking applications. **Job portals** opens searches on Naukri, LinkedIn, Indeed, Google Jobs, Glassdoor, Wellfound, foundit and Instahyre. Copy a listing URL and use **Add a job link** to save it. These sites are searched externally and are not automatically imported.

## Hosted dashboard

Open https://vishnuvardhanpenta.github.io/demo/ and use **My profile** to enter a target role, specific location, skills and resume text. **Discover jobs** filters by source and listing age. The dashboard shows five recommendations; Discover jobs supports loading more.

The scheduled GitHub Actions workflow refreshes public listings every six hours from Remotive, Arbeitnow, Himalayas and the public job boards of employers using Greenhouse, Lever and Ashby. Edit `boards.json` to add employer board names. Only dated jobs from the last 14 days are published. Greenhouse provides an update date, which is labeled as such. Other sources may also update or delay their listings. Source availability and rate limits affect coverage. GitHub Actions publishes the snapshot to Pages, not a continuously live stream.

## Local application runner

The hosted site cannot run a private background process or submit third-party forms. To use the optional runner, download or clone this repository to your computer, then run these commands from its directory with Node.js 22 or newer installed.

```sh
npm install
npx playwright install chromium
npm run agent
```

Open http://localhost:8000. Set your profile and location, then open **Application agent**. Select a daily limit of 50 or 100, enter your contact details, attach a PDF or DOCX resume, and explicitly authorize the run. Keep the local process running for scheduled runs. Restarting it requires starting and authorizing the agent again.

The runner uses the published feed, selects recent matches and attempts supported Greenhouse and Lever forms. It does not automate Naukri, LinkedIn or Indeed. Indeed prohibits third party bots for Indeed Apply, and LinkedIn prohibits unauthorized automated access. No approved Naukri integration is configured. Apply on those portals manually. It fills known contact fields and the resume. It leaves unknown required questions and consent fields to you. It records an application as Applied only when it detects a confirmation. Uncertain outcomes and unsupported forms go to **Needs review**. Open these in separate tabs and check the employer's confirmation before marking them applied. The runner does not bypass challenges, fabricate answers or guarantee acceptance.

The daily limit counts processed jobs in UTC, including manual and uncertain cases. A target of 50 or 100 is a maximum and does not guarantee that many submissions. The runner checks for new work every six hours while enabled and skips previously processed IDs. Employer forms vary and may require manual completion. Review employer terms before using automation.

The website URL and source repository are public. Your profile, saved answers and tracker are stored separately in your own browser's local storage, and are not committed to the repository. The local runner keeps contact details and the resume in memory during the session, and stores its application ledger in `.careerpilot/ledger.json` on your computer. These details are not committed to GitHub. The hosted and local dashboards have separate browser storage. Do not use a shared browser for private information.

## Development

```sh
npm test
node fetch-feeds.mjs
```

The tests cover matching, source adapters, deduplication and supported application URLs. The feed script requires internet access. The Pages workflow deploys on pushes to main and on its schedule.
