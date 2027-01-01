# ChatGPT and Codex on Windows

What the ChatGPT desktop app and Codex CLI report about you, and how to turn it off with documented settings. Checked on 2027-01-01 on one computer with Windows 11. The app from the Microsoft Store contains Codex as its engine, and both read the same `config.toml`.

**In short.**
- **A few lines in one file stop the usage reports.** With `[analytics] enabled = false`, Codex no longer contacted `ab.chatgpt.com` *(live run)*, and the app stopped sending its logs and crash reports *(observed)*. The traces of the app have a switch of their own *(code)*.
- **Remote control was on,** and the app connected to it at every start *(observed)*. A phone that is paired this way works with your projects, files and sign-ins *(docs)*. One line in a policy file forbids it.
- **Codex contacts GitHub before you sign in,** to fetch its list of plugins *(live run)*. Only turning plugins off stops that.
- **Your prompts still go to OpenAI.** No setting here changes that.

Marks: *live run* = Codex asked for the server in our test; *observed* = seen in the installed app, its logs or Windows; *docs* = OpenAI's documentation; *code* = read in the program or its published source, not seen happening.

## What to turn off

### 1. Usage reports

Add this to `%USERPROFILE%\.codex\config.toml`. If a section already exists, change the line in it: the file must not contain the same section twice.

```toml
[analytics]
enabled = false

[feedback]
enabled = false

[otel]
trace_exporter = "none"
metrics_exporter = "none"
```

Then restart ChatGPT and Codex.

- **`[analytics]`** stops usage data and the built-in metrics, and **`[feedback]`** the uploads of `/feedback` ([docs](https://learn.chatgpt.com/docs/config-file/config-advanced#metrics)).
- **`trace_exporter`** stops traces, records of how long parts of the app take. The app's window sends them to `chatgpt.com`, also with analytics off, unless this line is there *(code)*. A flag on OpenAI's side decides how many. We did not see whether it was on for our account.
- **`metrics_exporter`** follows `[analytics]` by itself ([docs](https://learn.chatgpt.com/docs/config-file/config-reference)). The line only makes sure.

To check the file, run `codex features list`. With a mistake in it, such as a wrong word instead of `"none"`, Codex names the line or the setting and does not start.

### 2. Remote control

Skip this if you use ChatGPT on this computer from your phone or from another computer.

> [!WARNING]
> Finish remote work first. Afterwards, your other devices cannot reach ChatGPT on this computer.

In PowerShell:

```powershell
$file = "$env:ProgramData\OpenAI\Codex\requirements.toml"
if (Test-Path $file) { "The file exists. Add this line at its top: allow_remote_control = false" }
else { New-Item -ItemType File -Force $file -Value "allow_remote_control = false`n" }
```

Then restart ChatGPT. Until the restart, an open connection stays. This is a documented policy file for the whole computer, and the line does not touch SSH connections ([docs](https://learn.chatgpt.com/docs/enterprise/managed-configuration#disable-device-remote-control)).

To check it, run `codex app-server --print-startup-config`. The output contains `"allowRemoteControl":false`.

Signing out also turns remote control off, but the paired devices stay on the list *(docs)*. Remove them in Settings → Connections.

### 3. The extension for Cursor and VS Code

The ChatGPT extension (version 26.51218.102019) has error reports of its own, to `o33249.ingest.us.sentry.io`. It starts them without asking, and does not read the editor's telemetry setting *(code)*. We found no switch. A block of this address stops them: [Block the addresses](README.md#optional-block-the-addresses).

### 4. In your account

Model training is a setting of your account, and nothing above changes it. Look for "Improve the model for everyone" in ChatGPT's settings.

### Undo

Remove the lines from `config.toml`, delete `requirements.toml` (or only the line, if the file was there before), and restart ChatGPT. If you blocked the address, [undo that](README.md#undo), too.

## What we saw

### Which servers Codex contacts

Each run had an empty home folder, no account and a stand-in for the model on the same computer. A local proxy noted each server and refused the connection. So this shows who is asked, not what would be sent.

| Setting | Codex CLI 0.169.0 | Engine of the app, 0.180.0-alpha.5.1 |
|---|---|---|
| default | `github.com`, `api.github.com`, `chatgpt.com`, `ab.chatgpt.com` | the same |
| `analytics.enabled=false` | the same without `ab.chatgpt.com` | the same without `ab.chatgpt.com` |
| also `features.plugins=false` | none | none |

- **The requests to GitHub** come from `git ls-remote https://github.com/openai/plugins.git`. If that fails, Codex tries `api.github.com` and then `chatgpt.com` *(code)*.
- **`features.plugins=false` turns plugins off.** We do not recommend it only to avoid these requests.
- **Each model request** carries an ID of the installation, IDs of the session and its parts, and whether analytics is on *(live run)*.

### What the app contacts

We compared the last answer from each server, before and after analytics was turned off, over about 7 hours *(observed)*.

| Server | Purpose | After the switch |
|---|---|---|
| `chat.openai.com` | the app's logs | no more answers |
| `o33249.ingest.us.sentry.io` | crash reports | no more answers |
| `ab.chatgpt.com` | feature switches | **still answers** |
| `chatgpt.com`, `ws.chatgpt.com` | your chats | still answer |
| `persistent.oaistatic.com` | parts of the page | still answers |

In a recording of one minute, the app also made 14 requests to Google and contacted Cast devices in the local network.

### What the analytics setting also covers

All of this is *code*.
- **The serial number of the computer.** A server flag can make the app report it once. That needs analytics to be allowed. On our computer, the app had not done it.
- **Accepted lines.** Codex can report how many lines you accepted, with a hash of the repository's address. The field for fingerprints of the lines is always empty in the published source.

## What stays

| What | Why |
|---|---|
| Your prompts, and the files Codex reads for you | The model needs them. |
| `ab.chatgpt.com` in the app | The app asks it for feature switches, also with analytics off. |
| Requests to GitHub | They stop only without plugins. |
| The search for data of other agents | The app looks for Claude Code, Claude Cowork and Cursor by itself, and keeps a list of what it found on your disk *(observed)*. It imports only what you choose *(docs)*. We found no switch for the search, and we do not know whether the list leaves the computer. |
| `CodexSandboxService` | A Windows service with system rights. It belongs to the sandbox that limits commands. Stopping it would weaken that protection. |
| 66 open ports in Windows Firewall | The app's package allows them in all networks. All 22 open Codex ports on our computer accepted connections only from the computer itself *(observed)*. |

## Claims compared

[1395800/openai-client-forensics-v2](https://codeberg.org/1395800/openai-client-forensics-v2) (version 2.0.0) makes 20 claims about OpenAI's apps. It led us to several items above. These are the ones we could check on Windows.

| Claim | What we found |
|---|---|
| A hidden recorder captures the keyboard 20 times a second | Computer History is a macOS feature *(docs)*. The code starts it only on macOS. |
| An updater runs a script from the internet every hour | It is in the code: every 60 minutes, without a separate check of the signature. It belongs to a background service that did not exist on our computer, where Codex came from npm. |
| Codex contacts servers before you sign in | True *(live run)*. One setting stops the analytics part. |
| Codex reads the password file `.netrc` before you sign in | Codex starts Git, and Git looks there for a password for the server it contacts. We did not trace the file access. |
| Codex lets a server score your actions | The code is there, but `codex features list` shows it as unfinished and off. |
| It imports data of Claude and Cursor | It looks for it by itself, and imports only what you choose. |
| The app may control other windows and record the screen without the yellow frame | The package asks Windows for these rights *(observed)*. They serve computer use and Skydive, which see the screen while you use them *(docs)*. |
| 66 ports are open to public networks | The firewall rules exist, but nothing listened to the network on our computer. |

## Not checked

- macOS, Linux, the phone apps, the Chrome extension and the claims about cryptography.
- What remote control sends.
- Whether the app really sends traces for a personal account.
- Whether the policy file ends an open connection without a restart.
- Other versions, and work accounts, where an organization sets the rules.

## Check it yourself

[`verify/codex.mjs`](verify/codex.mjs) repeats the first table. It needs Node.js, sends nothing to the internet, and does not touch your settings. In Git Bash, with Codex installed through npm:

```bash
CODEX="$(npm root -g)/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe"
node verify/codex.mjs --bin "$CODEX"
node verify/codex.mjs --bin "$CODEX" analytics.enabled=false
```

The second run must not list `ab.chatgpt.com`. `INCONCLUSIVE` means that Codex stopped early, and the run proves nothing.
