# Dubidu Case Context — Privacy Policy

_Last updated: 23 December 2026_

**What the app processes.** Dubidu Case Context shows special-needs case information (pseudonymous child reference such as `DBD-12`, initials, session scores, notes and moods) inside Jira, Confluence and Rovo.

**Demo mode (default).** The app ships with fictional sample data only. No real child data is included.

**Where data is stored.** The app stores only small technical records in Atlassian Forge storage on your site: the link between a Jira issue and a child reference, and the IDs of Confluence pages it created. Wraps and observation reports are saved as Confluence pages in your own site. The app does not copy Atlassian user data (account IDs, emails) to any outside system.

**External services.** Only when a site admin sets the optional `DUBIDU_API_URL` and `DUBIDU_API_KEY` variables does the app read case data from the Dubidu backend (`dubidu-api.vercel.app`) over HTTPS. No data is sent there otherwise.

**AI.** The Rovo agents use the AI included with Atlassian Rovo. The app sends no data to third-party AI providers.

**Children's privacy.** Children are shown by pseudonymous reference and initials only. The app gives no medical diagnosis.

**Deleting data.** Uninstalling the app removes its Forge storage. Confluence pages it created stay in your site and can be deleted like any page.

**Contact.** Open an issue at https://github.com/Dubidubidamdam/DUBIDU-CODEGEIST/issues
