# Search setup: mckellar.dev

Last updated 2026-12-30. Each page has one primary search target. Keep new pages and titles from competing with it.

- Canonical host is `https://mckellar.dev`; `www` should redirect to it.
- `/about`, `/blog/caio-vs-fde-comparison` and `/llms-full.txt` are 301s in `vercel.json`.
- FAQ schema must match the visible FAQ text.
- Conversion events in the dataLayer: `book_call_click` (BaseLayout) and `generate_lead` (InquiryModal, no personal data).
- `/api/inquiry` answers `ok: true` only when at least one delivery channel in `.env.example` accepted the lead.

## Query-to-page map

One primary target per page. All are judgment based on what currently ranks; none has a known volume.

| Query a buyer might type | Page|
|---|---|
| fractional chief AI officer New Jersey / NJ | `/fractional-caio`|
| AI audit for mid-market companies, fixed price AI audit | `/ai-audit`|
| forward deployed engineer for hire, fractional FDE | `/fractional-fde`|
| fractional CAIO vs forward deployed engineer | `/fractional-caio-vs-fde`|
| MCA consultant, start an MCA brokerage, direct funder setup help | `/funding-advisory`|
| AI adoption for government / AI council facilitation | `/institute-for-ai-adoption`|
| Richard McKellar (name searches) | `/richard-mckellar`|
| fractional chief AI officer vs full-time hire, how to choose | `/blog/richard-mckellar-morristown-nj-fractional-caio-guide`|
| what is a fractional forward deployed engineer | `/blog/what-is-fractional-fde`|
| 90-day AI adoption plan | `/blog/richard-mckellar-ai-adoption-framework-nj`|
| how to run an AI workflow audit | `/blog/workflow-audits`|
| add AI to NetSuite / Salesforce / HubSpot | `/blog/ai-integration-netsuite-salesforce-hubspot`|
| MCA broker to direct funder, how to become a direct funder | `/blog/start-direct-funding`|
| AI MCA underwriting, bank statement analysis automation | `/blog/ai-underwriting`|
| MCA CRM setup, Salesforce for MCA | `/blog/crm-setup-buildout`|
| AI for MCA brokers and ISOs | `/blog/mca-to-ai-agents`|
| MCA revenue operations, ISO routing, renewals | `/blog/richard-mckellar-my-commercial-funding-mca-underwriting`|
| scaling a direct MCA lender | `/blog/richard-mckellar-whetstone-everest-lessons-scaling-100m`|
| AI agents for cannabis compliance / liquor distributors | `/blog/ai-agents-cannabis-liquor-hospitality`|
