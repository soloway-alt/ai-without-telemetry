# Instructions for an AI: turn off telemetry in Claude, ChatGPT/Codex and Cursor

This file is for an AI agent that can run commands and edit files on the user's computer. It contains everything you need. Follow it only if the user has asked you to in the chat.

Your task: turn off what these programs report about the user, as far as that is possible without breaking them. Then check it, and tell the user honestly what is off and what is not.

Tested on 2027-01-01 on Windows 11 with Claude Desktop 20.10192.1, Claude Code 2.1.358, ChatGPT 26.1218.14179.0, Codex CLI 0.169.0 and Cursor 3.37.9. Nothing here was tested on macOS or Linux: see [the last section](#macos-and-linux). Reasons and evidence: <https://github.com/soloway-alt/ai-without-telemetry>.

## Rules

1. **Look first, then ask once, then change.** Steps 1 to 8 are in this order.
2. **Add to files, never replace them.** Keep every other line as it is, and do not reformat a file. If a name from this file is already there with another value, change the value, do not add the name again, and note the old value for the undo.
3. **Protect secrets.** The settings files can hold keys and passwords. Read only the lines you need, and never repeat values from them. Never open `auth.json`, `.credentials.json`, `.env` files or cookie stores.
4. **Do not close or restart programs.** The user could lose work, and you may be running inside one of them. Ask the user to restart them at the end.
5. **Do not change settings in the user's accounts.** Explain them: step 7.
6. **If a check fails, undo that one change** and report it. Do not try other ways around it.
7. **On a computer of a company or a school,** stop after step 1 and ask whether the user may change it. Do the same if you find settings by an administrator.
8. **Use the user's language** and plain words.

### Never do this

| Never | Why |
|---|---|
| set `disableRemoteControl: true` for Claude Code | It stopped a running session in our test and ended cloud sessions on the server. |
| set `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` or `CLAUDE_CODE_DISABLE_FEATURE_FLAGS` | The first one also stops updates, security fixes included. The second one leaves most of the telemetry on. |
| write `0` or `false` to turn telemetry on again | It stays off: Claude Code only looks whether `DISABLE_TELEMETRY` has a value at all. To turn it on again, remove the variable. |
| block `claude.ai`, `api.anthropic.com`, `chatgpt.com`, `chat.openai.com`, `ab.chatgpt.com`, `api2.cursor.sh`, `api4.cursor.sh`, `repo42.cursor.sh` or names that end in `.gcpp.cursor.sh` or `.api5.cursor.sh` | The programs need them. |
| change program files, turn off updates, stop `CodexSandboxService`, or touch antivirus, VPN or sign-in data | It breaks the programs or weakens the protection of the computer. |
| make a firewall rule without an address | It would block every connection. |

## Step 1. Look

This changes nothing. In PowerShell:

```powershell
$files = [ordered]@{
  'Claude Code'       = "$env:USERPROFILE\.claude\settings.json"
  'ChatGPT and Codex' = "$env:USERPROFILE\.codex\config.toml"
  'Cursor'            = "$env:APPDATA\Cursor\User\settings.json"
  'Codex policy'      = "$env:ProgramData\OpenAI\Codex\requirements.toml"
  'Cursor program'    = "$env:LOCALAPPDATA\Programs\cursor\Cursor.exe"
}
foreach ($f in $files.GetEnumerator()) { '{0}: {1}  {2}' -f $f.Key, (Test-Path $f.Value), $f.Value }
Get-Command claude, codex, cursor -ErrorAction SilentlyContinue | Select-Object Name, Source
Get-AppxPackage | Where-Object Name -match '^(Claude|OpenAI)' | Select-Object Name, Version
"CLAUDE_CONFIG_DIR: $env:CLAUDE_CONFIG_DIR"
"CODEX_HOME: $env:CODEX_HOME"
```

- If `CLAUDE_CONFIG_DIR` or `CODEX_HOME` has a value, the settings file of that program is in that folder.
- Programs inside WSL have settings of their own, in the home folder of the Linux system.
- Leave out every program that is not installed.

Then look at what is already set. This shows only the switches, no keys or passwords:

```powershell
Select-String -Path "$env:USERPROFILE\.claude\settings.json" -Pattern '"\w*(DISABLE_|ENABLE_TELEMETRY|POWERSHELL_TOOL|[rR]emoteControl)\w*"\s*:\s*"?\w*' -AllMatches | ForEach-Object { $_.Matches.Value }
Select-String -Path "$env:USERPROFILE\.codex\config.toml" -Pattern '^\s*\[+\s*(analytics|feedback|otel)\b[^\]]*\]', '^\s*(analytics|feedback|otel)\s*[.=]' | ForEach-Object { '{0}: {1}' -f $_.LineNumber, $_.Matches[0].Value }
Select-String -Path "$env:APPDATA\Cursor\User\settings.json" -Pattern '"(crashReporting|telemetry)\.\w+"\s*:\s*"?\w*' -AllMatches | ForEach-Object { $_.Matches.Value }
```

Stop and ask the user if you find `CLAUDE_CODE_ENABLE_TELEMETRY`, or an `[otel]` section with a server in it. Someone has set up a collector there on purpose.

## Step 2. Ask the user once

Say which programs you found and what is already off. Then ask one question with these choices, in the user's language:

- **A. Settings.** A few lines in the settings files. No administrator rights, easy to undo. *Recommended.*
- **B. Block addresses** that only receive reports. Needs administrator rights, so Windows will ask. It covers every program on the computer. Anthropic does not document it and names Sift's address among those a firewall should allow. We did not test signing in to Claude, paying there and its account checks with the block. *Recommended, and the only way to stop Sift and the error reports of Cursor.*
- **C. Also block `api3.cursor.sh`,** only with Cursor. It gets numbers about crashes and use. Cursor's documentation says that Tab suggestions need it, the code of 3.37.9 says no. If the suggestions disappear, this block has to go.
- **D. Firewall rule for Sift,** as a second lock to B. Websites of other companies that use Sift against fraud can then refuse a payment or a sign-in.
- **E. Turn off remote control.** Only if the user never continues work on this computer from a phone or another computer.

If the user says "do everything", do A, B and C. Do D and E only after a clear yes to each of them.

## Step 3. Back up

```powershell
$backup = "$env:USERPROFILE\ai-without-telemetry-backup-$(Get-Date -Format yyyyMMdd-HHmmss)"
New-Item -ItemType Directory $backup | Out-Null
$copies = @{
  'claude-settings.json'    = "$env:USERPROFILE\.claude\settings.json"
  'codex-config.toml'       = "$env:USERPROFILE\.codex\config.toml"
  'codex-requirements.toml' = "$env:ProgramData\OpenAI\Codex\requirements.toml"
  'cursor-settings.json'    = "$env:APPDATA\Cursor\User\settings.json"
  'hosts'                   = "$env:SystemRoot\System32\drivers\etc\hosts"
}
foreach ($c in $copies.GetEnumerator()) { if (Test-Path $c.Value) { Copy-Item $c.Value "$backup\$($c.Key)" } }
Get-ChildItem $backup | Select-Object Name, Length
```

The copies can contain keys. They stay on this computer: never upload or commit them.

Note the full path of the folder. With many agents, each command runs in a new window, and `$backup` is empty in the next one. Then set it again first.

## Step 4. Settings (choice A)

Save files as UTF-8 **without** a byte order mark. In Windows PowerShell 5.1, `Set-Content -Encoding UTF8` adds one, so use your own editing tool or `[IO.File]::WriteAllText`.

### Claude Code and Claude Desktop

1. In `.claude\settings.json`, add these to the object `env`. If there is no `env`, create it. If there is no file, create it with this content.

   ```json
   {
     "env": {
       "DISABLE_TELEMETRY": "1",
       "DISABLE_ERROR_REPORTING": "1",
       "CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY": "1",
       "CLAUDE_CODE_USE_POWERSHELL_TOOL": "1"
     }
   }
   ```

   The fourth line is for Windows with Git Bash. Without it, Claude Code loses its PowerShell tool once telemetry is off. Leave it out on other systems.

2. On Windows, set the same as variables of the user. Claude Desktop starts some helpers that do not read the file.

   ```powershell
   foreach ($name in 'DISABLE_TELEMETRY', 'DISABLE_ERROR_REPORTING', 'CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY', 'CLAUDE_CODE_USE_POWERSHELL_TOOL') {
     [Environment]::SetEnvironmentVariable($name, '1', 'User')
   }
   ```

Tell the user the price: some features that Anthropic switches on step by step are not available without telemetry.

### ChatGPT and Codex

`.codex\config.toml` needs these three sections. The app and the command line tool share the file.

```toml
[analytics]
enabled = false

[feedback]
enabled = false

[otel]
trace_exporter = "none"
metrics_exporter = "none"
```

- **If a section is missing,** add it at the end of the file.
- **If a section exists,** change or add only these lines in it. The same section twice, or a wrong word instead of `"none"`, and Codex does not start.
- **If the file does not exist,** create it with this content.

### Cursor

In `%APPDATA%\Cursor\User\settings.json`, add this line to the outer object:

```json
"crashReporting.enabled": "off"
```

- The value is the word `"off"`, not `false`.
- The file may contain comments. Keep them. Mind the comma after the line before.
- If the file does not exist, do not create it yourself: a file that the Claude app creates under `AppData` can be invisible to Cursor. Ask the user to press `Ctrl+Shift+P` in Cursor, choose "Preferences: Open User Settings (JSON)", and paste `{ "crashReporting.enabled": "off" }`.
- Do not add `telemetry.telemetryLevel`. Cursor does not read it.

### Remote control (only after a clear yes to E)

Warn first: other devices can no longer reach these programs on this computer, and work that is running through remote control should be finished.

- **Claude:** in `.claude\settings.json`, add `"remoteControlAtStartup": false` to the outer object, not to `env`.
- **ChatGPT:** the file `%ProgramData%\OpenAI\Codex\requirements.toml` needs the line `allow_remote_control = false`, above the first section. Create the file if it does not exist.

## Step 5. Block addresses (choices B and C)

Save this as `block-hosts.ps1` in the backup folder. Keep only the names of installed programs, and `api3.cursor.sh` only with choice C. You can run it again: it replaces its own block and leaves all other lines alone.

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
  'api3.cursor.sh'                     # choice C
)
$hosts = "$env:SystemRoot\System32\drivers\etc\hosts"
$enc = [Text.Encoding]::GetEncoding(28591)   # keeps every byte of the other lines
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

It needs administrator rights. Tell the user that Windows will ask, and what for. Then start it:

```powershell
Start-Process powershell -Verb RunAs -Wait -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$backup\block-hosts.ps1`""
```

If you may not do that, or the user declines, give the user the script to run in a PowerShell window opened as administrator. If antivirus software refuses the change, report it and leave the antivirus as it is.

### Firewall rule for Sift (only after a clear yes to D)

Run this as administrator in the same way:

```powershell
$ip = (Resolve-DnsName s-cdn.anthropic.com -Type A -Server 1.1.1.1 -NoHostsFile).IPAddress
if ($ip) {   # keep this line: a rule without an address would block everything
  Get-NetFirewallRule -DisplayName 'Block Sift (Claude)' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  New-NetFirewallRule -DisplayName 'Block Sift (Claude)' -Direction Outbound -Action Block -RemoteAddress $ip
}
```

It asks Cloudflare's DNS server for the address. The address can change, so the rule has to be renewed from time to time.

## Step 6. Check

Do only the checks that belong to what you changed.

| Check | Expected |
|---|---|
| Compare each changed file with its copy from step 3. | Only your lines are new. |
| `Get-Content "$env:USERPROFILE\.claude\settings.json" -Raw \| ConvertFrom-Json \| Out-Null` | no error |
| `[Environment]::GetEnvironmentVariable('DISABLE_TELEMETRY', 'User')` | `1` |
| `codex features list \| Out-Null; $LASTEXITCODE`, only if the `codex` command exists | `0`. With a mistake in `config.toml`, it is `1`, and the message names the setting. |
| The addresses, see below. | The blocked names fail, the others answer. |

```powershell
foreach ($name in 's-cdn.anthropic.com', 'o33249.ingest.us.sentry.io', 'metrics.cursor.sh', 'claude.ai', 'chatgpt.com', 'api2.cursor.sh') {
  $code = curl.exe -s -o NUL -m 10 -w '%{http_code}' "https://$name/"
  '{0}: {1}' -f $name, $(if ($code -eq '000') { 'no answer' } else { "answers ($code)" })
}
```

The first three must show `no answer`, the last three must answer. Any number counts as an answer, also 403. If the last three do not answer either, your own sandbox has no network, and the check proves nothing. Do not check with `nslookup`: it ignores the hosts file.

If the Claude Code command line tool is installed and signed in, this check sends one short request on the user's plan. Ask before you run it, and run it in an empty folder:

```powershell
claude -p "Reply OK" --max-turns 1 --debug-file debug.txt
(Select-String -Path debug.txt -Pattern 'cc-plugin-telemetry|event_logging|datadoghq' | Measure-Object).Count
Remove-Item debug.txt
```

`0` means that the telemetry did not run. With default settings, it is about 20.

## Step 7. What only the user can do

Give the user this list, only for the installed programs:

1. **Restart.** Quit Claude and ChatGPT with the icon next to the clock (Quit), and close Cursor and the browser. Then start them again, and open new terminal windows. Until then, the old settings are still at work.
2. **Claude,** in every account: Settings → Privacy → "Your privacy choices" → turn off Analytics and Marketing. Do it even if you have never touched them.
3. **Claude,** training: <https://claude.ai/settings/data-privacy-controls>.
4. **Claude,** after the block from step 5: delete the cookie that Sift has left behind. In the browser, open claude.ai, press F12, go to Application → Cookies → `https://claude.ai`, and delete only `__ssid`. The other cookies keep you signed in.
5. **ChatGPT,** training: turn off "Improve the model for everyone" in the settings.
6. **Cursor:** `Ctrl+Shift+J` → General → Privacy Mode → "Privacy Mode", not "Share Data". If it says "Privacy Mode (Legacy)", leave it: it is stricter, and you cannot choose it again.
7. **Cursor,** after choice C: check that Tab suggestions still appear. If not, tell me to remove `api3.cursor.sh`.

## Step 8. Report

Tell the user, in short sentences:

1. **What is off now,** for each program, and how you checked it.
2. **What you did not do,** or what failed, and why.
3. **What the user still has to do:** the list from step 7.
4. **What cannot be turned off.** Never say that everything is off. This stays:
   - prompts and files that you send to the models;
   - Claude Desktop: crash reports to `claude.ai`, with memory dumps, and the checks for updates and features;
   - ChatGPT: the feature switches from `ab.chatgpt.com`, and requests to GitHub for the list of plugins;
   - Cursor: usage analytics and reports about commits. With "Privacy Mode", these reports contain the commit message and the name of the repository.
5. **Where the backup is, and how to undo it.**

## Undo

Remove only what you added, and give the old value back to what you changed: the backup shows what was there before. Do not copy the old files back later, because the programs may have changed them since.

- **Claude:** remove the lines from `settings.json`, and the variables of the Windows user:

  ```powershell
  foreach ($name in 'DISABLE_TELEMETRY', 'DISABLE_ERROR_REPORTING', 'CLAUDE_CODE_DISABLE_FEEDBACK_SURVEY', 'CLAUDE_CODE_USE_POWERSHELL_TOOL') {
    [Environment]::SetEnvironmentVariable($name, $null, 'User')
  }
  ```

- **ChatGPT, Codex and Cursor:** remove the lines from `config.toml`, `requirements.toml` and `settings.json`.
- **Addresses:** in `block-hosts.ps1`, delete all names from the list at the top, so that it reads `$names = @()`, and run the script again as administrator. To unblock only one address, delete only its line.
- **Firewall:** as administrator, `Remove-NetFirewallRule -DisplayName 'Block Sift (Claude)'`.

Then the user restarts the programs.

## macOS and Linux

Nothing of this was tested. Tell the user so before you start.

| What | Where |
|---|---|
| Claude Code | `~/.claude/settings.json`, without the PowerShell line. Skip the variables of the Windows user. |
| ChatGPT and Codex | `~/.codex/config.toml` |
| Remote control of ChatGPT | `/etc/codex/requirements.toml`, with `sudo` |
| Cursor on macOS | `~/Library/Application Support/Cursor/User/settings.json` |
| Cursor on Linux | `~/.config/Cursor/User/settings.json` |
| Addresses | `/etc/hosts`, with `sudo` |

For the addresses, give the user these commands. The two names are only an example: put in all names from step 5 that the user wants. The first one removes an earlier block and makes a copy, `/etc/hosts.bak`:

```bash
sudo sed -i.bak '/^# ai-without-telemetry: start$/,/^# ai-without-telemetry: end$/d' /etc/hosts
{ echo; echo '# ai-without-telemetry: start'
  for name in s-cdn.anthropic.com metrics.cursor.sh; do echo "0.0.0.0 $name"; echo ":: $name"; done
  echo '# ai-without-telemetry: end'; } | sudo tee -a /etc/hosts > /dev/null
```

Leave out choice D: the firewall commands are for Windows only. The checks work in the same way, with `curl` and `-o /dev/null` instead of `curl.exe` and `-o NUL`.
