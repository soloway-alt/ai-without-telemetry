# Evidence

The important statements of the [Claude guide](CLAUDE-GUIDE.md) and of the pages on [ChatGPT and Codex](CHATGPT.md) and [Cursor](CURSOR.md), each with its proof and a way to check it yourself. What we could not prove is at the end.

Everything was tested on one Windows 11 computer with a personal claude.ai account, from 2026-12-15 to 2027-01-01. The [results pages](CLAUDE-GUIDE.md#results) have the numbers, the commands and the versions. The raw logs are not published, because they contain account IDs.

[Claude Code](#claude-code) · [The apps](#the-apps) · [ChatGPT and Codex](#chatgpt-and-codex) · [Cursor](#cursor) · [Removed checks](#removed-checks) · [Confirmed by others](#confirmed-by-others) · [Not proven](#not-proven)

## How strong each mark is

| Mark | It rests on | It cannot show |
|---|---|---|
| *live run* | requests that a proxy has read, next to control runs that do show telemetry | how other versions and systems behave |
| *observed* | what the installed app, the browser or Windows recorded, such as connections and log entries | the content of encrypted requests |
| *docs* | a page by the company that makes the program | that the program does what the page says |
| *code* | the program's own files | that this code runs for you: flags on the company's side can decide that |

## Claude Code

| Statement | Proof | Check it yourself |
|---|---|---|
| With default settings, one short prompt sends 159–199 analytics events to Anthropic and 32–63 log events to Datadog. | *live run:* 7 runs with 4 versions ([December 15](results/2026-12-15-windows.md#telemetry-per-run), [December 31](results/2026-12-31-windows.md#telemetry-per-run)) | [Network-level check](CLAUDE-GUIDE.md#network-level-check), run `default` |
| With the safe configuration, it sends none of them. | *live run:* 20 of 20 runs, with the settings applied in three different ways | [Network-level check](CLAUDE-GUIDE.md#network-level-check), run `safe` |
| `DISABLE_TELEMETRY=1` alone is enough. | *live run:* 3 of 3 runs | [the commands](results/2026-12-31-windows.md#how-each-run-was-made), run `telemetry-only` |
| `DISABLE_TELEMETRY=0` still turns telemetry off, and `DO_NOT_TRACK=0` leaves it on. | *docs; live run:* one run each ([December 16](results/2026-12-16-windows.md#telemetry-and-verdict-per-run)) | [the commands](results/2026-12-16-windows.md#how-each-run-was-made), runs `dt-zero` and `dnt-zero` |
| Nothing goes around the proxy. | *live run:* in each 75-second run, we read the Windows connection table about 320 times | [Network-level check](CLAUDE-GUIDE.md#network-level-check), option `--watch` |
| Without the proxy, only the default settings lead to a connection to Datadog. | *live run:* one run each ([December 15](results/2026-12-15-windows.md#connections-seen-by-windows---watch)) | [Proxy-independent check](CLAUDE-GUIDE.md#proxy-independent-check-windows) |
| The switches reach a session opened from Claude Desktop's Code tab. | *observed:* they were set in the environment of such a session | in such a session, ask Claude to run `Get-ChildItem Env:DISABLE_*` |
| With default settings, Claude Code asked GitHub about the repository in the current folder when it used a shell command. With `DISABLE_TELEMETRY=1`, it did not. | *live run:* 2 of 2 and 0 of 4 runs with a shell command ([January 1](results/2027-01-01-windows.md#requests-per-run)) | [the commands](results/2027-01-01-windows.md#how-each-run-was-made), runs `default-auto` and `safe-auto`, in a folder with a GitHub repository |
| While a session is connected to Remote Control, Anthropic stores its transcript. | *docs* | Anthropic's [page on Remote Control](https://code.claude.com/docs/en/remote-control#connection-and-security) |
| Your prompts still go to the model, with IDs of your account, device and session. | prompts: *live run*; IDs: *code* | `node verify/analyze.mjs safe --list` after the run `safe` |

## The apps

| Statement | Proof | Check it yourself |
|---|---|---|
| `s-cdn.anthropic.com` is a server of Sift. | *observed:* its DNS alias, its certificate, and a script identical to the one on Sift's own address ([details](results/2026-12-31-windows.md#sift)) | `nslookup -type=CNAME s-cdn.anthropic.com 1.1.1.1` |
| No other Anthropic name in the app leads to a collector. | *observed:* the aliases of all 74 names in the app's code ([details](results/2026-12-31-desktop.md#where-anthropics-own-addresses-lead)) | the same command with another name |
| Refusing Analytics and Marketing does not stop Sift. | *observed* in Chrome: with both refused, the start page sent a report with 78 fields ([details](results/2026-12-31-windows.md#sift)) | open claude.ai with the browser's developer tools, and filter the Network tab for `s-cdn` |
| Chat, project and artifact titles went to Sift, from June 2024 to December 2026 on the web and in Claude Desktop. | *docs* | Anthropic's [notice](https://support.claude.com/en/articles/19350237-chat-titles-and-location-data-erroneously-shared-with-our-fraud-prevention-provider) |
| Claude Desktop contacts Sift, too. | *observed:* Sift answered within a minute of the app's start | [Check the apps](CLAUDE-GUIDE.md#check-the-apps), command `contacts` |
| A hosts block stops Sift in the app. | *observed:* no new answer after the restart, while `claude.ai` answered ([details](results/2026-12-31-desktop.md#which-collectors-the-app-contacted)) | [Check the apps](CLAUDE-GUIDE.md#check-the-apps), command `contacts` |
| Encrypted DNS in the browser does not get around the hosts block. | *observed* in a test browser, with automatic and with forced encrypted DNS ([details](results/2026-12-31-desktop.md#ways-around-the-hosts-block)) | turn on secure DNS in your browser, and open `https://s-cdn.anthropic.com/robots.txt` |
| An open connection, a proxy on the same computer and a known address do get around it. A firewall rule for the address stops all three. | *observed* in a test browser, without and with the rule ([details](results/2026-12-31-desktop.md#ways-around-the-hosts-block)) | [What gets around a hosts block](CLAUDE-GUIDE.md#what-gets-around-a-hosts-block): the `curl` command there, before and after you set the rule |
| Sift's script tries one address, once per page view, and no other when that fails. | *observed* in a test browser, on an empty page without a network ([details](results/2026-12-31-desktop.md#ways-around-the-hosts-block)) | on claude.ai, without the hosts block: in the browser's developer tools, block the image request to `s-cdn` ("Block request URL"), reload, and look for another request to Sift |
| With the firewall rule set, Claude Desktop did not try to reach Sift's address. | *observed* for 41 minutes, in Windows' list of stopped connections ([details](results/2026-12-31-desktop.md#ways-around-the-hosts-block)) | with the rule set, in PowerShell as administrator: `netsh wfp show netevents file=$env:TEMP\sift.xml remoteaddr=34.54.194.141`, then look for `c.l.a.u.d.e` in the file, which writes names with dots between the letters |
| Refusing Analytics stops the apps' analytics, page measurements and Mojito. Refusing Analytics or Marketing stops advertising events. | *code* ([details](results/2026-12-31-desktop.md#what-the-apps-code-sends)) | [Check the apps](CLAUDE-GUIDE.md#check-the-apps): compare two recordings, with and without your refusal |
| As long as you have not chosen, the country decides on the website whether both count as allowed. | *code* ([details](results/2026-12-31-desktop.md#what-the-apps-code-sends)) | look at Settings → Privacy → "Your privacy choices" |
| While you are signed in, Claude in Chrome keeps a connection to Anthropic open. We found no switch for it. | *code;* an open connection of Chrome to that server for more than two hours: *observed* ([details](results/2027-01-01-windows.md#what-the-second-pass-found)) | compare the address of `bridge.claudeusercontent.com` with the connections of `chrome.exe` in the Windows Resource Monitor. `api.anthropic.com` can have the same address. |
| "Allow Claude access to this computer" and its counterpart in the extension count as a yes until you answer. | *code* ([details](results/2027-01-01-windows.md#what-the-second-pass-found)) | look at both switches: [In the apps](CLAUDE-GUIDE.md#3-in-the-apps) |
| The app looks for your projects and can read the appearance settings of other editors. We found no switch for either. | *code;* that the flag for the editors was on: *observed* in the app's stored flags ([details](results/2027-01-01-windows.md#what-the-app-reads)) | no simple check: the flags are in a packed file of the app |
| Crash reports, with memory dumps, have no off switch for personal accounts. | *docs, code;* that they were on: *observed* in the app's log | Anthropic's [telemetry page](https://claude.com/docs/third-party/claude-desktop/telemetry) describes the switch for third-party mode only |
| Blocking Sentry does not stop the app's crash reports. | *docs:* since version 18.19841.0 | Anthropic's [firewall page](https://claude.com/docs/third-party/claude-desktop/firewall) |

## ChatGPT and Codex

| Statement | Proof | Check it yourself |
|---|---|---|
| With `[analytics] enabled = false`, Codex no longer contacts `ab.chatgpt.com`. | *live run* with two versions ([table](CHATGPT.md#which-servers-codex-contacts)) | [`verify/codex.mjs`](CHATGPT.md#check-it-yourself) |
| With the same line, the app stops sending its logs and crash reports. | *observed* over about 7 hours ([table](CHATGPT.md#what-the-app-contacts)) | no simple check |
| The traces of the app need a line of their own. | *code:* the function that sends them asks only for `otel.trace_exporter` | no simple check: the function is in a packed file of the app |
| Codex accepts that line, and refuses to start with a wrong word in it. | *observed* with 0.169.0 | `codex features list` |
| The ChatGPT extension for editors does not read the editor's telemetry setting. | *code:* none of the four names for it is in the extension, while the address for error reports is | search `extension.js` of the extension for `isTelemetryEnabled` and `ingest.us.sentry.io` |

## Cursor

| Statement | Proof | Check it yourself |
|---|---|---|
| Cursor has no switch for usage analytics. | *code:* `analyticsEnabled(){return!0}`, which means "always yes" | [four searches in Cursor's code](CURSOR.md#check-it-yourself) |
| The setting for crash reports does not stop Cursor's error reports. | *code:* only the older privacy mode and a number from the server decide about them | no simple check |
| Cursor contacts `metrics.cursor.sh`. | *observed* in Cursor's own network record | [four searches in Cursor's code](CURSOR.md#check-it-yourself), second line of the output: the address is there |
| With Privacy Mode on, the report about a commit contains its message. | *code:* the report adds the message, the branch and the name of the repository whenever metadata is allowed, and only the older "Privacy Mode (Legacy)" forbids that | search the same file for `reportCommitAiAnalytics({commitHash` |
| Cursor opens with both addresses blocked. | *observed* with a separate copy, not signed in | [the block](README.md#optional-block-the-addresses) |

## Removed checks

| Statement | Proof | Check it yourself |
|---|---|---|
| Umber Finch and Glistening Summit are not in the files of Claude Desktop 20.10192.1 and 20.12914.0. | *code:* no match for either name, or for the server flag and the address of Umber Finch. The native files contain none of 7 names from its device survey, while a control name was found ([details](results/2026-12-31-desktop.md#what-the-installed-files-contain)). | [Check the apps](CLAUDE-GUIDE.md#check-the-apps), command `code` |
| Umber Finch ran from December 15 to 27, 2026 on fewer than 10% of personal accounts. | *docs* | Anthropic's [article](https://support.claude.com/en/articles/19289096) |
| On the test computer, Glistening Summit started at least once, and there is no sign of Umber Finch. | *observed* in the app's storage and logs ([details](results/2026-12-31-desktop.md#umber-finch-and-glistening-summit)) | on your computer: [LayoutXML/Umber-Finch-check](https://github.com/LayoutXML/Umber-Finch-check) |

## Confirmed by others

Other researchers came to the same results, on other systems and with other methods. We read their reports, but did not repeat their checks.

| Statement | Who | How |
|---|---|---|
| Claude Desktop sends reports to Sift. | [LiteLoaderCC](https://github.com/LiteLoaderCC/claude-risk-control-report) | captured the script and two reports in 20.10192.1 on macOS |
| Sift runs without asking for your choice. Datadog, Segment and advertising do ask. | [osauer](https://github.com/osauer/claude-sift-consent-evidence) | read the website's code of December 30 and 31, as Claude Desktop on macOS had stored it |
| `s-cdn.anthropic.com` is the only Anthropic name that leads to a collector. | [osauer](https://github.com/osauer/claude-sift-consent-evidence) | looked up all the names in the same code |
| As long as you have not chosen, the country decides on the website. | [osauer](https://github.com/osauer/claude-sift-consent-evidence) | the same code |
| Crash reports go to `claude.ai`, whatever you chose. | [osauer](https://github.com/osauer/claude-sift-consent-evidence) | read the app's code |
| Umber Finch is gone since 20.3155.2, and Glistening Summit is gone from 20.10192.1. | [LiteLoaderCC](https://github.com/LiteLoaderCC/claude-risk-control-report) | searched Anthropic's installers for macOS and Windows |
| Mojito measures the timing of typing, not the text. | [br0kencipher](https://github.com/br0kencipher/claude-mojito-windows) | changed the typed characters in 400 comparisons on Windows: the result stayed the same |

## Not proven

- **That refusing Analytics and Marketing really stops each report.** The code says so. Nobody we know of has compared the traffic with and without the refusal.
- **What Claude Desktop on Windows sends to Sift.** We saw that Sift answered, not what it received. Anthropic has since said that it received titles, among other data.
- **That Anthropic's fix for the titles works.** We did not capture a report after its notice.
- **What Anthropic's servers pass on to Sift.** No check on your own computer can show it, and no block on it can stop it.
- **That Umber Finch never ran on the test computer.** Finding no trace is not a proof.
- **Whether Glistening Summit sent a report,** and whether the live website still contains it.
- **That the hosts block has no side effects.** We did not test signing in, payments or account checks with it.
- **That the block holds with a VPN for the whole computer.** We did not test one.
- **Whether the settings of other editors leave the computer.** The app hands them to the claude.ai page. What the page does with them, we did not see.
- **That `disableRemoteControl` ends the storing of transcripts.** Claude Code then refuses to start Remote Control, but we did not look at the traffic.
- **When Claude Code uses the four addresses** [that another analysis names](CLAUDE-GUIDE.md#what-disable_telemetry-does-not-cover), and whether `DISABLE_TELEMETRY` stops one of them.
- **How the live website behaves tomorrow.** Its code can change without an update of the app.
- **That Tab suggestions in Cursor work with `api3.cursor.sh` blocked.** The code says so, Cursor's documentation says the opposite, and we did not test it with an account.
- **What the encrypted reports of ChatGPT and Cursor contain.** We read the code, not the traffic.
- **Other systems and programs:** macOS, Linux, the mobile apps, and interactive sessions of Claude Code.

Can you prove or disprove one of these? [Contributions](CLAUDE-GUIDE.md#contributing-results) are welcome.
