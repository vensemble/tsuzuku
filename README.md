<div align="center">

<a href="https://vensemble.github.io/tsuzuku/"><img src="docs/banner.png" width="100%" alt="Tsuzuku: every story to be continued. Your anime and manga list, in one encrypted file."></a>

<br><br>

**An anime and manga tracker where the artwork fills the screen and your list stays in one encrypted file on your own computer.**<br>
Covers, descriptions and ratings come from AniList. Your list never goes there.

<br>

[![Open Tsuzuku](https://img.shields.io/badge/Open_Tsuzuku-ff6b61?style=for-the-badge)](https://vensemble.github.io/tsuzuku/)
[![Privacy and security](https://img.shields.io/badge/Privacy_and_security-1a191b?style=for-the-badge)](#privacy-and-security)
[![Run it locally](https://img.shields.io/badge/Run_it_locally-1a191b?style=for-the-badge)](#installation)

![React 19](https://img.shields.io/badge/React-19-ff6b61?labelColor=1a191b&logo=react&logoColor=ff6b61)
![TypeScript 7](https://img.shields.io/badge/TypeScript-7-ff6b61?labelColor=1a191b&logo=typescript&logoColor=ff6b61)
![Vite 8](https://img.shields.io/badge/Vite-8-ff6b61?labelColor=1a191b&logo=vite&logoColor=ff6b61)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-ff6b61?labelColor=1a191b&logo=tailwindcss&logoColor=ff6b61)
![Data: AniList](https://img.shields.io/badge/data-AniList-3b8df0?labelColor=1a191b)
![AES-256-GCM](https://img.shields.io/badge/encryption-AES--256--GCM-3b8df0?labelColor=1a191b)
[![License: MIT](https://img.shields.io/badge/license-MIT-1fa673?labelColor=1a191b)](LICENSE)

[About](#about) · [Features](#features) · [Screenshots](#screenshots) · [Security](#privacy-and-security) · [Installation](#installation) · [Usage](#usage) · [FAQ](#faq)

</div>

<br>

<img src="docs/screenshots/home.png" alt="Tsuzuku overview: the last title on its own artwork, with the next episode one tap away">

<details>
<summary><b>Table of contents</b></summary>

- [About](#about)
- [Features](#features)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Privacy and security](#privacy-and-security)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [Project structure](#project-structure)
- [Performance and compatibility](#performance-and-compatibility)
- [Testing](#testing)
- [FAQ](#faq)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License and credits](#license-and-credits)

</details>

## About

*Tsuzuku* is the Japanese "to be continued" at the end of an episode. This app remembers where you stopped: what you're watching or reading, what is next, what you finished and what you dropped.

It works like a list on a website, without the account. Everything you add is encrypted with your master password and saved to a file in a folder you choose.

**What makes it different**

- **Your list is yours.** No sign-up, no profile, no server that knows what you watch.
- **Filled in for you.** Pick a title and its cover, banner, description, genres, rating and length arrive from [AniList](https://anilist.co).
- **The art comes first.** Banners and covers run edge to edge on calm graphite, with a single coral for the things you can press.

**What you give up:** there is no sync between devices, no social features and no episode notifications. Descriptions come in English only.

## Features

### Two shelves, four statuses

- **Anime and manga**, each with *watching* or *reading*, *planned*, *completed* and *dropped*
- **One-tap progress**: add an episode from the cover, or tap any number in the episode grid. The last one completes the title
- **Your own score** from 1 to 10 next to the AniList rating, plus notes
- **Colored tags and favorites**, with search, status filters and sorting

### Details without typing

- **Search AniList** and add a title with everything filled in, or write one in by hand
- **Ukrainian names**: with the Ukrainian interface, about 3,500 popular titles are shown under their Ukrainian names, and you can search for them in Ukrainian
- **Discover** what is trending, most popular and highest rated
- **Import a public AniList profile** by its user name, anime and manga together
- **Update from AniList** refreshes the details and leaves your progress, score and notes alone

### See your taste

- **Overview** with the titles in progress taking turns on their own artwork, plus the ten highest rated of all time
- **Stats**: episodes and chapters, statuses, favorite genres and how you score

### Private and hard to lose

- **Encrypted library file**, saved automatically in desktop Chromium browsers
- **Two-step sign-in** with an authenticator app, a passkey or a security key
- **Automatic backups**: a dated, encrypted copy every day, with the 10 newest kept
- **History** of the last 20 changes of every title, and a **trash** that holds titles for 30 days
- **Export and import**, encrypted or as readable JSON

### Comfortable to use

- **English and Ukrainian** interface
- **Dark and light themes**, with layouts for phone, tablet and desktop
- **Gentle motion**: covers fly to their page, sections rise as you scroll, petals fall when you finish a title. It follows your system's reduced motion setting and has its own switch

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/welcome.png" alt="Welcome screen with a wall of covers"></td>
    <td width="50%"><img src="docs/screenshots/ready.png" alt="Library created, with what stays private"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/anime.png" alt="Anime shelf with covers and progress"></td>
    <td width="50%"><img src="docs/screenshots/title.png" alt="Title page with banner, synopsis and progress"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/search.png" alt="Adding a title from AniList"></td>
    <td width="50%"><img src="docs/screenshots/discover.png" alt="Discover page"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/stats.png" alt="Statistics"></td>
    <td width="50%"><img src="docs/screenshots/settings.png" alt="Settings"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/home-day.png" alt="Overview in the light theme"></td>
    <td width="50%"><img src="docs/screenshots/title-day.png" alt="Title page in the light theme"></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/phone-home.png" width="30%" alt="Overview on a phone">
  <img src="docs/screenshots/phone-anime.png" width="30%" alt="Anime shelf on a phone">
  <img src="docs/screenshots/phone-title.png" width="30%" alt="Title page on a phone">
</p>

<sub>The titles and pictures in these screenshots are made up for this page. In the app you see real ones from AniList.</sub>

## Architecture

```mermaid
flowchart LR
  subgraph web["Internet"]
    site["GitHub Pages<br>the page itself"]
    ani["AniList<br>details and pictures"]
  end
  subgraph browser["Your browser"]
    ui["React interface"]
    session["Session<br>lock, save, conflicts"]
    worker["Web Worker<br>Argon2id"]
    aes["Web Crypto<br>AES-256-GCM"]
  end
  subgraph disk["Your disk"]
    file[("anime-library.tsuzuku")]
    backups[("Backup folder")]
  end
  site -->|"page only"| ui
  ui <-->|"searches, ids"| ani
  ui <--> session
  session --> worker
  session <--> aes
  aes <-->|"encrypted"| file
  aes -->|"encrypted"| backups
```

| Technology | What it does here |
| --- | --- |
| [React](https://react.dev) and [TypeScript](https://www.typescriptlang.org) | Interface and application code |
| [Vite](https://vite.dev) | Development server and production build, including the security policy |
| [Tailwind CSS](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com), [Radix UI](https://www.radix-ui.com) | Styling and accessible components |
| [AniList GraphQL API](https://docs.anilist.co) | Titles, covers, descriptions and ratings |
| [Web Crypto API](https://developer.mozilla.org/docs/Web/API/Web_Crypto_API) and [hash-wasm](https://github.com/Daninet/hash-wasm) | AES-256-GCM, HKDF, and Argon2id in WebAssembly |
| [File System Access API](https://developer.mozilla.org/docs/Web/API/File_System_API) | Saving straight to your file and backup folder |
| [WebAuthn](https://developer.mozilla.org/docs/Web/API/Web_Authentication_API) with the PRF extension | Passkeys that take part in the encryption |
| [uqr](https://github.com/unjs/uqr), [Lucide](https://lucide.dev), [Sonner](https://sonner.emilkowal.ski) | QR codes, icons, notifications |
| [Fira Sans Extra Condensed](https://fontsource.org/fonts/fira-sans-extra-condensed), [Onest](https://fontsource.org/fonts/onest) | Typefaces |
| [Vitest](https://vitest.dev) | Unit tests |

## Privacy and security

> [!IMPORTANT]
> Tsuzuku has **not had an independent security audit**. Read the [limits](#limits) too.

### What AniList can see

Tsuzuku has no server, but details and pictures have to come from somewhere. Once the entry checks have passed, your browser contacts AniList directly. The welcome and unlock screens load popular covers, the same for everyone. They say nothing about your list, which is still locked.

| AniList gets | AniList never gets |
| --- | --- |
| Your IP address | Your library file or master password |
| What you type into the title search. For a Ukrainian name from the built-in list, only the ids it matches | Statuses, progress, scores, notes and tags |
| Which titles you refresh, and the profile name you import | Titles you write in by hand |
| Which covers and banners load, so it could guess what is on your list | |

No other address can be contacted by the page's code. The browser enforces this rule, and Tsuzuku tests it on every visit.

### How the file is encrypted

```mermaid
flowchart LR
  A["Master password"] -->|"Argon2id<br>256 MiB, 3 passes"| B["Derived key"]
  B -->|"password only"| E["AES-256-GCM"]
  B --> H["HKDF"]
  P["Passkey secret or<br>recovery code"] --> H
  H -->|"unwraps"| K["Random library key"]
  K -->|"with a passkey"| E
  E --> F[("anime-library.tsuzuku")]
```

- **Nothing readable.** Titles, tags, settings and the number of entries are encrypted. Only the file signature, the key derivation settings and, with a passkey, its identifier can be seen.
- **Tamper-evident.** Changing any byte makes the file refuse to open.
- **Slow to guess.** Every guess at the master password costs 256 MiB of memory. After three misses the page also makes you wait.
- **The master password can't be changed or recovered.** That is a deliberate design choice. It must have at least 12 characters and pass a strength check.
- **Checked twice.** The library passes the same strict check before it is written and after it is read, and each save is read back from the disk.

### Two-step sign-in

| | Authenticator app | Passkey or security key |
| --- | --- | --- |
| Examples | Google Authenticator, Authy | Windows Hello, a phone, a USB key |
| How it works | Asks for a 6-digit code on this page | Its secret becomes part of the encryption |
| Someone has your password **and** the file | **Not stopped** | Stopped |

Both come with a recovery code. Keep it away from the library file.

### Protection in the page

- **Content Security Policy** allows requests to `graphql.anilist.co` and pictures from `s4.anilist.co`, and blocks inline scripts, `eval` and code from other sites.
- **Trusted Types** keep text from turning into markup or code, in browsers that support them.
- **AniList answers are treated as untrusted**: rebuilt field by field, with descriptions reduced to plain text.
- **Minimal browser storage:** links to your file and backup folder, language, theme, the animation switch and a count of wrong guesses. Never the list itself.

### Limits

Tsuzuku can't protect you from:

- **A weak or leaked master password.** Someone with a copy of the file can guess offline.
- **Losing your way in.** Without the master password, or without both the passkey and its recovery code, nobody can open the library.
- **A compromised computer.** Malware and malicious extensions can read a library while it is open.
- **A compromised host.** Whoever controls this repository or its GitHub Pages site controls the code you run. Other sites published by the same GitHub account share the web address and its browser storage.
- **A readable JSON export.** It is plain text for anyone who opens it.

The threat model and how to report a problem are in [SECURITY.md](SECURITY.md).

## Installation

**You don't have to install anything:** open [Tsuzuku](https://vensemble.github.io/tsuzuku/) and create a library. To run your own copy, you need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22.12 or later in the 22 line, 24, or 26 and newer.

**1. Get the code**

```sh
git clone https://github.com/vensemble/tsuzuku.git
cd tsuzuku
npm ci
```

**2. Start the development server**

```sh
npm run dev
```

Vite prints the local address. The security policy is added only to production builds, so two entry checks fail here on purpose. Choose **Continue anyway**, and use a test library.

**3. Build for production**

```sh
npm run build
npm run preview
```

The first command checks types and writes the site to `dist/`. The second serves it locally with the full security policy.

<details>
<summary><b>Publish your own copy to GitHub Pages</b></summary>

<br>

1. Fork the repository, then clone your fork so that `origin` points to it.
2. Set `user.name` and `user.email` in Git, if you haven't already.
3. Run `npm run deploy`. It builds the site and **overwrites** the `gh-pages` branch of `origin`.
4. In the repository settings, set GitHub Pages to deploy from the `gh-pages` branch.

Passkeys belong to the web address they were created on. On another address, open the library with its recovery code.

</details>

## Configuration

There are **no environment variables, API keys or secrets** to set up. AniList's public data needs no key.

| Setting | Options | Default | Kept in |
| --- | --- | --- | --- |
| Lock after inactivity | 1, 5, 15, 30 or 60 minutes, or never | 30 minutes | Library file |
| Lock when leaving the tab | On or off | Off | Library file |
| Two-step sign-in | Off, authenticator app or passkey | Off | Library file |
| Language | English or Ukrainian | From the browser | Browser |
| Night theme, animations | On or off | On | Browser |

For developers:

| File | What it controls |
| --- | --- |
| [`vite.config.ts`](vite.config.ts) | Build, Content Security Policy and preloading |
| [`src/lib/anilist.ts`](src/lib/anilist.ts) | Every request to AniList |
| [`src/lib/kdf-cost.ts`](src/lib/kdf-cost.ts) | Argon2id cost for new libraries |
| [`src/index.css`](src/index.css) | Both themes, typefaces and motion |

## Usage

**Create a library.** Choose **Create a library**, set a master password and pick where to save the file. Write the password down and keep it somewhere safe.

**Add a title.** Press **Add anime** or **Add manga**, type a few letters and pick a result. Choose its status and press **Add**. If AniList doesn't have it, use **Add by hand**. Names in Ukrainian work too, in either interface language.

**Keep count.** Press **+** on a cover, **Next episode** on the title's page, or the number of the last episode you finished. The grid is shown for titles of up to 100 parts. The last episode moves the title to *Completed*.

**Find things.** Press <kbd>Ctrl</kbd>+<kbd>K</kbd> (<kbd>⌘</kbd>+<kbd>K</kbd> on a Mac) to search titles, genres, notes and tags.

**Bring your AniList list.** In **Settings → Import from AniList**, enter a public user name. You see how many titles are new before anything is added. Paused and repeating titles arrive as *watching* or *reading*.

**Set up backups.** In **Settings → Backups**, choose a folder, ideally on another drive. This needs a browser with automatic saving.

**Export and import.** In **Settings → Export and import**, choose an encrypted file or readable JSON. Both ask for the master password. JSON carries a SHA-256 checksum that catches damage and casual edits.

<details>
<summary><b>Readable JSON format</b></summary>

<br>

```json
{
  "format": "tsuzuku-export",
  "version": 1,
  "exportedAt": "2026-01-31T10:00:00.000Z",
  "itemCount": 1,
  "items": [
    {
      "id": "…",
      "type": "anime",
      "title": "Paper Lantern Express",
      "status": "watching",
      "progress": 5,
      "total": 24,
      "score": 8,
      "genres": ["Adventure", "Fantasy"],
      "tags": ["Comfort"],
      "createdAt": "2026-01-01T10:00:00.000Z",
      "updatedAt": "2026-01-20T10:00:00.000Z",
      "history": [{ "changedAt": "2026-01-20T10:00:00.000Z", "previous": { "progress": 4 } }]
    }
  ],
  "trash": [],
  "tags": [{ "name": "Comfort", "color": 0 }],
  "settings": { "autoLockMinutes": 30, "lockOnHide": false },
  "sha256": "…"
}
```

Shortened: every item also carries its details, such as the description, cover address and year.

</details>

## Project structure

```text
tsuzuku/
├── docs/                 Banner and screenshots
├── public/               Logo and GitHub Pages marker
├── scripts/
│   ├── deploy.mjs        Publishes dist/ to the gh-pages branch
│   └── titles.mjs        Rebuilds the list of Ukrainian names
├── src/
│   ├── components/       Screens and dialogs
│   │   └── ui/           shadcn/ui building blocks
│   ├── data/             Ukrainian names by AniList id
│   ├── hooks/            Auto-lock, list windowing, async actions
│   ├── lib/              Everything that isn't interface
│   │   ├── anilist.ts    Requests to AniList and checks of its answers
│   │   ├── titles.ts     Ukrainian names: lookup and search
│   │   ├── vault.ts      Data model, strict parser, history
│   │   ├── crypto.ts     Library file format and encryption
│   │   ├── kdf.ts        Argon2id, run in kdf.worker.ts
│   │   ├── session.ts    Unlocking, saving, conflicts, two-step sign-in
│   │   ├── transfer.ts   JSON export, import and merging
│   │   ├── backup.ts     Dated copies and their cleanup
│   │   ├── glyphs.ts     Letter of the logo as an outline
│   │   └── core.test.ts  Unit tests
│   ├── locales/          English and Ukrainian texts
│   └── App.tsx           Chooses between checks, lock screen and library
├── LICENSE               MIT
├── SECURITY.md           Threat model and reporting
└── vite.config.ts        Build and security policy
```

## Performance and compatibility

| Browser | Saving | Automatic backups |
| --- | --- | --- |
| Chrome, Edge and other Chromium browsers on desktop | Automatic | Yes |
| Browsers without the file picker API, such as Firefox and Safari | Manual: download the library after changes | No |

Browser tests run in Chromium only. Passkeys also need a browser and a device that support the WebAuthn PRF extension. Unlocking briefly uses about 256 MiB of memory.

Only the covers on screen are drawn. A library with 3,000 titles measured:

| Action | Time |
| --- | --- |
| Open the full shelf | 28 ms |
| Search | 18 ms |
| Unlock | 1.3 s |

<sub>One run of a local production build in headless Chromium on a Windows 11 PC. Your numbers will differ. Unlocking is slow on purpose.</sub>

## Testing

```sh
npm test            # unit tests
npm run typecheck   # TypeScript, strict mode
```

The tests cover encryption and tampering, two-step sign-in, saving and conflicts, backups, export and import, AniList answers, hostile input, and both translations. There is no linter in the project.

## FAQ

<details>
<summary><b>Where is my list stored?</b></summary>
<br>

In the `.tsuzuku` file you created, plus any backups and exports you made. It isn't on GitHub, on AniList or in the browser.

</details>

<details>
<summary><b>Do I need an AniList account?</b></summary>
<br>

No. Search and Discover use public data. A public profile is needed only if you want to import a list from it.

</details>

<details>
<summary><b>Does Tsuzuku change my AniList list?</b></summary>
<br>

No. It never signs in to AniList and only reads public data.

</details>

<details>
<summary><b>Can I watch or read here?</b></summary>
<br>

No. Tsuzuku keeps your list. It doesn't host or link to episodes or chapters.

</details>

<details>
<summary><b>I forgot my master password. Can it be reset?</b></summary>
<br>

No. Nobody can reset it, including the author. A backup uses the same password.

</details>

<details>
<summary><b>How do I move to another computer?</b></summary>
<br>

Copy the `.tsuzuku` file, open Tsuzuku there and choose **Open an existing one**. If your passkey isn't available on that computer, use the recovery code.

</details>

<details>
<summary><b>Why is a title still in English?</b></summary>
<br>

The Ukrainian list covers the most popular titles, not all of them. The others keep their original name, and you can type your own in **Edit**. Descriptions come from AniList in English.

</details>

<details>
<summary><b>What if AniList is unavailable?</b></summary>
<br>

Your list still opens and counts. Covers may be missing, and new titles can be added by hand.

</details>

## Roadmap

**Ready**

- [x] Anime and manga shelves with four statuses
- [x] Details, covers and ratings from AniList, and profile import
- [x] Encrypted file, two-step sign-in, backups, history and trash
- [x] Encrypted and readable export, import with an integrity check
- [x] Statistics, dark and light themes, English and Ukrainian

**Ideas, not promises**

- [ ] Installable app that works offline
- [ ] Release dates for new episodes
- [ ] More interface languages
- [ ] Automated browser tests in the repository

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/vensemble/tsuzuku/issues). Include your browser and the steps to repeat the problem. **Never attach a real library file or password.**

For a pull request:

1. For a larger change, open an issue first to agree on the approach.
2. Fork the repository and create a branch.
3. Keep code and texts in English, and add interface texts to both files in [`src/locales`](src/locales).
4. Add a test when you change encryption, saving, import, export or AniList requests.
5. Run `npm test` and `npm run build`, then open the pull request and describe what changed and why. Contributions are accepted under the MIT License.

## License and credits

Tsuzuku is open source under the [MIT License](LICENSE) and comes without any warranty. Bundled libraries and fonts keep their own licenses.

Title data and pictures are provided by [AniList](https://anilist.co) and belong to their owners. Ukrainian names come from [Hikka](https://hikka.io), the Ukrainian anime encyclopedia. They are collected in advance, so the app itself never contacts Hikka, and they aren't covered by the MIT License. Tsuzuku is an independent project and isn't affiliated with either.

<br>

<div align="center">

<img src="public/favicon.svg" width="52" alt="Tsuzuku logo">

### To be continued

Thank you for giving Tsuzuku a try.

[Open Tsuzuku](https://vensemble.github.io/tsuzuku/) · [Security](#privacy-and-security) · [FAQ](#faq) · [Issues](https://github.com/vensemble/tsuzuku/issues) · [Back to top](#readme)

</div>
