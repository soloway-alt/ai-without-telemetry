# AI without telemetry

Claude, ChatGPT with Codex, and Cursor report on how you use them. This repository shows how to turn that off on your computer, how to check it, and what cannot be turned off.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/one-prompt-dark.svg">
  <img src="images/one-prompt-light.svg" width="100%" alt="One short prompt to Claude Code. With default settings we captured 231 telemetry events: 194 usage analytics events to Anthropic and 37 log events to Datadog. With the safe configuration, none. Claude answered in both runs.">
</picture>

*One short prompt to Claude Code, before and after. How we measured it: [Claude guide](CLAUDE-GUIDE.md#results).*

| You want to | Go to |
|---|---|
| let your AI do the work | [Let your AI do it](#let-your-ai-do-it) |
| do it yourself | [Do it yourself](#do-it-yourself) |
| know everything about one program | [Claude](CLAUDE-GUIDE.md) · [ChatGPT and Codex](CHATGPT.md) · [Cursor](CURSOR.md) |
| see the evidence | [Evidence](EVIDENCE.md) |

Last checked on 2027-01-01 on one computer with Windows 11, with Claude Desktop 20.10192.1, Claude Code 2.1.358, ChatGPT 26.1218.14179.0 and Cursor 3.37.9. We did not test macOS and Linux.

> [!NOTE]
> Independent community research. Not affiliated with, endorsed by or sponsored by Anthropic, OpenAI or Cursor.

## What can be turned off

| Program | A setting stops | Only a block stops | Nothing stops |
|---|---|---|---|
| **Claude Code** | usage analytics, logs to Datadog, feature flags *(live run)* | – | your prompts |
| **Claude Desktop, claude.ai** | usage analytics, page measurements, advertising events *(code)* | Sift, a company for fraud checks *(observed)* | crash reports, update and feature checks |
| **ChatGPT app, Codex** | usage reports *(live run)*, the app's logs and crash reports *(observed)*, traces *(code)* | error reports of the extension for editors *(code)* | feature switches in the app, and the list of plugins from GitHub |
| **Cursor** | training with your code *(code)*, and the editor's crash reporter *(observed)* | error reports, numbers about crashes and use *(code)* | usage analytics and reports about your commits *(code)* |

Why not everything? It depends on where a report goes:

```mermaid
flowchart LR
    accTitle: Why some reports can be stopped and others cannot
    accDescr: If a report goes to an address of its own, a block stops it. If it goes to the same address as your chats, only a switch in the program can stop it. Without a switch, it stays.

    R["A program<br>sends a report"] --> A{"To which<br>address?"}
    A -->|"one of its own"| B["A block<br>stops it"]
    A -->|"the same as<br>your chats"| S{"Is there<br>a switch?"}
    S -->|"yes"| Y["The switch<br>stops it"]
    S -->|"no"| N["It stays"]

    classDef q fill:#57606a,stroke:#57606a,color:#ffffff
    classDef ok fill:#007a63,stroke:#007a63,color:#ffffff
    classDef no fill:#b8480f,stroke:#b8480f,color:#ffffff
    class R,A,S q
    class B,Y ok
    class N no
```

Your prompts, and the files the AI reads for you, always go to the company that runs the model. Nothing here changes that.

*The marks say how we know it. Live run: seen in captured traffic. Observed: seen in the running program, its records or Windows. Code: read in the program, not seen happening. More: [Evidence](EVIDENCE.md#how-strong-each-mark-is).*

## Let your AI do it

[**AI-INSTRUCTIONS.md**](AI-INSTRUCTIONS.md) tells an AI what to change, where, in which order, what to leave alone, and how to check and undo it.

1. **Use an AI that can work on your computer,** such as Claude Code, Codex or the agent in Cursor. An ordinary chat can only guide you through the steps.
2. **[Download the file](https://raw.githubusercontent.com/soloway-alt/ai-without-telemetry/main/AI-INSTRUCTIONS.md)** (right-click, then "Save link as") and read it. You are about to give an AI instructions from a stranger.
3. **Give the file to your AI,** together with this message:

   ```text
   Please follow the attached AI-INSTRUCTIONS.md on this computer.
   First show me what you found and what you want to change, and wait for my answer.
   At the end, tell me what is off, what is not, and what I still have to do myself.
   ```

4. **Do the rest yourself.** The AI gives you a short list: restart the programs, and change a few switches in your accounts.

The AI asks before it changes anything. It makes a backup first. For the block, Windows asks you for administrator rights.

## Do it yourself

Take the steps for the programs you use. Add the lines to what is already in a file, and keep the rest.

### Claude

1. Open `%USERPROFILE%\.claude\settings.json` and add this. On macOS and Linux, the file is `~/.claude/settings.json`.

   ```json
   {
     "env": {
       "DISABLE_TELEMETRY": "1",
       "DISABLE_ERROR_REPORTING": "1",
       "CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY": "1"
     }
   }
   ```

2. On Windows, there is [one more line, and one more step](CLAUDE-GUIDE.md#2-windows-set-the-same-variables-for-your-user) for Claude Desktop.
3. In Claude: Settings → Privacy → "Your privacy choices". Turn off Analytics and Marketing, in every account.

Everything else, with the price of it: [Claude guide](CLAUDE-GUIDE.md).

### ChatGPT and Codex

1. Open `%USERPROFILE%\.codex\config.toml` and add this. No section may be in the file twice.

   ```toml
   [analytics]
   enabled = false

   [feedback]
   enabled = false

   [otel]
   trace_exporter = "none"
   metrics_exporter = "none"
   ```

2. In ChatGPT's settings, turn off "Improve the model for everyone".

Remote control, and what stays: [ChatGPT and Codex](CHATGPT.md).

### Cursor

1. Press `Ctrl+Shift+J`, open General, and set Privacy Mode to "Privacy Mode". If it says "Privacy Mode (Legacy)", leave it: it is stricter.
2. Press `Ctrl+Shift+P`, choose "Preferences: Open User Settings (JSON)", and add this line:

   ```json
   "crashReporting.enabled": "off"
   ```

3. Block two addresses, see below. Without that, Cursor's error reports go on.

What stays: [Cursor](CURSOR.md).

### Optional: block the addresses

This stops what no setting stops. It writes names into the hosts file of Windows, which then lead nowhere.

> [!CAUTION]
> The block affects every program on the computer. Anthropic does not document it, and names Sift's address `s-cdn.anthropic.com` among those that a firewall should allow. We did not test signing in, payments and account checks with it. Cursor's documentation says that Tab suggestions need `api3.cursor.sh`: if they disappear, delete that line and run the script again.

Delete the lines of programs you do not use. Then run this in PowerShell as administrator:

```powershell
$names = @(
  # Claude
  's-cdn.anthropic.com'                # Sift, fraud checks
  'browser-intake-us5-datadoghq.com'   # Datadog
  'o1158394.ingest.us.sentry.io'       # error reports of the Chrome extension
  'a.claude.ai'                        # advertising events
  'a.claude.com'
  'a.anthropic.com'
  'a-api.anthropic.com'                # Segment, website analytics
  'a-cdn.anthropic.com'
  # ChatGPT and Codex, also as an extension in an editor
  'o33249.ingest.us.sentry.io'         # error reports
  # Cursor
  'metrics.cursor.sh'                  # error reports
  'api3.cursor.sh'                     # numbers about crashes and use
)
$hosts = "$env:SystemRoot\System32\drivers\etc\hosts"
$enc = [Text.Encoding]::GetEncoding(28591)   # keeps every byte of the other lines
if (-not (Test-Path "$hosts.bak-ai")) { Copy-Item $hosts "$hosts.bak-ai" }
$text = $enc.GetString([IO.File]::ReadAllBytes($hosts))
$text = [regex]::Replace($text, '(?ms)^# ai-without-telemetry: start.*?^# ai-without-telemetry: end\r?\n?', '')
if ($names) {
  if ($text -and -not $text.EndsWith("`n")) { $text += "`r`n" }
  $lines = @('# ai-without-telemetry: start') + ($names | ForEach-Object { "0.0.0.0 $_"; ":: $_" }) + '# ai-without-telemetry: end'
  $text += ($lines -join "`r`n") + "`r`n"
}
[IO.File]::WriteAllBytes($hosts, $enc.GetBytes($text))
ipconfig /flushdns
```

You can run it again at any time: it replaces its own lines and leaves all others alone. A program can get around such a block. We saw no sign that Claude does, and there is [a second lock](CLAUDE-GUIDE.md#what-gets-around-a-hosts-block) against it.

### Restart and check

Quit Claude and ChatGPT with the icon next to the clock, close Cursor and your browser, and start them again. Then run this in PowerShell:

```powershell
foreach ($name in 's-cdn.anthropic.com', 'o33249.ingest.us.sentry.io', 'metrics.cursor.sh', 'claude.ai', 'chatgpt.com', 'api2.cursor.sh') {
  $code = curl.exe -s -o NUL -m 10 -w '%{http_code}' "https://$name/"
  '{0}: {1}' -f $name, $(if ($code -eq '000') { 'no answer' } else { "answers ($code)" })
}
```

With the block, the first three show `no answer`. The last three must answer, because the programs need them. Any number counts, also 403.

Deeper checks: [Claude](CLAUDE-GUIDE.md#verify-it-yourself), [Codex](CHATGPT.md#check-it-yourself), [Cursor](CURSOR.md#check-it-yourself).

### Undo

- **Settings:** delete the lines you added. For Claude, do not write `0` or `false` instead: [that does not turn telemetry back on](CLAUDE-GUIDE.md#revert).
- **Block:** in the hosts file, delete everything from `# ai-without-telemetry: start` to `# ai-without-telemetry: end`.

Then restart the programs.

## What is in this repository

| File | Content |
|---|---|
| [AI-INSTRUCTIONS.md](AI-INSTRUCTIONS.md) | the steps for an AI, in one file |
| [CLAUDE-GUIDE.md](CLAUDE-GUIDE.md) | Claude Code, Claude Desktop, claude.ai and the Chrome extension in detail |
| [CHATGPT.md](CHATGPT.md) | the ChatGPT app and Codex |
| [CURSOR.md](CURSOR.md) | Cursor |
| [EVIDENCE.md](EVIDENCE.md) | each important statement about Claude, with its proof, and what is not proven |
| [results](results) | the measurements, by date |
| [verify](verify) | scripts to repeat them |
| [config](config) | ready-made settings for Claude Code |

This repository was called `claude-without-telemetry` until 2027-01-01. Old links still work.

Have you found a mistake, or can you test macOS, Linux or a newer version? [How to contribute](CLAUDE-GUIDE.md#contributing-results).

## License

[MIT](LICENSE). The names of the programs are trademarks of their owners. They are used here only to describe the software that was tested.
