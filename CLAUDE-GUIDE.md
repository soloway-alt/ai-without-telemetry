# Claude without telemetry: Safe version

*The guide to Claude in [AI without telemetry](README.md). The short version for Claude, ChatGPT and Cursor is there.*

Turn off Claude Code's telemetry using documented settings only, then check the result yourself at the network level.

The Claude apps report things of their own. For Claude Desktop, claude.ai and the Chrome extension, this page also lists what they send, what stops it, and what has no off switch.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/one-prompt-dark.svg">
  <img src="images/one-prompt-light.svg" width="100%" alt="One short prompt to Claude Code. With default settings we captured 231 telemetry events: 194 usage analytics events to Anthropic and 37 log events to Datadog. With the safe configuration, none. Claude answered in both runs.">
</picture>

Last checked on 2027-01-01 with Claude Code 2.1.354 (npm) and 2.1.358 (inside Claude Desktop) and with Claude Desktop 20.10192.1, on Windows 11. The picture shows version 2.1.358: of our seven default runs with a short prompt, the middle one by number of events, and the same prompt with the safe configuration.

| You want to | Go to |
|---|---|
| turn telemetry off | [The safe configuration](#the-safe-configuration) |
| check your own computer | [Verify it yourself](#verify-it-yourself) |
| see what we measured | [Results](#results) |
| see the evidence for each statement | [Evidence](EVIDENCE.md) |
| know what is still sent | [What still leaves your machine](#what-still-leaves-your-machine) |
| stop what the apps send | [What the apps send, and what stops it](#what-the-apps-send-and-what-stops-it) |
| know what gets around a block, and what is stricter | [What gets around a hosts block](#what-gets-around-a-hosts-block) |
| go back to the defaults | [Revert](#revert) |
| let your AI do it | [Instructions for an AI](AI-INSTRUCTIONS.md) |
| do the same for other programs | [ChatGPT and Codex](CHATGPT.md), [Cursor](CURSOR.md) |

> [!NOTE]
> Independent community research. Not affiliated with, endorsed by or sponsored by Anthropic.
> This repository contains no Anthropic code and is not a fork or rebuild of Claude Code.

<details>
<summary>All sections</summary>

- [Summary](#summary)
- [The safe configuration](#the-safe-configuration)
- [Results](#results)
- [What still leaves your machine](#what-still-leaves-your-machine)
- [What DISABLE\_TELEMETRY does not cover](#what-disable_telemetry-does-not-cover)
- [What you give up](#what-you-give-up)
- [What this does not cover](#what-this-does-not-cover)
- [What the apps send, and what stops it](#what-the-apps-send-and-what-stops-it)
- [Deliberately not used](#deliberately-not-used)
- [Verify it yourself](#verify-it-yourself)
- [Troubleshooting](#troubleshooting)
- [Methodology](#methodology)
- [Revert](#revert)
- [Contributing results](#contributing-results)
- [Related work](#related-work)
- [References](#references)
- [License](#license)

</details>

## Summary

By default, Claude Code reports on its use to Anthropic and to Datadog, a monitoring service. The safe configuration stops these reports. Your prompts still go to the model.

```mermaid
---
config:
  flowchart:
    wrappingWidth: 300
---
flowchart LR
    accTitle: What Claude Code sends by default, and what the safe configuration stops
    accDescr: Model requests go to Anthropic in any case. Usage analytics and the feature-flag request to Anthropic, and operational logs to Datadog, are stopped.

    CC["Claude Code"]
    subgraph ANT["Anthropic"]
        MSG["Model requests:<br>your prompts and files"]
        EVT["Usage analytics"]
        FLG["Feature flags"]
    end
    subgraph DDG["Datadog"]
        LOG["Operational logs"]
    end

    CC ==> MSG
    CC -.-x|"159–199 events"| EVT
    CC -.-x|"1 request"| FLG
    CC -.-x|"32–63 events"| LOG

    classDef pc fill:#57606a,stroke:#57606a,color:#ffffff
    classDef anthropic fill:#2370cd,stroke:#2370cd,color:#ffffff
    classDef datadog fill:#b8480f,stroke:#b8480f,color:#ffffff
    class CC pc
    class MSG,EVT,FLG anthropic
    class LOG datadog
    style ANT fill:none,stroke:#8b949e
    style DDG fill:none,stroke:#8b949e
```

*Dotted lines with a cross: what the safe configuration stops. The numbers are what one short prompt produced by default, across versions and runs. Anthropic here is `api.anthropic.com`, and Datadog is `http-intake.logs.us5.datadoghq.com`.*

- **One documented variable does it: `DISABLE_TELEMETRY`.** No analytics, no Datadog, no feature-flag request. We checked this through a logging proxy, and the Datadog result also without the proxy, by watching the process's TCP connections in Windows.
- **No on-screen switch does it.** In Claude Desktop, Settings → Privacy → Analytics governs the app's own analytics. In the app's code, we found nothing that passes this choice on to Code sessions for personal claude.ai accounts: the app sets Claude Code's telemetry switches only in third-party (enterprise gateway) mode.
- **One exception.** If `CLAUDE_CODE_ENABLE_TELEMETRY=1` is also set, Claude Code still exports OpenTelemetry data to the collector configured for it. See [What DISABLE_TELEMETRY does not cover](#what-disable_telemetry-does-not-cover).
- **The apps have collectors of their own,** and the safe configuration does not touch them. Refusing Analytics and Marketing in the app stops some of them, Sift needs a hosts block, and a few reports have no off switch for personal accounts. See [What the apps send, and what stops it](#what-the-apps-send-and-what-stops-it).
- **Remote Control is a separate matter.** While a session is connected to it, Anthropic stores the whole transcript *(docs)*. The safe configuration does not change that, but [a switch of its own](#3-in-the-apps) does.
- **It has a price.** Turning telemetry off also stops feature flags, so a few flag-gated features go away. See [What you give up](#what-you-give-up).
- **It has limits.** We tested print mode, a personal account and Windows 11 only. See [What this does not cover](#what-this-does-not-cover).

**What "Safe" means.** Documented switches only: no hidden flags, no patched binaries, no edited caches, no blocked hosts, nothing that weakens a safety check.

**How sure we are.** Findings carry one of these marks:

| Mark | Meaning |
|---|---|
| *live run* | seen in captured network traffic of Claude Code; often followed by the name of the run |
| *observed* | seen in the running app or browser |
| *docs* | Anthropic's documentation says so |
| *code* | read in the program's code (static analysis), not seen on the network |

[EVIDENCE.md](EVIDENCE.md) lists the important statements one by one, with their proof and a way to repeat each check. It also lists what is not proven.

## The safe configuration

| You use | Do |
|---|---|
| Claude Code in a terminal | [step 1](#1-claude-code-settings-all-platforms) |
| Claude Code in Claude Desktop, on Windows | [step 1](#1-claude-code-settings-all-platforms) and [step 2](#2-windows-set-the-same-variables-for-your-user) |
| the Claude Desktop window, or claude.ai | [step 3](#3-in-the-apps) |

### 1. Claude Code settings (all platforms)

Add these to the `env` object of your user settings file. Merge them into what is already there; don't replace the file.
- macOS and Linux: `~/.claude/settings.json`
- Windows: `%USERPROFILE%\.claude\settings.json`

```json
{
  "env": {
    "DISABLE_TELEMETRY": "1",
    "DISABLE_ERROR_REPORTING": "1",
    "CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY": "1"
  }
}
```

Ready-made: [`config/settings.json`](config/settings.json) and, for Windows, [`config/settings.windows.json`](config/settings.windows.json).

> [!TIP]
> **Windows with Git Bash installed:** also add `"CLAUDE_CODE_USE_POWERSHELL_TOOL": "1"`. With feature flags off, Claude Code uses Git Bash only and drops its PowerShell tool. This documented switch brings the tool back. The documentation says the tool is on by default for claude.ai accounts, but with telemetry off it was still missing in 2.1.354 and 2.1.358 unless this variable was set. In a session opened from Claude Desktop's Code tab, the tool was there without it *(observed)*.

| Variable | What it turns off *(docs)* | What we saw |
|---|---|---|
| [`DISABLE_TELEMETRY`](https://code.claude.com/docs/en/env-vars) | [usage metrics](https://code.claude.com/docs/en/data-usage), and the fetching of feature flags | Alone, it stopped all first-party analytics, Datadog logs and feature-flag requests *(live run, code)*. |
| [`DISABLE_ERROR_REPORTING`](https://code.claude.com/docs/en/env-vars) | [error reports](https://code.claude.com/docs/en/data-usage) | No error report was sent in any run, with or without it. [What the code says](#what-this-does-not-cover) |
| [`CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY`](https://code.claude.com/docs/en/env-vars) | the "How is Claude doing?" survey | Not observable in print mode. |

The first variable does the work. The other two are explicit safeguards: neither error reports nor the survey appeared in our default runs, so their effect is documented rather than measured. According to the documentation, surveys are also off when `DISABLE_TELEMETRY`, `DO_NOT_TRACK` or `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` is set.

> [!WARNING]
> **`DISABLE_TELEMETRY=0` still turns telemetry off.** Any value counts, even `0` or `false`. To turn telemetry back on, remove the variable.

<details>
<summary>How each variable reads its value</summary>

| Variable | Takes effect with | Set to `0`, it |
|---|---|---|
| `DISABLE_TELEMETRY` | any non-empty value | still turns telemetry off *(docs; live run `dt-zero`)* |
| `DISABLE_ERROR_REPORTING`, `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` | any non-empty value | still takes effect *(docs)* |
| `CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY` | any non-empty value | still takes effect *(code)* |
| `DO_NOT_TRACK` | `1`, `true`, `yes` or `on` | leaves telemetry on *(docs; live runs `dnt-zero` and `dnt-one`)* |
| `DISABLE_AUTOUPDATER` | `1`, `true`, `yes` or `on` | leaves updates on *(code)* |

`CLAUDE_CODE_ENABLE_TELEMETRY=1` is a different switch: it turns on OpenTelemetry export even when `DISABLE_TELEMETRY=1` is set *(live run `safe-otel-bypass`; not described in the documentation)* or `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` *(code)*. Make sure it is unset if you run in a shared or corporate environment.

The documented values are on Anthropic's [environment variables](https://code.claude.com/docs/en/env-vars) page.

</details>

### 2. Windows: set the same variables for your user

Reading Claude Desktop's code, we found that the app starts some helper processes without reading `settings.json`, for example usage checks and side chats. We did not capture these helpers on the network. They only see environment variables, so setting the same variables for your Windows user covers them, and the terminal too:

```powershell
foreach ($name in 'DISABLE_TELEMETRY', 'DISABLE_ERROR_REPORTING', 'CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY', 'CLAUDE_CODE_USE_POWERSHELL_TOOL') {
  [Environment]::SetEnvironmentVariable($name, '1', 'User')
}
```

Then quit Claude Desktop completely (tray icon → Quit), start it again, and open new terminal windows.

**macOS and Linux:** `settings.json` covers the CLI. You can also `export` the variables in your shell profile. We did not test these platforms.

### 3. In the apps

- **Claude Desktop and claude.ai:** Settings → Privacy → "Your privacy choices". Turn off Analytics and Marketing, for every account you are signed in with. Do this even if you never touched them: as long as you have not chosen, the site counts both as allowed in many countries, for example the United States *(code)*. This stops the apps' own analytics, page measurements and advertising events *(code)*. It does not cover Claude Code, and it does not stop [Sift](#what-we-know-about-sift).
- **Model training:** a separate account setting at [claude.ai/settings/data-privacy-controls](https://claude.ai/settings/data-privacy-controls). None of the variables above changes it.
- **Remote Control,** if you do not continue sessions on your phone or in the browser: Settings → Code (or Claude Code). Set "Use Remote Control from your phone and other devices" to Off, or turn off "Connect new sessions to Remote Control", whichever your version shows ([docs](https://code.claude.com/docs/en/desktop#choose-what-remote-control-does)). If it already shows Off and you have never touched it, nothing is saved: then also set `"remoteControlAtStartup": false` in `~/.claude/settings.json` *(docs)*. Why: [What DISABLE_TELEMETRY does not cover](#what-disable_telemetry-does-not-cover).
- **Location metadata:** Settings → Privacy on claude.ai. The switch lets Claude use your time zone "to improve product experiences". It counts as on until you turn it off *(code)*.
- **Access to this computer and this browser:** two switches that work [before you have answered](#what-you-can-stop). Turn them off if you do not use Claude from other devices.

### 4. Check the result

The [quick check](#quick-check-no-extra-tools) takes two commands and no extra tools.

## Results

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/results-dark.svg">
  <img src="images/results-light.svg" width="100%" alt="Telemetry events per run with default settings: short prompt, CLI 2.1.347: 200; desktop engine 2.1.345: 262; CLI 2.1.354, mean of 3 runs: 208; desktop engine 2.1.358, mean of 2 runs: 239; a prompt that runs a shell command: 271; a 75-second session: 326. With the safe configuration, every one of these setups sent 0 events.">
</picture>

What the logging proxy saw per run, by configuration:

| Configuration | Runs | Analytics events, to Anthropic | Log events, to Datadog | Feature-flag requests |
|---|---|---|---|---|
| Default settings | 9 | 159–249 | 32–77 | 1 |
| `DO_NOT_TRACK=0` | 1 | 163 | 38 | 1 |
| `CLAUDE_CODE_DISABLE_FEATURE_FLAGS=1` | 1 | 155 | **0** *(flag-gated)* | **0** |
| **Safe configuration** | 20 | **0** | **0** | **0** |
| `DISABLE_TELEMETRY=1` alone | 3 | **0** | **0** | **0** |
| `DISABLE_TELEMETRY=0` | 1 | **0** | **0** | **0** |
| `DO_NOT_TRACK=1` alone | 1 | **0** | **0** | **0** |
| `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` | 1 | **0** | **0** | **0** |

The raw numbers, the exact commands and the open points of each day:

| Date | What was tested | Runs |
|---|---|---|
| [2026&#8209;12&#8209;15](results/2026-12-15-windows.md) | the safe configuration in every form, on CLI 2.1.347 and desktop engine 2.1.345 | 17 |
| [2026&#8209;12&#8209;16](results/2026-12-16-windows.md) | how variables read their values, broader switches, the attribution header, connectors, OpenTelemetry and `WebFetch` | 9 |
| [2026&#8209;12&#8209;31](results/2026-12-31-windows.md) | newer versions, and Sift and Datadog in the apps | 15 |
| [2026&#8209;12&#8209;31, desktop app](results/2026-12-31-desktop.md) | what Claude Desktop contacts, and what its files contain | no prompts |
| [2027&#8209;01&#8209;01](results/2027-01-01-windows.md) | claims of another analysis, and what else can be turned off | 8 |

<details>
<summary>Every setup, with sizes and versions</summary>

| Run | Analytics to Anthropic | Datadog | Feature-flag request |
|---|---|---|---|
| Default, short prompt, CLI 2.1.347 | 159 events, 325 KB | 41 events, 74 KB | 1 |
| Default, short prompt, desktop engine 2.1.345 | 199 events, 415 KB | 63 events, 115 KB | 1 |
| Default, prompt that runs a shell command | 211 events, 435 KB | 60 events, 114 KB | 1 |
| Default, 75-second session | 249 events, 519 KB | 77 events, 151 KB | 1 |
| Default, short prompt, CLI 2.1.354 (2026-12-31, 3 runs) | 162–183 events, 319–359 KB | 32–49 events, 59–87 KB | 1 |
| Default, short prompt, desktop engine 2.1.358 (2026-12-31, 2 runs) | 194–199 events, 392–399 KB | 37–48 events, 71–88 KB | 1 |
| `DO_NOT_TRACK=0` (CLI 2.1.347, 2026-12-16) | 163 events, 352 KB | 38 events, 73 KB | 1 |
| `CLAUDE_CODE_DISABLE_FEATURE_FLAGS=1` (CLI 2.1.347, 2026-12-16) | 155 events, 327 KB | **0** *(flag-gated)* | **0** |
| **Safe**, settings file, CLI 2.1.347 | **0** | **0** | **0** |
| **Safe**, settings file, desktop engine 2.1.345 | **0** | **0** | **0** |
| **Safe**, environment variables only | **0** | **0** | **0** |
| **Safe**, user settings file only, CLI 2.1.347 | **0** | **0** | **0** |
| **Safe**, user settings file only, desktop engine 2.1.345 | **0** | **0** | **0** |
| **Safe**, prompt that runs a shell command | **0** | **0** | **0** |
| **Safe**, 75-second session, CLI 2.1.347 | **0** | **0** | **0** |
| **Safe**, 75-second session, desktop engine 2.1.345 | **0** | **0** | **0** |
| **Safe**, CLI 2.1.354: settings file, environment variables, user settings file, 75-second session (2026-12-31, 5 runs) | **0** | **0** | **0** |
| **Safe**, desktop engine 2.1.358: settings file, user settings file, 75-second session (2026-12-31, 3 runs) | **0** | **0** | **0** |
| `DISABLE_TELEMETRY=1` alone | **0** | **0** | **0** |
| `DISABLE_TELEMETRY=1` alone, CLI 2.1.354 and desktop engine 2.1.358 (2026-12-31) | **0** | **0** | **0** |
| `DISABLE_TELEMETRY=0` alone (2026-12-16) | **0** | **0** | **0** |
| `DO_NOT_TRACK=1` alone (2026-12-16) | **0** | **0** | **0** |
| `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` (2026-12-16) | **0** | **0** | **0** |
| **Safe** + `CLAUDE_CODE_ATTRIBUTION_HEADER=0` (2026-12-16) | **0** | **0** | **0** |
| **Safe** + `ENABLE_CLAUDEAI_MCP_SERVERS=false` (2026-12-16) | **0** | **0** | **0** |

Two more safe runs, on OpenTelemetry (`safe-otel-bypass`) and the `WebFetch` preflight (`safe-webfetch`), are described in [`results/2026-12-16-windows.md`](results/2026-12-16-windows.md). The table also leaves out the 8 runs of [2027-01-01](results/2027-01-01-windows.md), which answered other questions. Their result was the same: telemetry with the default settings, none with the safe configuration.

*Note on `DISABLE_TELEMETRY=0`:* the proxy saw no telemetry request, but at capture time `analyze.mjs` returned `INCONCLUSIVE`, because the run also refreshed its OAuth token (`POST platform.claude.com/v1/oauth/token`) and the script did not know that host yet. The updated `analyze.mjs` accepts OAuth paths on `platform.claude.com`. We checked this on a synthetic reconstruction of the run only: the raw log of the original run was not kept, so it was not re-analyzed. On 2026-12-31 the run `safe-desktop-engine-75s` contained a real token refresh, and the updated script accepted it.

</details>

<details>
<summary>How the runs were set up</summary>

- Every run sent a prompt through Claude Code from a clean environment.
- Personal settings were ignored (`--setting-sources project`), so only the configuration under test was active. The exception is the "user settings file" rows, which loaded the user `settings.json` alone (`--setting-sources user`).
- Every run in the tables above got a valid verdict from [`verify/analyze.mjs`](verify/analyze.mjs), except `DISABLE_TELEMETRY=0` (see the note above): Claude Code exited normally, the model answered, every connection that reached the proxy was inspected, and no unknown host was contacted. In the 75-second runs, the TCP watcher also confirmed that nothing bypassed the proxy.
- In the default runs of 2026-12-31, the proxy answered the telemetry requests itself instead of forwarding them. Those rows show what Claude Code tried to send; none of it left the computer.

</details>

### Checked without the proxy

During each 75-second run we read the Windows TCP table of the Claude Code process tree (up to 8 processes: Claude Code and the shells it started) about 320 times. These are the servers it contacted:

| | Through the proxy | Directly |
|---|---|---|
| Default settings | only the proxy (127.0.0.1): nothing bypassed it | `api.anthropic.com` **and `http-intake.logs.us5.datadoghq.com`** |
| Safe configuration | only the proxy (127.0.0.1), with the CLI and the desktop engine | `api.anthropic.com` only |

### Tested versions

| Program | Versions |
|---|---|
| Claude Code CLI (npm, native Bun AOT binary `bin/claude.exe`) | 2.1.347, 2.1.354 |
| Claude Code engine bundled with Claude Desktop | 2.1.345, 2.1.358 |
| Claude Desktop (Windows, MSIX) | 19.9903.1, 20.10192.1, 20.12914.0 (code reading); in 20.10192.1 also [what the running app contacted](results/2026-12-31-desktop.md) |
| Claude in Chrome extension | 1.0.127 (code reading only) |
| Operating system | Windows 11 Pro |
| Account | personal claude.ai subscription |

## What still leaves your machine

The safe configuration keeps Claude Code working, so the requests below remain. They are the product itself or its configuration, not telemetry.

| Purpose | Request |
|---|---|
| **The model requests:** your prompts, the files and tool results Claude reads, and [some identifiers](#what-the-model-requests-carry) | `POST api.anthropic.com/v1/messages` |
| **Connectors:** the list of your `claude.ai` connectors | `GET api.anthropic.com/v1/mcp_servers` |
| Calls to these connectors, if you use any | `POST mcp-proxy.anthropic.com/v1/mcp/…` |
| **Sign-in:** OAuth token refresh for `claude.ai` | `POST platform.claude.com/v1/oauth/token` |
| **Configuration:** client configuration | `GET api.anthropic.com/api/claude_cli/bootstrap` |
| Fast-mode availability | `GET api.anthropic.com/api/claude_code_penguin_mode` |
| MCP server registry | `GET api.anthropic.com/api/directory/server-urls` |
| Whether to show the notice about your account's model-improvement setting | `GET api.anthropic.com/api/claude_code_grove` |
| **Plugins and skills:** sync of plugins, marketplaces and skills from your `claude.ai` account | `api.anthropic.com/api/oauth/organizations/…` |
| **Safety check:** hostname only, before the first `WebFetch` to each host in a session | `GET api.anthropic.com/api/web/domain_info` |
| **Updates:** update checks, model and plugin catalogs | `registry.npmjs.org`, `downloads.claude.ai` |

The switches for some of these are in [the next section](#what-disable_telemetry-does-not-cover).

<details>
<summary>In which runs we saw them</summary>

All of these were seen in live runs, some only under certain conditions:
- `platform.claude.com`: in `dt-zero` and `safe-desktop-engine-75s`.
- `claude_code_grove`: in 3 of the 10 opt-out runs on 2026-12-31. Its purpose comes from the code.
- `api.anthropic.com/api/oauth/organizations/…` and `registry.npmjs.org`: with personal settings loaded.
- `downloads.claude.ai`: for the official plugin marketplace (`safe-desktop-engine-75s`). The other catalogs come from the code.
- `domain_info`: in `safe-webfetch`.

</details>

### What the model requests carry

Besides your work, each model request carries two things that identify the client. Both go to Anthropic with the request itself:
- **`metadata`:** account, device and session identifiers *(code)*. It cannot be turned off.
- **An attribution block** at the start of the system prompt: the client version and a prompt fingerprint *(docs)*. Documented [`CLAUDE_CODE_ATTRIBUTION_HEADER=0`](https://code.claude.com/docs/en/env-vars) omits it *(live run `safe-attr0`: the system prompt was 192 characters shorter, and the attribution line was gone from the debug log)*.

Before you use that switch: the documentation says caching on a direct connection to the Anthropic API is unaffected, and that in some direct-connection setups the block stays on auto mode classifier requests. Messages in the binary indicate that with `0` the session does not use Message Threads and `/project` cannot set a Project *(code; not in the documentation)*.

## What DISABLE_TELEMETRY does not cover

`DISABLE_TELEMETRY=1` stops first-party analytics (`api.anthropic.com/api/event_logging/v2/batch`), Datadog operational logs (`http-intake.logs.us5.datadoghq.com`), Datadog error tracking (`browser-intake-us5-datadoghq.com`) and feature-flag fetching (`/api/eval/…`, `/api/eval-authed/…`). Other traffic has switches of its own:

| Traffic | `DISABLE_TELEMETRY` | The broader switch | Its own switch |
|---|---|---|---|
| Analytics, Datadog logs, feature flags | ✅ stops | ✅ stops | |
| Client configuration, fast mode, MCP registry | stays | ✅ stops | |
| Auto-updates, feedback commands | stays | ✅ stops | `DISABLE_AUTOUPDATER=1`, `DISABLE_FEEDBACK_COMMAND=1` |
| `claude.ai` connectors | stays | stays | `ENABLE_CLAUDEAI_MCP_SERVERS=false` |
| `WebFetch` safety check | stays | stays | `skipWebFetchPreflight: true`, not recommended |
| Attribution block in model requests | stays | stays | `CLAUDE_CODE_ATTRIBUTION_HEADER=0` |
| `metadata` in model requests | stays | stays | none |
| Transcripts of sessions connected to Remote Control | stays | ✅ no new connections *(docs)* | `disableRemoteControl: true` |
| View-only copies of sessions on claude.ai | not tested | not tested | `autoUploadSessions: false` |
| OpenTelemetry, if somebody turned it on | stays | stays | remove `CLAUDE_CODE_ENABLE_TELEMETRY` |

*The broader switch is `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`. It turns off much more than telemetry, so it is [not part of the safe configuration](#deliberately-not-used).*

**What `DISABLE_TELEMETRY` stops besides telemetry.** With default settings, Claude Code asked GitHub about the repository in the current folder (`GET api.github.com/repos/<owner>/<name>`) in both runs that used a shell command. With `DISABLE_TELEMETRY=1`, it did not ask in any of 4 such runs *(live run `default-auto`, `safe-auto`, `safe-auto-cache`)*. We do not know what the answer is used for.

<details>
<summary>Details and evidence for each row</summary>

- **Client configuration, fast mode, MCP registry** (`GET api.anthropic.com/api/claude_cli/bootstrap`, `/api/claude_code_penguin_mode`, `/api/directory/server-urls`). They stay with `DISABLE_TELEMETRY=0` and `DO_NOT_TRACK=1` *(live runs `dt-zero` and `dnt-one`)*. Documented [`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`](https://code.claude.com/docs/en/env-vars) removes all three *(live run `nonessential`)*.
- **What else `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` turns off** *(docs)*: auto-updates, telemetry, error reporting, the `/feedback` command, Claude-drafted feedback, release notes, the PR and MR status badge checks, availability checks such as the fast mode check, artifacts, the background runs of plugin command sources, and feature-flag fetching (so Remote Control becomes unavailable). It does not affect the `WebFetch` check or the auto-install of the official plugin marketplace ([data usage](https://code.claude.com/docs/en/data-usage)).
- **Auto-updates and feedback commands.** Documented [`DISABLE_AUTOUPDATER=1`](https://code.claude.com/docs/en/env-vars) turns off background updates (`DISABLE_UPDATES=1` blocks all updates). Documented [`DISABLE_FEEDBACK_COMMAND=1`](https://code.claude.com/docs/en/env-vars) turns off `/feedback`, Claude-drafted feedback, `/bug` and `/share`; `DISABLE_BUG_COMMAND` is its older name. That `DISABLE_TELEMETRY` alone leaves update checks and these commands on comes from the code only.
- **`claude.ai` connectors** (`GET api.anthropic.com/v1/mcp_servers`, `POST mcp-proxy.anthropic.com/v1/mcp/…`). Even `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` leaves them active *(live run `nonessential`)*. Documented [`ENABLE_CLAUDEAI_MCP_SERVERS=false`](https://code.claude.com/docs/en/env-vars) turns them off *(live run `safe-nomcp`: no connector request, 4 requests in total)*. So does the documented setting [`disableClaudeAiConnectors: true`](https://code.claude.com/docs/en/settings-reference) *(docs; not tested by a run)*. Your `claude.ai` connectors then stop working.
- **`WebFetch` safety check** (`GET api.anthropic.com/api/web/domain_info`) *(live run `safe-webfetch`)*. According to the [settings reference](https://code.claude.com/docs/en/settings-reference), it runs before the first fetch to each host in a session. Documented `skipWebFetchPreflight: true` turns it off. We do not recommend this, because the domain safety check goes with it. `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` does not affect it ([data usage](https://code.claude.com/docs/en/data-usage)).
- **Attribution block and `metadata`** (`POST api.anthropic.com/v1/messages`). See [What the model requests carry](#what-the-model-requests-carry). That neither `DISABLE_TELEMETRY` nor `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` omits the attribution block was seen in live runs (`safe-attr0`, `nonessential`).
- **OpenTelemetry.** It is off by default. The [documentation](https://code.claude.com/docs/en/env-vars) describes `CLAUDE_CODE_ENABLE_TELEMETRY=1` as turning on OpenTelemetry collection, but not how it interacts with `DISABLE_TELEMETRY`. In our run with both set, Claude Code still created an OTLP log exporter and a metrics reader and tried to export both to the configured collector *(live run `safe-otel-bypass`)*. This setup checks neither `DISABLE_TELEMETRY` nor `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` *(code)*.
- **Remote Control.** While a session is connected, its transcript is stored on Anthropic's servers: your messages, Claude's answers and the tool activity ([docs](https://code.claude.com/docs/en/remote-control#connection-and-security)).
  - With `DISABLE_TELEMETRY` alone, Remote Control stays available, unless your organization requires trusted devices. It then no longer connects by itself through Claude Code's own default. `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` makes it unavailable *(all docs)*.
  - If the app offers your folders to other devices, it also sends the computer's name, and the path, branch and repository address of each offered folder *(code)*.
  - To stop only the automatic connection, use the setting in [the app](#3-in-the-apps), or in the terminal `/config` → "Enable Remote Control for all sessions". With Off in the app, other devices cannot start new sessions on this computer either. With only the switch in `/config`, they still can *(docs)*.
  - To turn it off completely, set the documented [`disableRemoteControl: true`](https://code.claude.com/docs/en/settings-reference#disableremotecontrol). Claude Code then refuses to start it *(docs; [observed](results/2027-01-01-windows.md#remote-control))*, and you can no longer start or continue sessions on this computer from another device. SSH sessions follow the settings of the other machine *(docs)*.
  - **Finish remote work before you set it.** The app reads this setting again every 15 minutes *(code)*. In our case, 14 minutes after the change it stopped a session that was started from claude.ai in the middle of its work, and archived all 26 such sessions of the offered folder on Anthropic's side ([observed](results/2027-01-01-windows.md#remote-control)). The local copies of the sessions stayed. A session that you started on this computer and connected yourself can stay connected until you turn Remote Control off for it *(docs)*.
  - To delete what is already stored, search Settings on claude.ai for "Delete sessions stored by Anthropic". If some sessions remain in the list after that, delete them one by one ([docs](https://code.claude.com/docs/en/data-usage)).
- **View-only copies.** `/config` has a switch "Auto-upload sessions to claude.ai (view-only)", saved as `autoUploadSessions` *(code)*. The settings reference does not list it, and we do not know its default. Look at it once, and turn it off if it is on.
- **Four addresses that another analysis names** ([source](https://codeberg.org/1395800/claude-client-forensics-v2)): `/api/claude_code/policy_limits`, `/api/claude_code/organizations/metrics_enabled`, `/api/claude_code/settings` and `/v1/messages/evaluate_safeguards`. They are in the program *(code)*, but none of our 8 runs on 2027-01-01 used them.
  - According to that analysis, which read the code for macOS, the first three do not ask for `DISABLE_TELEMETRY`.
  - The fourth is a safety check that can carry the Git status and the open tabs of Claude in Chrome. According to the same analysis, `DISABLE_TELEMETRY=1` stops it. If so, the safe configuration also turns off that check. We could not confirm this.
  - The [documented switch](https://code.claude.com/docs/en/env-vars) for the server's review of actions in auto mode is `CLAUDE_CODE_AUTO_MODE_SERVER=0`. We leave it alone: the review is a safety check, and newer versions ignore the switch from 2027-02-16 *(docs)*.
- **More switches for features that talk to claude.ai** *(docs: [settings](https://code.claude.com/docs/en/settings-reference), [variables](https://code.claude.com/docs/en/env-vars))*. None of them is about telemetry. Each turns off a feature:
  - `syncClaudeAiSkills: false` and `syncClaudeAiPlugins: false`: no download of your account's skills and plugins in terminal sessions.
  - `enableArtifact: false`: no publishing of results as private pages on claude.ai.
  - `CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL=1`: no automatic registration of the official plugin marketplace.
  - `/voice` sends your recorded speech to Anthropic. It runs only if you start it.

</details>

## What you give up

Turning telemetry off also turns off feature-flag fetching. Anthropic [documents this and lists the affected features](https://code.claude.com/docs/en/env-vars#features-that-need-feature-flag-fetching). In our runs:

| | Default | Safe configuration |
|---|---|---|
| Built-in tools, CLI | 16 | 15: the advisor is gone |
| Built-in tools, desktop engine | 21 | 17: the advisor, `SearchPlugins`, `SuggestPluginInstall` and `SuggestSkills` are gone |
| PowerShell tool on Windows | yes | yes, thanks to `CLAUDE_CODE_USE_POWERSHELL_TOOL` |
| System prompt | complete | without flag-gated guidance: about 1,300 characters shorter in 2.1.345 and 2.1.347, about 1,500 in 2.1.354 and 2.1.358 |
| Model picker | catalog served by Anthropic | may list fewer models; choosing one by its ID still works |
| New flag-gated features | arrive as they roll out | wait until you turn telemetry back on |

On the model picker: the debug log shows `[servedCatalog] off (flag)`, and `claude --model claude-fable-5-2`, for example, was answered normally.

## What this does not cover

**Claude Desktop**

- **The app's own reports.** Analytics, crash reports and Sift belong to the app, not to Claude Code. [What the apps send, and what stops it](#what-the-apps-send-and-what-stops-it) lists them, with those that have no off switch.
- **The traffic of a session opened from the Code tab.** The variables reach such a session: we found them in its environment *(observed)*. On the network, we tested the engine that the app bundles, with the variables the app sets for personal accounts, but started it ourselves.

**Claude Code**

- **Error reports.** None was sent in any of our runs, so we could not observe `DISABLE_ERROR_REPORTING` at work. The documentation says it opts out of [error reports](https://code.claude.com/docs/en/data-usage), so it stays in the safe configuration. The code of CLI 2.1.347 adds *(code)*:
  - There is no Sentry SDK, and error reports go to Datadog (`browser-intake-us5-datadoghq.com/api/v2/logs`). Both are still so in 2.1.354 and 2.1.358.
  - `DISABLE_TELEMETRY=1` already blocks sending them. `DISABLE_ERROR_REPORTING=1` also stops local error logging.
- **Interactive sessions.** We drove Claude Code in print mode (`-p`). With telemetry off, the telemetry module does not start at all (debug log), so a different result in interactive mode is unlikely. Still, we did not capture an interactive session.
- **Future versions.** Claude Code changes often. Re-run the check after updating.

**Everything else**

- **claude.ai in a browser, and the mobile apps.** For claude.ai, see [What the apps send, and what stops it](#what-the-apps-send-and-what-stops-it). We did not check the mobile apps.
- **Server-side logs.** Whatever Anthropic records on its servers when it answers your requests.
- **macOS and Linux.** Only Windows 11 was tested.

## What the apps send, and what stops it

The safe configuration covers Claude Code only. The claude.ai site, the Claude Desktop window, which shows that site, and the Claude in Chrome extension send reports of their own. This diagram shows the ones for outside companies:

```mermaid
---
config:
  flowchart:
    wrappingWidth: 300
---
flowchart LR
    accTitle: Which outside companies the Claude programs report to, and what stops it
    accDescr: Claude Code reports to Datadog, which the safe configuration stops. The Chrome extension reports to Datadog and Sentry, which only a hosts block stops. claude.ai and the Claude Desktop window report to Datadog and to advertising companies, which refusing Analytics and Marketing stops, and to Sift, which only a hosts block stops.

    CODE["Claude Code"]
    EXT["Claude in Chrome<br>extension"]
    WEB["claude.ai and the<br>Claude Desktop window"]

    LOG["Datadog<br>http-intake.logs.us5.datadoghq.com"]
    INT["Datadog<br>browser-intake-us5-datadoghq.com"]
    SEN["Sentry<br>o1158394.ingest.us.sentry.io"]
    RUM["Datadog, through the site<br>claude.ai/api/v2/rum"]
    ADS["Google, Meta, Microsoft and others,<br>through a.claude.ai"]
    SIFT["Sift<br>s-cdn.anthropic.com"]

    CODE -.-x|"logs"| LOG
    CODE -.-x|"error reports"| INT
    EXT -->|"page measurements"| INT
    EXT -->|"error reports"| SEN
    WEB -.->|"fallback"| INT
    WEB -.->|"page measurements"| RUM
    WEB -.->|"advertising events"| ADS
    WEB -->|"fraud checks"| SIFT

    classDef pc fill:#57606a,stroke:#57606a,color:#ffffff
    classDef sift fill:#007a63,stroke:#007a63,color:#ffffff
    classDef datadog fill:#b8480f,stroke:#b8480f,color:#ffffff
    classDef sentry fill:#6a4ce2,stroke:#6a4ce2,color:#ffffff
    classDef ads fill:#a0307a,stroke:#a0307a,color:#ffffff
    class WEB,EXT,CODE pc
    class SIFT sift
    class RUM,INT,LOG datadog
    class SEN sentry
    class ADS ads
```

*Dotted line with a cross: stopped by the safe configuration. Dotted arrow: stopped by refusing Analytics and Marketing in the app, according to the code. Solid arrow: only a hosts block stops it.*

### What you can stop

| What | What stops it | Sent by | Address |
|---|---|---|---|
| **Usage analytics** | [refusing Analytics](#3-in-the-apps) *(code)* | claude.ai, Claude Desktop | `claude.ai/api/event_logging/…` |
| **Page measurements,** to Datadog | [refusing Analytics](#3-in-the-apps) *(code)* | claude.ai, Claude Desktop | `claude.ai/api/v2/rum`; as a fallback `browser-intake-us5-datadoghq.com` |
| **Delays of typing and of the interface,** known as Mojito | [refusing Analytics](#3-in-the-apps) *(code)* | claude.ai, Claude Desktop | `claude.ai/api/mojito/v1` |
| **Advertising events,** for Google, Meta, Microsoft and others | [refusing Analytics or Marketing](#3-in-the-apps) *(code)* | claude.ai, Claude Desktop | a hidden frame on `a.claude.ai` |
| **Fraud checks,** by Sift | only a [hosts block](#optional-block-the-hosts) *(observed)*; we found no documented switch | claude.ai, Claude Desktop | `s-cdn.anthropic.com` |
| **Page measurements and error reports** of the extension, to Datadog and Sentry | a [hosts block](#optional-block-the-hosts) | Claude in Chrome | `browser-intake-us5-datadoghq.com`, `o1158394.ingest.us.sentry.io` |
| **Logs and error reports** of Claude Code, to Datadog | the [safe configuration](#the-safe-configuration) *(logs: live run; error reports: code)* | Claude Code | `http-intake.logs.us5.datadoghq.com`, `browser-intake-us5-datadoghq.com` |

- **Advertising events are few** *(code)*: a new account, the end of the introduction, a payment or a new plan, and some public pages when you open them from an ad. For Google, they carry a hash of your email address.
- **Usage analytics contain the number of projects on your computer** *(code)*, as a rough step: 0, 1, 2 to 4, or 5 and more. Names and folders are not part of this report. [Where the number comes from](#what-the-app-reads-on-your-computer).
- **The extension** reads the Analytics choice of your account, but a flag on Anthropic's side decides whether that choice counts *(code)*. So we do not list it as a way to stop the extension.
- **In Google Docs, Sheets and Slides,** the extension can show a Claude button. Its settings have a switch for it *(code)*.
- **Two permissions count as given until you answer** *(code)*. Anthropic can start the question with a flag. The answer then counts as yes for 14 more days.
  - In Claude Desktop: "Allow Claude access to this computer". It is about Claude on your other devices and in the cloud. Each folder needs its own permission as well.
  - In the extension, under Permissions: "Allow Claude access to this browser from other apps".
- **Account settings on claude.ai** that decide what Claude keeps or uses: "Generate memory from chat history", "Search and reference chats" and "Location metadata" *(code)*. Incognito chats stay out of history and memory.

### What you cannot stop, or should not

This is for personal accounts. A block does not help with these reports: they go to addresses that Claude itself needs. The traffic is encrypted, so a hosts file or a firewall cannot see which request is a report. It can only block Claude as a whole. What else there is: [Stricter ways, and their price](#stricter-ways-and-their-price).

| What | Good to know | Address |
|---|---|---|
| **Crash and error reports** of the app, with memory dumps | Anthropic's release notes say that a dump can hold conversation text. Since 18.19841.0, [blocking Sentry does not stop these reports](https://claude.com/docs/third-party/claude-desktop/firewall) *(docs)*. | `claude.ai/api/landfill/…` |
| **Failure notices,** for example about a failed update | They name no account, and do not ask for the Analytics choice *(code)*. | `claude.ai/api/event_logging/v2/batch` |
| **Update check** with an ID of the installation | A policy can stop it, but security updates stop with it: [not recommended](#deliberately-not-used). | `api.anthropic.com/api/desktop/…/update` |
| **Feature check** at every start and about once an hour, with an ID of the installation | The app asks which features are on for you. We found no switch for it *(code)*. | `claude.ai/api/desktop/features` |
| **Request headers** with an ID of the installation, app and system version, device class and memory | Nothing turns them off *(code)*. | requests to `claude.ai` |
| **Linked computer:** its name and platform | Part of the feature that lets Claude use this computer from your other devices. The app's setting "Allow Claude access to this computer" decides whether Claude may, and [counts as on until you answer](#what-you-can-stop) *(code)*. | `claude.ai/api/…/cowork/remote_devices` |
| **Trusted computer:** "Claude Desktop on" and the computer's name | The app registers the computer when Anthropic's server asks for a trusted device, for example for Remote Control *(code)*. That requirement is off by default *(docs)*. | `/api/auth/trusted_devices` |
| **Files you attach to a cloud session** | If Anthropic has turned this on for the session, the upload starts when you attach the file, before you send the message *(code)*. So attach only what you want to send. | Anthropic's file storage |
| **Standing connection** of Claude in Chrome | While you are signed in with a personal account, the extension keeps a connection open, with a sign of life every 20 seconds. It carries the account ID, a random device ID, the system and the version *(code)*. Other apps reach the browser through it. We found no switch. It ends when you sign out of the extension or turn the extension off. | `bridge.claudeusercontent.com` |
| **Address check** in the app's built-in browser: site and path of a page | A safety check before Claude opens or reads a page. Leave it on. | `claude.ai/api/web/url_hash_check/…` |

Anthropic documents switches for crash reports and analytics [in third-party mode only](https://claude.com/docs/third-party/claude-desktop/telemetry), and the app ignores them for personal accounts *(docs, code)*. What each report contains is in the [results](results/2026-12-31-desktop.md#what-the-apps-code-sends).

The ID of the installation is one random number that the app makes once. Crash reports, update check, feature check and request headers all carry it, so they can be matched with each other *(code)*.

### What the app reads on your computer

Reading is not sending. These are the parts of the app that look at files of other programs *(code)*:

| What | When | What happens with it |
|---|---|---|
| **Your projects:** folders recently opened in VS Code, Cursor and Zed, and the contents of usual folders such as `code`, `projects` or `source/repos` | while the list of Code sessions is open, at most about every 30 minutes | The app offers the folders to you, and looks there for the local copy of a repository. In the analytics, we found only [the rough number](#what-you-can-stop). |
| **Settings of other editors:** theme, fonts, tab size, terminal, keyboard shortcuts, and recent SSH and WSL targets | A flag on Anthropic's side turns this on. It was on for the test account. | The app hands them to the claude.ai page in its window. We do not know whether the page sends them on. |
| **Profiles of other browsers:** on Windows, only Firefox | when the built-in browser is shown | The app finds out whether it can offer you to import cookies. The list itself goes to the page only in the window for the import. |

**We found no switch for the first two.** Refusing Analytics stops the report with the number of projects *(code)*. Without Code sessions, the app would not read the editor settings either, but a policy that turns them off takes the whole Code tab with it.

**Which editors.** The app has quiet calls for VS Code, VS Code Insiders, VSCodium and Zed. Its ordinary calls also cover Cursor, Windsurf and Antigravity. It does not check whether you asked for either, so the page could read all seven. Only keys from a fixed list are passed on with their values. Of the others, the page learns a few known names and how many there are.

<details>
<summary>Other companies, contacted only when you use a feature</summary>

| Company | Where | What for |
|---|---|---|
| Stripe | payment pages | payments, with a check of the device against payment fraud |
| hCaptcha | sign-in, codes by email, invitations | telling people and programs apart |
| Intercom | support chat | support |
| Google | lists of connectors and websites | their icons, so Google learns the names of the sites |

All of this is from the site's code. A block would break the feature, so leave them alone.

</details>

<details>
<summary>Similar names that are not collectors in use</summary>

- `hexagon-analytics.com` is the default address inside Sift's script. Claude's pages replace it with `s-cdn.anthropic.com`.
- `browser-intake-datadoghq.com` and its `us3`, `ap1`, `ap2`, `eu` and `ddog-gov` variants belong to other Datadog regions. Claude's own settings name only `us5`.
- `api.us5.datadoghq.com` and the `mcp.….datadoghq.com` names belong to the Datadog connector, which you would have to add yourself.

</details>

<details>
<summary>Claims by others that turned out smaller than they sound</summary>

All of them are from [one analysis](https://codeberg.org/1395800/claude-client-forensics-v2). We compared it with the files of Claude Desktop 20.10192.1 and of the extension 1.0.127 on Windows *(code)*:

- **Recording keystrokes for 30 seconds.** We found a buffer that keeps keys typed while the page is still loading, and hands them to the page, so that they are not lost. It ends after 30 seconds at the latest. We found no report with them.
- **Silently reading seven editors.** The quiet calls cover four, the ordinary ones all seven: [What the app reads on your computer](#what-the-app-reads-on-your-computer). In the copy of the page inside the app, we found no call that reads them. The live page can differ.
- **A collector with 737 "content-free keys".** It is a list of names of notices. The page uses it to decide which notices it may still count for organizations with stricter data rules.
- **Sending the address of Google Meet calls.** The extension does this only after you have agreed on claude.ai. Before that, the code of the call goes there only if you click the extension's button. Once you have agreed, it sends the address of each call you open.

We did not check its claims about macOS, Linux and encryption.

</details>

### Checks that Anthropic has removed

There is nothing to turn off here. Update the app if yours is older.

- **Umber Finch,** a fraud-prevention test in Claude Desktop. [Anthropic says](https://support.claude.com/en/articles/19289096) that it ran from December 15 to 27, 2026 on fewer than 10% of personal accounts, and collected device identifiers and details about hardware, system and network settings. According to the same article, the code is removed in 20.3155.2 (stable channel), 20.9373.0 (latest) and 19.39161.8 (staggered). We found nothing of it in 20.10192.1 and 20.12914.0 *(code)*.
- **The mobile apps** had code for a similar check. Anthropic says in the same article that it is turned off and that the data is being deleted *(docs)*. We did not check the mobile apps.
- **Glistening Summit,** a check of browser and device details in the website's code, [described by other researchers](https://github.com/LiteLoaderCC/claude-risk-control-report). It is not in the files of these two versions either *(code)*. We did not search the live website for it.

To see whether they ran on your computer, use [LayoutXML/Umber-Finch-check](https://github.com/LayoutXML/Umber-Finch-check), a read-only script for Windows, macOS and Linux. Our own check is [`node verify/desktop.mjs code`](#check-the-apps).

### What we know about Sift

- **It is Sift's server under an Anthropic name.** `s-cdn.anthropic.com` is a DNS alias of `b-0.hexagon-cdn.com`, its certificate is issued to Sift Science, Inc., and the script is byte-identical to the one on `cdn.sift.com`. This is public data, and you can [repeat the check](results/2026-12-31-windows.md#sift). Of 74 Anthropic names in the app's code, it is [the only one that leads to a collector](results/2026-12-31-desktop.md#where-anthropics-own-addresses-lead). Anthropic [lists Sift](https://trust.anthropic.com/subprocessors) as a subprocessor for fraud and abuse detection.
- **Refusing Analytics and Marketing does not stop it** *(observed in Chrome on 2026-12-31)*. With both refused, opening the claude.ai start page loaded the script and sent a report with 78 fields. Among them were the page title and the account, session and device IDs.
- **Claude Desktop contacts it too** *(observed)*. The app's own network records show an answer from Sift within a minute of the app's start. We did not capture what was sent. [LiteLoaderCC](https://github.com/LiteLoaderCC/claude-risk-control-report) did, in the same version on macOS.
- **Chat titles went to it, Anthropic says.** In [a notice of its own](https://support.claude.com/en/articles/19350237-chat-titles-and-location-data-erroneously-shared-with-our-fraud-prevention-provider), Anthropic writes that it sent chat, project and artifact titles to Sift without meaning to *(docs)*:
  - from Claude on the web and in Claude Desktop, on all plans, from June 2024 to December 2026;
  - a title can quote your prompt word for word, and a page address could hold the prompt of a prefilled link;
  - in limited cases, Sift may also have collected the location of a phone that had allowed the mobile app to see it;
  - full conversations were not shared, and neither were titles from Claude Code in the terminal or from the API.

  Anthropic says it is fixing this and that Sift is deleting the data. It asks you to restart Claude Desktop, reload open tabs and update the mobile app. It also [apologized](https://x.com/AnthropicAI/status/2138823724597948788) and announced audits of its vendors and of its own data collection.
- **What others saw before that notice.** A [report captured in September 2026](https://github.com/DavidBellamy/claude-sift-beacon-evidence) contained the title of a private chat. The site's code of 2026-12-31 skips these reports on chat, Cowork, Code and artifact pages, but not on others, such as the start page and the chat list *(code)*. On the same day, the site began to replace the page title in these reports with "Claude", [another researcher found](https://github.com/osauer/claude-sift-consent-evidence).
- **Its script does not look for a way around a block** *(observed in a test browser)*. On an empty page without a network, it tried once per page view, with one address, and then gave up. It also sets a cookie, `__ssid`, which [lasts 13 months](https://privacy.claude.com/en/articles/10023541-what-cookies-does-anthropic-use). A block does not delete that cookie, and it belongs to `.claude.ai`, so the browser keeps sending it to Anthropic. On the test computer, Chrome recorded a use of it hours after the block *(observed)*. Whether Anthropic passes it on to Sift, your computer cannot show. [How to delete it](#optional-block-the-hosts).
- **Claude Code does not use it.** The binaries contain no Sift address, and Cowork has `s-cdn.anthropic.com` on its own list of blocked hosts *(code)*.

### Optional: block the hosts

> [!CAUTION]
> This is not part of the safe configuration. Anthropic does not document it, and names `s-cdn.anthropic.com` among [the hosts that a firewall should allow](https://code.claude.com/docs/en/desktop#network-access-requirements) for the app. The block affects every program on the computer. Sift is used against fraud, and we did not test signing in, payments or account checks with the block on.

On Windows, run this once in PowerShell as administrator:

```powershell
$hosts = "$env:SystemRoot\System32\drivers\etc\hosts"
if (-not (Test-Path "$hosts.bak-claude")) { Copy-Item $hosts "$hosts.bak-claude" }
$names = 's-cdn.anthropic.com', 'browser-intake-us5-datadoghq.com', 'o1158394.ingest.us.sentry.io'
Add-Content $hosts (@('') + ($names | ForEach-Object { "0.0.0.0 $_"; ":: $_" }))
ipconfig /flushdns
```

Then quit Claude Desktop (tray icon → Quit) and your browser and start them again. A page that is already open keeps the script it has loaded.

To check the result, run `curl.exe -I https://s-cdn.anthropic.com/js/s-122.js`. It should answer `Could not resolve host`. Do not check with `nslookup`: it ignores the hosts file, so it shows Sift's address even when the block works. On our test machine the names also stopped resolving in Chrome and in Claude Desktop's built-in browser. After a restart with the block on, Claude Desktop opened normally and stayed signed in, and [its records show no new answer from Sift](results/2026-12-31-desktop.md#which-collectors-the-app-contacted). You can repeat that with [`node verify/desktop.mjs contacts`](#check-the-apps). We did not re-test a claude.ai page in a browser.

Then delete the cookie that Sift has left behind. In Chrome, open claude.ai, press F12, and go to Application → Cookies → `https://claude.ai`. Right-click `__ssid` and choose Delete. Leave the other cookies alone, because some of them keep you signed in. For Claude Desktop, we have not checked whether the cookie is there.

The block does not stop:
- Datadog measurements that go through `claude.ai`: turn off Analytics [in the apps](#3-in-the-apps);
- Claude Desktop's crash and error reports, which also go to `claude.ai`;
- anything that reaches the server without looking up its name: see [What gets around a hosts block](#what-gets-around-a-hosts-block);
- new addresses: check again after updates.

<details>
<summary>More names to block</summary>

The safe configuration and your choices in the app already stop the first three rows. A block also holds if a choice gets lost, for example when you sign in with another account. Claude's pages do not use the last row today:

| Name | Who uses it |
|---|---|
| `a.claude.ai`, `a.claude.com`, `a.anthropic.com` | the hidden frame for advertising events |
| `a-api.anthropic.com`, `a-cdn.anthropic.com` | Segment, the website's analytics |
| `http-intake.logs.us5.datadoghq.com` | Claude Code, for its logs to Datadog |
| `hexagon-analytics.com`, `cdn.sift.com`, `cdn.siftscience.com`, `b-0.hexagon-cdn.com` | Sift under its own names, on other companies' sites |

On the test computer, Claude Desktop and Claude Code kept working with these names blocked as well *(observed)*.

</details>

To undo it, delete the added lines from the hosts file.

### What gets around a hosts block

A hosts block stops names, not addresses. We tried to get past it in a test browser, with Sift's server as the target *(observed)*: first with the block alone, then together with the firewall rule below.

| Way around the block | Hosts block alone | Hosts block and firewall rule |
|---|---|---|
| Encrypted DNS in the browser (DNS over HTTPS) | blocked | blocked |
| A connection that is already open | **gets through** until the program restarts | cut at once |
| A proxy on the same computer that looks up names itself | **gets through** | blocked |
| A program that knows the address and needs no name | **gets through** | blocked |
| A new name for the same server | **gets through** | blocked |
| A new name and a new server | **gets through** | **gets through** |
| A proxy on another computer, or a VPN extension in the browser | **gets through** | **gets through** |

The first four rows are [tests](results/2026-12-31-desktop.md#ways-around-the-hosts-block). The others follow from how the two locks work. We did not test a VPN for the whole computer.

**We found no sign that Claude Desktop uses any of these ways:** in the hours after the block, Sift did not answer it once, and Windows' [list of stopped connections](results/2026-12-31-desktop.md#ways-around-the-hosts-block) has no attempt by the app. What Anthropic's servers may pass on to Sift is a different matter, and no check on your computer can show it.

**A second lock: the firewall.** On Windows, run this in PowerShell as administrator, in addition to the hosts block:

```powershell
$ip = (Resolve-DnsName s-cdn.anthropic.com -Type A -Server 1.1.1.1 -NoHostsFile).IPAddress
if ($ip) {   # keep this line: a rule without an address would block everything
  Get-NetFirewallRule -DisplayName 'Block Sift (Claude)' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  New-NetFirewallRule -DisplayName 'Block Sift (Claude)' -Direction Outbound -Action Block -RemoteAddress $ip
}
```

The first line asks a public DNS server, Cloudflare's, because the name no longer resolves on your computer. To check the rule, run this in the same window. It should answer `Failed to connect`:

```powershell
curl.exe -I --resolve "s-cdn.anthropic.com:443:$ip" https://s-cdn.anthropic.com/js/s-122.js
```

- **The address can change.** Run the commands again after updates of the app.
- **Other companies use the same server.** On their sites, Sift's fraud check then fails, too.
- **Sift's server had no IPv6 address,** but Datadog's has some. If you want the same lock for `browser-intake-us5-datadoghq.com`, ask for both kinds with `-Type A_AAAA`, and give the rule a name of its own. It then stops Datadog's US5 region for every program on the computer.
- **To undo it,** run `Remove-NetFirewallRule -DisplayName 'Block Sift (Claude)'` as administrator.

### Stricter ways, and their price

Both locks end where `claude.ai` begins, because they cannot tell a report from a message. These ways go further. We tested the first one, and the rules for the second.

| Way | What it adds | Price |
|---|---|---|
| **Claude Code in a terminal instead of the app,** with the [safe configuration](#the-safe-configuration) | No telemetry in any of our runs *(live run)*, and no Sift address in the program *(code)* | No chat window, no Cowork and none of the app's other features |
| **claude.ai in a browser with a content blocker,** such as uBlock Origin in Firefox or [uBlock Origin Lite](https://github.com/uBlockOrigin/uBOL-home) in Chrome | It sees full addresses, so it can block a report to `claude.ai` and let your messages pass. | You have to add rules of your own, see below. |
| **A DNS filter that follows aliases,** such as [Pi-hole](https://docs.pi-hole.net/ftldns/configfile/) | With a rule for `hexagon-cdn.com`, it also stops new Anthropic names for Sift's server, on every device in your network. | A device that is always on. A browser with encrypted DNS goes around it. |
| **A local filter that opens HTTPS,** such as [fingerless-claude](https://github.com/dawsbot/fingerless-claude) | It can stop single requests to `claude.ai`. | It can read all your chats, and your system or browser has to trust its certificate. We do not recommend it. |
| **Third-party mode** of Claude Desktop | The only mode with [documented switches](https://claude.com/docs/third-party/claude-desktop/telemetry) for telemetry | It is for companies with their own access to the models, not for a claude.ai subscription. |
| **An objection** under the data protection law of your country | The only way that also reaches Anthropic's servers | It depends on where you live. Anthropic's [privacy policy](https://www.anthropic.com/legal/privacy) says how to ask. |

<details>
<summary>Rules for a content blocker</summary>

The ready-made lists cover only a part. On 2026-12-31, EasyPrivacy had a general rule that fits the measurements for Datadog, and AdGuard's list had one for Sift's current script. None of the four lists we searched (EasyList, EasyPrivacy, AdGuard, uBlock Origin) had one for Anthropic's own analytics or for Mojito.

These rules are for the addresses from the tables above:

```text
||s-cdn.anthropic.com^
||claude.ai/api/event_logging/
||claude.ai/api/mojito/
||claude.ai/api/v2/rum
```

In uBlock Origin Lite, paste them under "Custom filters" into the "Filter-creation sandbox", and save. The full uBlock Origin [no longer works in Chrome](https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline).

We tested the rules on 2027-01-01 in a test browser, Chromium 136 with uBlock Origin Lite 2026.1228.1533 *(observed)*:

- **Sift:** with its own lists alone, the blocker let a request for the script pass. With the first rule, it stopped the request inside the browser.
- **The other three:** we asked the browser which addresses they stop, without a request to `claude.ai`. They fit the reports, but not the address for your messages. We did not use claude.ai with them.

</details>

## Deliberately not used

| Method | Why it is not in the safe version |
|---|---|
| [`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`](https://code.claude.com/docs/en/env-vars) | Documented, but much broader than telemetry. It also turns off auto-updates (security fixes included), `/feedback`, release notes, artifacts and [more](#what-disable_telemetry-does-not-cover), and still leaves `claude.ai` connectors and the attribution block on *(docs; live run `nonessential`)*. |
| [`CLAUDE_CODE_DISABLE_FEATURE_FLAGS`](https://code.claude.com/docs/en/env-vars) | Removes flag-gated features, but not telemetry. In our run first-party analytics (`/api/event_logging/v2/batch`) kept running; only the Datadog logs, which depend on a feature flag, stopped *(docs; live run `ff-only`)*. |
| [`DO_NOT_TRACK=1`](https://code.claude.com/docs/en/env-vars) | Same effect as `DISABLE_TELEMETRY` *(docs; live run `dnt-one`)*. Use either one. We use `DISABLE_TELEMETRY`, which cannot be turned back on by mistake with `0`. |
| `CLAUDE_CODE_GB_DISK_CACHE_WHEN_TELEMETRY_OFF` | Undocumented. It brings back flag-gated features from the last cached flags, but freezes them, including Anthropic's remote kill switches. It did not bring telemetry back in our two runs with the safe configuration *(live run `safe-auto-cache`)*. |
| `CI=1` for Claude Desktop | Undocumented. It stops the app's crash reports, but every program started from the app then behaves as if it were running in CI. |
| Policy keys of Claude Desktop: `disableEssentialTelemetry`, `disableNonessentialTelemetry`, `disableNonessentialServices` | Documented for third-party mode only. The app ignores them for personal accounts *(docs, code)*. |
| Policy key `disableAutoUpdates` | It ends the update check with its ID, for personal accounts too *(code)*. But the app then gets no updates at all, security fixes included *(docs)*. |
| Editing `cachedGrowthBookFeatures`, codename flag variables | Forces server-controlled features. Unsupported, and the server can override it. |
| Patching the Claude Code binary or its JavaScript, mod loaders for Claude Desktop | Modifies signed software. The mod loader we looked at also needs administrator rights and turns off the app's integrity check. |
| Blocking hosts (hosts file, firewall) | Analytics share `api.anthropic.com` and `claude.ai` with the product itself. Blocking only Datadog leaves the main analytics stream untouched. Sift is a different case: it has its own host and no documented switch, so a block for it is described separately as [optional](#optional-block-the-hosts). |
| Start switches for Claude Desktop, such as `--host-resolver-rules` | They could lead single names nowhere, but the app refuses to start with them *(code)*. [Another researcher](https://github.com/samibs/ai-app-xray/issues/12) saw this on Linux, with the switch for a network log. |
| Windows Firewall rules for names | According to [Microsoft](https://learn.microsoft.com/en-us/windows/security/operating-system-security/network-security/windows-firewall/dynamic-keywords), they need Defender's network protection and do not work with encrypted DNS. The [rule for the address](#what-gets-around-a-hosts-block) needs neither. |
| "Telemetry-free" forks or rebuilds of Claude Code | Redistributed code from a source you cannot verify. |
| Variables that spoof plan, tier or account | Against the terms of use. The server enforces limits anyway. |

## Verify it yourself

The checks of Claude Code send one short prompt each, so they use a little of your plan. The [checks of the apps](#check-the-apps) send nothing.

### Quick check, no extra tools

```powershell
claude -p "Reply OK" --max-turns 1 --debug-file debug.txt
Select-String -Path debug.txt -Pattern 'cc-plugin-telemetry|event_logging|datadoghq'
```

On macOS and Linux, use `grep -E 'cc-plugin-telemetry|event_logging|datadoghq' debug.txt` for the second line.

| You get | It means |
|---|---|
| no output | the telemetry module did not run |
| about 20 lines | telemetry is on, as with default settings |

`debug.txt` contains your local paths and session details. Delete it afterwards and don't post it.

### Network-level check

Two independent observers watch one run: a proxy that reads every request, and a watcher that looks for connections around the proxy.

```mermaid
---
config:
  flowchart:
    wrappingWidth: 300
---
flowchart TB
    accTitle: How the network-level check works
    accDescr: run.mjs starts Claude Code from a clean environment. All requests pass through proxy.mjs, which logs them. On Windows, watch-connections.ps1 reads the connection table to find traffic around the proxy. analyze.mjs combines both logs into one of three verdicts.

    RUN["run.mjs<br>one prompt, clean environment"]
    CC["Claude Code"]
    PX["proxy.mjs<br>logs host, path and size"]
    WA["watch-connections.ps1<br>reads the Windows connection table"]
    NET["Internet"]
    AN["analyze.mjs<br>telemetry sent, no telemetry seen<br>or INCONCLUSIVE"]

    RUN --> CC
    CC -->|"all requests"| PX
    CC -.->|"anything around the proxy?"| WA
    PX --> NET
    PX --> AN
    WA --> AN

    classDef script fill:#2370cd,stroke:#2370cd,color:#ffffff
    classDef pc fill:#57606a,stroke:#57606a,color:#ffffff
    class RUN,PX,WA,AN script
    class CC,NET pc
```

Requirements:
- Node.js 18 or newer.
- OpenSSL. On Windows, run the commands from Git Bash, which ships it.
- The path to your Claude Code executable. In Git Bash on Windows:
  - native install: `"$USERPROFILE/.local/bin/claude.exe"`
  - npm install: `"$APPDATA/npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe"`
  - macOS and Linux: `claude` usually works as is.

```bash
CLAUDE_BIN="$USERPROFILE/.local/bin/claude.exe"   # your path from the list above
node verify/run.mjs default --bin "$CLAUDE_BIN" --isolate --watch
node verify/run.mjs safe    --bin "$CLAUDE_BIN" --isolate --watch --settings config/settings.json
node verify/analyze.mjs default safe
```

`--watch` works on Windows only; leave it out elsewhere.

| Run | Expected result |
|---|---|
| `default` | `RESULT: telemetry sent`, with `analytics`, `datadog` and `feature-flags` requests |
| `safe` | `RESULT: no telemetry seen` and `connections bypassing the proxy: none` |
| either | `RESULT: INCONCLUSIVE` means the run cannot prove anything: see [Troubleshooting](#troubleshooting) |

To test your real setup instead, with your own `settings.json` and environment:

```bash
node verify/run.mjs mine --bin "$CLAUDE_BIN" --keep-env --watch
node verify/analyze.mjs mine
```

### Proxy-independent check (Windows)

Without the proxy, `--watch` shows which servers Claude Code really connects to. A long prompt gives it time to poll often:

```bash
P="Use your shell tool to wait 70 seconds (Bash: sleep 70, or PowerShell: Start-Sleep -Seconds 70). Then reply DONE."
A="--turns 4 --arg --allowedTools --arg Bash,PowerShell"
node verify/run.mjs direct-default --bin "$CLAUDE_BIN" --isolate --noproxy --watch --prompt "$P" $A
node verify/run.mjs direct-safe    --bin "$CLAUDE_BIN" --isolate --noproxy --watch --prompt "$P" $A --settings config/settings.json
node verify/analyze.mjs direct-default direct-safe
```

Expected result: `direct-default` connects to `http-intake.logs.us5.datadoghq.com`, and `direct-safe` does not.

Analytics go to `api.anthropic.com`, the same address as the model requests, so only the proxy can tell them apart. This check confirms the Datadog result. It also lists every address, and `analyze.mjs` marks the run `INCONCLUSIVE` if DNS does not match an address to a known host.

### Check the apps

[`verify/desktop.mjs`](verify/desktop.mjs) looks at Claude Desktop. It only reads files, and it needs nothing but Node.js.

```bash
node verify/desktop.mjs contacts   # when did the app last get an answer from each collector?
node verify/desktop.mjs code       # which collectors do the installed files contain?
```

| You see in `contacts` | It means |
|---|---|
| a last answer from Sift after you set the [hosts block](#optional-block-the-hosts) and restarted the app | the block does not work |
| an older last answer from Sift, and a recent one from the control `claude.ai` | the block works |
| `-` | no record of this server |

For the browser, add `--data` with the folder of its profile, for example `"$LOCALAPPDATA/Google/Chrome/User Data/Default"` in Git Bash. On macOS and Linux, pass the app's folders with `--data` and `--app`; we did not test these systems.

Analytics, page measurements and crash reports go to `claude.ai` itself, so `contacts` cannot tell them apart. A recording can:
1. In Claude Desktop's menu, choose Help → Troubleshooting → Record Net Log (30s), and use the app for half a minute. The app saves `claude-netlog-….json` to your downloads folder.
2. Run `node verify/desktop.mjs netlog <file>`. It counts the requests to each collector.
3. Delete the recording. It contains the addresses of everything the app contacted, with IDs.

We tested step 2 with a recording from a plain Chromium, not with one from the app.

### What the scripts record

- **Not recorded:** headers, tokens, cookies, prompt text, field values and responses.
- **Private:** the raw logs in `verify/logs`, and recordings made by the app. They are ignored by git, but contain account and server IDs, and the debug logs contain local paths.
- **To share:** the output of [`verify/analyze.mjs`](verify/analyze.mjs), which masks the IDs. With your personal settings loaded, `--list` still shows the names of synced skills and npm packages: check it before you share it. The output of `verify/desktop.mjs` contains dates, but no IDs, no paths and no addresses other than the known collectors, as long as you leave out `--list`.

<details>
<summary>What the proxy logs, and how its certificate works</summary>

- **What is logged.** [`verify/proxy.mjs`](verify/proxy.mjs) logs method, host, path (query values removed), request size and response status.
  - For telemetry endpoints, it adds event names (only values that look like identifiers) and field names.
  - For model requests, it adds the model, the names of the built-in tools, the number of MCP tools (not their names) and the system prompt length.
  - Plain HTTP sent through a `CONNECT` tunnel (for example OpenTelemetry over `http://`) is logged like any other request instead of failing as a TLS handshake.
- **The certificate authority.**
  - Each proxied run creates a new one in a temporary folder and deletes it when the run ends, also after Ctrl+C. Only a crash of the script itself can leave it behind, in your temporary folder.
  - It is valid for 1 day.
  - It is trusted only by Claude Code and the processes Claude Code starts during the run (`NODE_EXTRA_CA_CERTS`).
  - It is never installed in your operating system.

</details>

## Troubleshooting

`RESULT: INCONCLUSIVE` prints its reasons next to it. The most common ones, and two start-up errors:

| Message | What it means | What to do |
|---|---|---|
| Claude Code exited with a code other than 0, or no model request succeeded | The run failed, so it proves nothing. | Check that you are signed in (`claude` works on its own), then run again. |
| TLS handshake failed | Claude Code refused the proxy's certificate for that host, so its traffic was not inspected. | Look at which host it names. |
| connections bypassed the proxy | Something sent traffic around the proxy. | Make sure no other proxy or VPN client redirects Claude Code. If the address is local, see the note below. |
| requests to hosts this script does not know | They may be harmless (a plugin or MCP server you use) or a new telemetry endpoint. | Look at them with `--list`. |
| the watcher failed or polled too little | The connection list is incomplete. | Run again; use the long prompt for more polls. |
| `openssl ... failed` | OpenSSL was not found. | Run from Git Bash, or set `OPENSSL` to the full path of `openssl.exe` (for Git for Windows: `C:\Program Files\Git\usr\bin\openssl.exe`). |
| `could not start "claude"` | On Windows, `claude` from npm is a script wrapper that Node cannot start directly. | Pass the executable with `--bin`, as shown above. |

**Local addresses.** `run.mjs` records the proxy port, so `analyze.mjs` counts a connection to any other local port as a bypass too. A local service that Claude Code talks to, such as a local MCP server, an IDE integration or a local OpenTelemetry collector, then shows up here: check the listed address before you treat it as a leak. Logs from older runs without a recorded proxy port keep the previous rule, which accepted any local address.

## Methodology

| Control | What it rules out |
|---|---|
| **Isolation:** every run starts from a clean environment, without personal settings | that something already set on the computer changes the result |
| **Positive control:** the same runs with default settings show telemetry through the same proxy | that the proxy is blind to telemetry |
| **Validity checks:** a run counts only if everything worked and was inspected | that a failed run passes as a clean one |
| **Completeness control:** we read the Windows TCP table of the whole Claude Code process tree | that traffic goes around the proxy |
| **Time control:** 75-second sessions | that reports are sent later, on a timer |
| **Two engines:** the npm CLI and the engine bundled with Claude Desktop | that the result holds for one of them only |
| **Three ways of applying the settings,** each tested alone: a `--settings` file, environment variables, the user `settings.json` | that the result depends on how you set the variables |

<details>
<summary>Details</summary>

- **Isolation.**
  - Each run starts from an environment with every `CLAUDE*`, `ANTHROPIC*`, `DISABLE_*`, `DO_NOT_TRACK`, `OTEL_*`, `BUN_*`, `ENABLE_*` and `MCP_*` variable removed (unless `--keep-env`).
  - Proxy and TLS variables (`HTTP(S)_PROXY`, `NO_PROXY`, `NODE_OPTIONS`, `NODE_EXTRA_CA_CERTS` and similar) are always removed, so nothing can route around the proxy.
  - Personal settings are excluded with `--setting-sources project`, or loaded alone with `--setting-sources user`.
  - Only the configuration under test is then added.
- **Validity checks.** A run counts only if Claude Code exits normally, a model request succeeds, every TLS handshake succeeds (so every connection that reached the proxy was inspected), no unknown host is contacted, and the log is complete. With `--watch`, the watcher must also have run, polled at least 10 times and seen no connection that bypassed the proxy. Otherwise the verdict is `INCONCLUSIVE`.
- **Completeness control.** Through the proxy, no connection other than the proxy itself appeared. Without the proxy, the Datadog address appeared in the default run only.
- **Two engines.** The bundled engine ran with the variables the app sets for personal accounts: `CLAUDE_CODE_ENTRYPOINT=claude-desktop` and `BUN_ENABLE_CRASH_REPORTING=0`.
- **Packaging in 2.1.347** *(code)*. The npm package `@anthropic-ai/claude-code@2.1.347` no longer ships a JavaScript `cli.js` bundle. It installs a native compiled Bun AOT executable (`bin/claude.exe`, ~315 MB) with no extractable JavaScript or bytecode (`contents=0`, `bytecode=0`) and with `--no-crash-report-upload` compiled into the binary (suppressing `bun.report`). Public analyses and patching tools designed around `cli.js` or unpacked `.bun` JS bundles are therefore outdated for 2.1.347. 2.1.354 is still a single `bin/claude.exe` without `cli.js`.
- **Desktop app statements** come from reading the app's shipped JavaScript, first in 19.9903.1 and on 2026-12-31 again in 20.10192.1 and 20.12914.0, not from a network capture. What the running app contacted comes from its own network records and from the Windows connection table. With a personal account, the window runs the live website, which can be newer than the copy we read: [details](results/2026-12-31-desktop.md#the-installed-files-are-only-half-of-the-app).

</details>

## Revert

1. Remove the variables from the `env` object in `settings.json`.
2. Delete the user environment variables:

```powershell
foreach ($name in 'DISABLE_TELEMETRY', 'DISABLE_ERROR_REPORTING', 'CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY', 'CLAUDE_CODE_USE_POWERSHELL_TOOL') {
  [Environment]::SetEnvironmentVariable($name, $null, 'User')
}
```

3. If you used the [optional hosts block](#optional-block-the-hosts), delete its lines from the hosts file.
4. If you added the [firewall rule](#what-gets-around-a-hosts-block), run `Remove-NetFirewallRule -DisplayName 'Block Sift (Claude)'` in PowerShell as administrator.

> [!IMPORTANT]
> Remove the variables instead of setting them to `0` or `false`: that does **not** turn telemetry back on. Details are in [step 1](#1-claude-code-settings-all-platforms), under "How each variable reads its value".

## Contributing results

Results from macOS, Linux and newer Claude Code versions are welcome. Open an issue with:
- your operating system and `claude --version`;
- the output of `node verify/analyze.mjs <labels> --list`, which masks account and server IDs, but not the names of synced skills and npm packages.

For Claude Desktop, the output of `node verify/desktop.mjs contacts` and `node verify/desktop.mjs code` helps, too.

For ChatGPT, Codex and Cursor, name the version and what you ran.

If you can show that a statement in [EVIDENCE.md](EVIDENCE.md) is wrong, please open an issue, with the check that shows it.

Never attach the raw files from `verify/logs` or a recording made by the app.

## Related work

- [B1anYu/claude-telemetry-audit](https://github.com/B1anYu/claude-telemetry-audit): an in-depth analysis of Claude Desktop and CLI telemetry (in Chinese), including the desktop policy keys.
- [wtfwhs/tengu-decoded](https://github.com/wtfwhs/tengu-decoded): Claude Code internals (feature flags and telemetry), with an opt-out matrix derived from the code.
- [Pyroxin/opinionated-claude-skills](https://github.com/Pyroxin/opinionated-claude-skills): includes `extras/harden-claude-config.sh`, a settings hardening script built on documented switches.
- [DavidBellamy/claude-sift-beacon-evidence](https://github.com/DavidBellamy/claude-sift-beacon-evidence): a captured Sift report from Claude Desktop with a chat title.
- [osauer/claude-sift-consent-evidence](https://github.com/osauer/claude-sift-consent-evidence): Sift, consent and advertising in the site's code, with captured reports from macOS.
- [Symbolic Software: Umber Finch](https://symbolic.software/blog/2026-12-29-umber-finch/): an analysis of the ended fraud-prevention test in Claude Desktop.
- [LiteLoaderCC/claude-risk-control-report](https://github.com/LiteLoaderCC/claude-risk-control-report): Umber Finch, Glistening Summit and Sift in detail.
- [LayoutXML/Umber-Finch-check](https://github.com/LayoutXML/Umber-Finch-check): a read-only script that looks for traces of these three on your computer.
- [1395800/claude-client-forensics-v2](https://codeberg.org/1395800/claude-client-forensics-v2): a broad analysis of the apps on macOS, Linux and Windows. It pointed us to several items on this page, but some of its claims are larger than what we found ([details](results/2027-01-01-windows.md#claims-that-turned-out-smaller)).
- [1395800/openai-client-forensics-v2](https://codeberg.org/1395800/openai-client-forensics-v2): the same author on ChatGPT and Codex. What we could check of it is on [a page of its own](CHATGPT.md#claims-compared).
- [br0kencipher/claude-mojito-windows](https://github.com/br0kencipher/claude-mojito-windows): the measurement of typing delays in Claude Desktop.
- [dawsbot/fingerless-claude](https://github.com/dawsbot/fingerless-claude): a local filter that opens the HTTPS traffic to claude.ai and stops device checks and Sift. On Windows, it works for a separate Firefox profile only. We did not test it.
- [Motzumoto/claude-guard](https://github.com/Motzumoto/claude-guard): blocks Sift in the hosts file and checks the block every day, with full system rights. We did not test it.

Since Claude Code 2.1.347 ships without an extractable JavaScript bundle ([details](#methodology)), earlier public analyses and tools built around `cli.js` are outdated for current builds.

What this repository adds:
- before/after measurements of current Claude Code on Windows, at the network level;
- a check that does not depend on the proxy;
- a list of what Claude Desktop sends, with what stops each item and what does not;
- a test of the ways around a hosts block, with a second lock against them;
- the scripts to repeat all of this, and [a register](EVIDENCE.md) of what is proven and what is not.

## References

- Claude Code: [Data usage](https://code.claude.com/docs/en/data-usage)
- Claude Code: [Environment variables](https://code.claude.com/docs/en/env-vars), including [features that need feature-flag fetching](https://code.claude.com/docs/en/env-vars#features-that-need-feature-flag-fetching)
- Claude Code: [Settings reference](https://code.claude.com/docs/en/settings-reference)
- Claude Code: [Settings](https://code.claude.com/docs/en/settings)
- Claude Code: [Remote Control](https://code.claude.com/docs/en/remote-control)
- Claude Desktop: [Network access requirements](https://code.claude.com/docs/en/desktop#network-access-requirements)
- Claude Desktop: [Telemetry and egress](https://claude.com/docs/third-party/claude-desktop/telemetry), [Firewall](https://claude.com/docs/third-party/claude-desktop/firewall) and [Changelog](https://claude.com/docs/third-party/claude-desktop/changelog) (third-party deployments)
- Privacy Center: [Model improvement settings](https://privacy.claude.com/en/articles/12109829-what-are-the-model-improvement-privacy-settings)
- Privacy Center: [Cookies that Anthropic uses](https://privacy.claude.com/en/articles/10023541-what-cookies-does-anthropic-use)
- Help Center: [Removing a fraud prevention test from Claude](https://support.claude.com/en/articles/19289096)
- Help Center: [Chat titles and location data erroneously shared with our fraud prevention provider](https://support.claude.com/en/articles/19350237-chat-titles-and-location-data-erroneously-shared-with-our-fraud-prevention-provider)
- Trust Center: [Subprocessors](https://trust.anthropic.com/subprocessors)

## License

[MIT](LICENSE). "Claude" and "Claude Code" are trademarks of Anthropic, PBC. They are used here only to describe the software that was tested.

*Independent community research.*
