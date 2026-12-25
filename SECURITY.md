# Security

## Reporting a problem

Open an issue that says which part is affected, without the steps to exploit it, and ask for a private way to share the details. Never attach a real library file or export.

## What Tsuzuku defends against

| Threat | Defence | Limit |
| --- | --- | --- |
| Someone copies the library file | Argon2id (256 MiB, 3 passes) and AES-256-GCM | A weak master password can still be guessed offline |
| The file is changed or damaged | Authenticated encryption, strict parsing | An older valid copy can be put in its place unnoticed |
| Script injection (XSS), including from AniList answers | Content Security Policy, Trusted Types, plain text only | Browser extensions are not bound by the page's policy |
| List data sent out by page code | Only AniList's addresses are allowed, checked on every visit | Injected code could still send text to AniList |
| Clickjacking | Refuses to run inside a frame | |
| CSRF, SQL injection | No server, cookies or database of our own | |
| Guessing in the page | Growing wait after three misses | Clearing site data resets it |
| Failed or partial saves | Read-back after each write, conflict detection, backups | |

## What AniList learns

Your IP address (from the welcome screen on, where popular covers are shown), title searches, refreshed title ids, an imported profile name, and which covers load. The covers can reveal which titles are on your list, but not their status, progress, score, notes or tags.

## What it can't defend against

- Malware, keyloggers or malicious extensions on the computer
- A compromised GitHub account or hosting: the page's code would change with it
- A lost master password, or a passkey lost together with its recovery code

Tsuzuku has not had an independent security audit.
