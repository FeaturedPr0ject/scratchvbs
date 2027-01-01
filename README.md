<div align="center">

# Explore Scratch - Scratch VBS

**A lightweight Scratch profile and project explorer powered by the public Scratch API.**

[![License: MIT](https://img.shields.io/github/license/FeaturedPr0ject/scratch-model-realtime?style=for-the-badge&color=855CD6)](LICENSE)
[![Last Commit](https://img.shields.io/github/last-commit/FeaturedPr0ject/scratch-model-realtime?style=for-the-badge&color=855CD6)](https://github.com/FeaturedPr0ject/scratch-model-realtime/commits/main)
[![Repo Size](https://img.shields.io/github/repo-size/FeaturedPr0ject/scratch-model-realtime?style=for-the-badge&color=855CD6)](https://github.com/FeaturedPr0ject/scratch-model-realtime)
[![HTML5](https://img.shields.io/badge/HTML5-Markup-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-Styles-663399?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?style=for-the-badge&logo=javascript&logoColor=111111)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)

[**Live Demo**](https://scratchvbs.vercel.app/) · [**Web Beta**](https://scratchvbs.coneui-a79.workers.dev/) · [**Search Projects**](https://scratch-model-realtime.vercel.app/search.html) · [Report a Bug](https://github.com/FeaturedPr0ject/scratch-model-realtime/issues) · [Request a Feature](https://github.com/FeaturedPr0ject/scratch-model-realtime/issues)

</div>

---

## Overview

Explore Scratch is an unofficial, responsive web application for exploring public Scratch user profiles, shared projects, and featured community content. It uses Scratch's public API and lightweight Vercel serverless functions to relay API responses to the browser without relying on direct cross-origin requests from the frontend.

> This project is an independent community tool. It is not affiliated with, endorsed by, or an official product of Scratch or the Scratch Team.

## Features

- **Featured homepage** — the root page displays Featured Projects, Featured Studios, and Scratch Design Studio.
- **Same-tab Explorer navigation** — project, user, and studio cards route to internal Explorer pages instead of opening a new tab or navigating to Scratch. Links to Scratch project/user/studio pages in comments and activity are mapped to local pages where supported.
- **Studio detail pages** — a Scratch-style two-column studio page with Scratch SVG icons, 4:3 project tiles, and Projects, Comments, Curators, and Activity tabs. The Curators view shows Managers first and Curators below in wide avatar cards. The studio host is labeled when identifiable; tabs load public data through same-origin Vercel proxies and remain inside Explorer.
- **User lookup** — open `users.html` to search for a Scratch username and view its public profile.
- **Profile comments** — display public comments on a Scratch profile, including authors, avatars, content, available timestamps, replies, and paginated loading.
- **Profile details** — display the account name, avatar, join date, country, bio, and status when those fields are available.
- **Public activity feed** — proxy Scratch's legacy user-activity HTML endpoint and render linked activity entries with timestamps and SVG icons when public data is available.
- **Shared projects** — browse project thumbnails and titles in a horizontal carousel or open the dedicated all-projects page.
- **Project detail viewer** — open project cards in a dedicated detail page with the official Scratch iframe player, instructions, notes and credits, author information, public statistics, and a comments feed with lazy-loaded replies.
- **Project and studio search** — switch between Projects and Studios from the same search page; results load through separate public Scratch search proxies and open in internal Explorer pages.
- **Featured page** — the same featured collections are also accessible at `featured.html`; user lookup stays separate at `users.html`.
- **Message count lookup** — request the count endpoint and show a count when the API returns a readable value.
- **Responsive interface** — layouts adapt to desktop and mobile screens, with 4:3 project thumbnails.
- **Appearance Settings** — a narrower Scratch-style settings page with saved accent-color preferences and a range slider whose actual track follows the selected theme color.
- **Same-origin API proxy** — Vercel Functions forward requests to Scratch's API to work around browser CORS restrictions.
- **No frontend framework or build step** — the interface is built with HTML, CSS, and plain JavaScript.

## Preview

Try the live site:

**[Featured homepage](https://scratchvbs.vercel.app/)** · [**Web Beta**](https://scratchvbs.coneui-a79.workers.dev/) · [User lookup](https://scratch-model-realtime.vercel.app/users.html) · [Search projects](https://scratch-model-realtime.vercel.app/search.html) · [Account Settings](https://scratch-model-realtime.vercel.app/account.html?tab=settings)

To search for a user, open **Users** and enter a Scratch username such as `ConeUi`. You can also open a user's shared projects directly through the site's **View all** link.

## Tech Stack

| Technology | Purpose |
| --- | --- |
| HTML5 | Page structure |
| CSS3 | Responsive styling and layout |
| Vanilla JavaScript | API requests, JSON processing, and UI rendering |
| Scratch Public API | Public profiles, projects, featured content, and message counts |
| Vercel Functions | Same-origin API proxy endpoints |
| Shields.io | Repository badges in this README |

## How It Works

The browser calls endpoints hosted on the same origin as the application. The corresponding Vercel Functions request data from `api.scratch.mit.edu` and return the response to the frontend.

```text
Browser
  ├── Homepage Featured ────────> index.html → /api/featured
  ├── User lookup ──────────────> users.html → /api/scratch?type=user&username=ConeUi
  ├── Featured page ────────────> featured.html → /api/featured
  ├── Shared projects ──────────> /api/users/ConeUi/projects
  └── Message count ────────────> /api/users/ConeUi/messages/count
                                      |
                                      v
                              Scratch Public API
```

Responses may depend on Scratch API availability, rate limits, and the data made public by Scratch. The proxy does not bypass account permissions or make private data public.

## API Routes

These are the app's own same-origin endpoints. They forward requests to Scratch; they are not new Scratch API endpoints.

| App endpoint | Purpose |
| --- | --- |
| `GET /api/featured` | Retrieve featured community content from `/proxy/featured`. |
| `GET /api/scratch?type=user&username={username}` | Retrieve a public user profile. |
| `GET /api/activity?username={username}&max=40` | Proxy Scratch's public legacy activity-feed HTML endpoint for parsing into linked activity entries. |
| `GET /api/users/{username}/projects?limit=25&offset=0` | Retrieve shared projects with pagination parameters. |
| `GET /api/projects/{id}` | Retrieve a public Scratch project’s metadata, instructions, description, and statistics. |
| `GET /api/studios/{id}` | Retrieve public studio metadata. |
| `GET /api/studios/{id}/projects?limit=24&offset=0` | Retrieve public studio projects with pagination. |
| `GET /api/studios/{id}/comments?limit=20&offset=0` | Retrieve public studio comments with pagination. |
| `GET /api/studios/{id}/curators?limit=24&offset=0` | Retrieve public studio curators with pagination. |
| `GET /api/studios/{id}/managers?limit=24&offset=0` | Retrieve public studio managers with pagination. |
| `GET /api/studios/{id}/activity?limit=20&dateLimit={timestamp}` | Retrieve studio activity, using `dateLimit` for older entries. |
| `GET /api/comments?username={username}&projectId={id}&limit=20&offset=0` | Retrieve public project comments. Add `replies=1&commentId={commentId}` to retrieve replies to one comment. |
| `GET /api/profile-comments?username={username}&page=1` | Proxy the legacy Scratch profile-comments HTML endpoint for same-origin parsing. |
| `GET /api/search/projects?q={query}&limit=20&offset=0` | Proxy public Scratch project keyword search and return its JSON response. |
| `GET /api/search/studios?q={query}&limit=20&offset=0` | Proxy public Scratch studio keyword search and return its JSON response. |
| `GET /api/users/{username}/messages/count` | Request the public message-count endpoint. The returned format and availability are controlled by Scratch. |

### Example: Scratch's public API

The following URL is the upstream Scratch endpoint for a user profile:

```text
https://api.scratch.mit.edu/users/ConeUi
```

The app uses a same-origin proxy for browser requests to avoid direct frontend CORS failures.

## Project Structure

```text
.
├── api/
│   ├── activity.js
│   ├── comments.js
│   ├── featured.js
│   ├── projects/
│   │   └── [id].js
│   ├── profile-comments.js
│   ├── search/
│   │   ├── projects.js
│   │   └── studios.js
│   ├── scratch.js
│   ├── studios/
│   │   ├── [id].js
│   │   └── [id]/
│   │       ├── activity.js
│   │       ├── comments.js
│   │       ├── curators.js
│   │       ├── managers.js
│   │       └── projects.js
│   └── users/
│       └── [username]/
│           ├── projects.js
│           └── messages/
│               └── count.js
├── js/
│   ├── account.js
│   ├── api-data.js
│   ├── auth.js
│   ├── common.bundle.js
│   ├── cookie-consent.js
│   ├── comments.js
│   ├── featured.js
│   ├── project-search.js
│   ├── project-view.js
│   ├── projects-page.js
│   ├── profile-comments.js
│   ├── splash.bundle.js
│   ├── splash.intl.js
│   ├── studio-view.js
│   └── theme.js
├── assets/
│   └── scratch-studio/
│       ├── activity-icon.svg
│       ├── activity-curator.svg
│       ├── activity-edit.svg
│       ├── activity-project.svg
│       ├── comments-icon.svg
│       ├── curator-icon.svg
│       ├── followers-icon.svg
│       ├── last-updated-icon.svg
│       ├── projects-icon.svg
│       └── report-icon.svg
├── styles/
│   ├── common.css
│   ├── normalize.min.css
│   └── scratch-nav.css
├── account.html
├── cookies.html
├── featured.html
├── index.html
├── project.html
├── projects.html
├── search.html
├── studio.html
├── users.html
├── LICENSE
└── README.md
```

## Run Locally

The deployed site is available without installing anything. To run the project locally with its Vercel API functions:

1. Install [Node.js](https://nodejs.org/) and the [Vercel CLI](https://vercel.com/docs/cli).
2. Clone the repository:

   ```bash
   git clone https://github.com/FeaturedPr0ject/scratch-model-realtime.git
   cd scratch-model-realtime
   ```

3. Start Vercel's local development environment:

   ```bash
   npx vercel dev
   ```

4. Open the local URL printed by the CLI.

The API proxy routes need to run for profile and project requests to work. Opening `index.html` directly as a `file://` URL will not provide the Vercel API routes.

## Deploy on Vercel

1. Import this repository into [Vercel](https://vercel.com/new).
2. Keep the project as a static frontend with the `api/` serverless functions.
3. Deploy from the `main` branch.
4. Open the deployment URL and test a known public Scratch username.

This repository does not currently require a frontend build command or a package installation step. Vercel Functions run the files under `api/` as server-side endpoints.

## Troubleshooting

- **Featured content does not load:** check the deployment's `/api/featured` response and confirm Scratch's upstream endpoint is available.
- **User or project lookup fails:** check the relevant `/api/` request in the browser's Network panel and review its HTTP status.
- **Rate limit errors:** wait and try again later. Avoid repeatedly sending the same request.
- **Changes do not appear:** wait for the latest Vercel deployment to finish, then hard-refresh with `Ctrl + F5`.
- **Message count is unavailable:** Scratch controls that endpoint's response and availability; the site cannot guarantee a count for every user.

## Contributing

Suggestions, bug reports, and pull requests are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make a focused change and test it locally with `npx vercel dev`.
4. Open a pull request with a clear summary of the change.

For bugs or ideas, use [GitHub Issues](https://github.com/FeaturedPr0ject/scratch-model-realtime/issues).

## License

This project is licensed under the [MIT License](LICENSE).

## Credits

- [Scratch](https://scratch.mit.edu/) for the public platform and API.
- [Shields.io](https://shields.io/) for repository badges.
- [Vercel](https://vercel.com/) for hosting and serverless functions.

---

<div align="center">

Made for exploring the Scratch community · Not affiliated with Scratch

</div>
