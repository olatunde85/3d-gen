# Usage counts

Ara keeps daily totals of how its apps, the `ara3d` command line and the MCP server are used. They show which parts people use, where they get stuck and what breaks, so the next improvements go where they help most. Each count adds one to a total for the day, and nothing else is kept: no IP address, ID, time, file, name, prompt or anything you typed. The totals can't be linked to a person or to one another.

## What's counted

**In the apps on ara3dgen.com** (the character builder, Style, Studio, Play, Educate and the tools):

| Count | Detail kept |
|---|---|
| An app opened | The app, and phone, tablet or computer |
| The first character or scene appeared | The app, the kind of device, and roughly how long it took (under 2 s, 2–5 s, 5–10 s, 10–20 s, 20–60 s or over 60 s) |
| The first change on a visit | The app |
| Studio: a film played, a film video made | For the video: landscape or portrait, 720p or 1080p, and its length band |
| A character exported | The format and kind (for example `glb:animated`) |
| A game published online or downloaded | — |
| Style: a look chosen, a look saved, Fit check, Open in Studio | For a look chosen: the look (for example `l08`) |
| Style: a picture or video made | The kind and size (for example `mp4-5:9x16`, or `runway:3:16x9` for a Runway of three looks) |
| A lesson video made | 720p or 1080p, and its length band |
| A file made with a tool | The tool and the format (for example `convert:fbx`) |
| A problem | The app and the kind: an export or publish that failed, the 3D view not starting or being lost, or an error in the page (its type, such as `TypeError`, not its message) |

**From the command line and MCP server:**

| Count | Detail kept |
|---|---|
| A command ran | The command and whether it worked (for example `export:ok`) |
| An MCP tool ran | The tool and whether it worked (for example `create_character:failed`) |
| The MCP server started | The assistant app that started it, by the name it gives (for example `claude-code`) |
| The version | For example `0.32.0` |

## Turning it off

- **In the browser:** counts are never sent when the browser asks sites not to track (Global Privacy Control or Do Not Track). To turn them off in one browser, use the switch on the [Privacy page](https://ara3dgen.com/privacy/#usage).
- **Command line and MCP server:** set `ARA3D_TELEMETRY=0` (or `DO_NOT_TRACK=1`). For the MCP server, add it to the server's `env` in your assistant's config, for example `"env": { "ARA3D_TELEMETRY": "0" }`.

Counts are also never sent from:

- self-hosted copies of the apps;
- the command line when `CI` is set;
- the command line run from a clone of this repository (only copies installed from npm count).

The first time the command line sends counts, it says so once, on stderr.

## How it works

The apps hold their counts in the page and send them together when the page is hidden or closed. The command line sends its counts when a command finishes, and the MCP server sends them every half minute while it runs. Both send to `https://ara3dgen.com/api/count`, which adds them to the day's totals (`src/count-service`), and the list of counts is in `src/core/usage-events.ts`. The site also uses Cloudflare Web Analytics for page visits, which sets no cookies and runs separately from these counts: the switch and the browser's do-not-track settings don't turn it off. See the [Privacy page](https://ara3dgen.com/privacy/#usage).
