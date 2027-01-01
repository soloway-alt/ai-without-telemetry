# Cursor on Windows

What the Cursor editor reports about you, and how to turn off as much of it as possible. Checked on 2027-01-01 on one computer with Windows 11 and Cursor 3.37.9, which is built on VS Code 1.151.1.

**In short.**
- **There is no switch for usage analytics.** The function that decides about them always answers yes *(code)*. They go to `api2.cursor.sh`, the same server as your requests, so a block would stop Cursor itself.
- **Error reports ignore the editor's setting** for crash reports *(code)*. Only a block of their address stops them.
- **Privacy Mode matters most,** because it decides about training. But it is not a switch for telemetry: with it on, the report about a commit still contains the commit message and the name of the repository *(code)*.

Marks: *observed* = seen in the installed editor, its records or Windows; *docs* = Cursor's documentation; *code* = read in the program, not seen happening.

## What to turn off

### 1. Privacy Mode

Press `Ctrl+Shift+J`, open General, and set Privacy Mode to "Privacy Mode", not to "Share Data".

If yours says "Privacy Mode (Legacy)", leave it. It is stricter, and Cursor offers it only as long as it is active *(code)*: once you change it, you cannot go back.

### 2. The editor's crash reporter

Press `Ctrl+Shift+P`, choose "Preferences: Open User Settings (JSON)", and add this line between the outer braces. The line before it needs a comma at its end.

```json
"crashReporting.enabled": "off"
```

Then restart Cursor. At the start, it writes `"enable-crash-reporter": false` into `%USERPROFILE%\.cursor\argv.json` by itself *(observed)*.

This covers the crash reporter that Cursor has from VS Code. Cursor's own error reports go on, see step 3. The setting `telemetry.telemetryLevel`, known from VS Code, does not occur in Cursor's code.

### 3. Block two addresses

| Address | What goes there | If you block it |
|---|---|---|
| `metrics.cursor.sh` | error reports with memory dumps, and traces, through Sentry *(code; the contact: observed)* | We saw no side effect. |
| `api3.cursor.sh` | numbers about crashes and use, and the log of the feature switches *(code)* | See the warning. |

> [!WARNING]
> Cursor's [documentation](https://docs.grok.com/build/agents-window/enterprise/network-configuration.md) says that `api3.cursor.sh` is for Tab suggestions. In version 3.37.9, the code sends Tab requests to other servers, but other versions can differ. We did not test Tab with a signed-in account. If the suggestions disappear, take this address off the list.

How to block them: [Block the addresses](README.md#optional-block-the-addresses).

Do not block `api2.cursor.sh`, `api4.cursor.sh`, `repo42.cursor.sh`, or names that end in `.gcpp.cursor.sh` or `.api5.cursor.sh`. Cursor needs them for its work.

### Undo

Delete the line from `settings.json`, delete the addresses from the hosts file, and restart Cursor.

## What stays

All of this is *code*.

| What | Good to know |
|---|---|
| **Your prompts and code** | The model needs them. |
| **Usage analytics** | They go to `api2.cursor.sh`. We found no switch. |
| **Log entries** of the editor | They go to the same server. Privacy Mode does not stop them. |
| **A report about your commits** | It counts the lines by AI and by you, with the hash of the commit. With Privacy Mode it also has the branch, the name of the repository, **the commit message** and the line numbers of AI changes. Only "Privacy Mode (Legacy)" leaves these out. |
| **The address of the repository** | Part of an analytics event. Only "Privacy Mode (Legacy)" leaves it out. |

With Privacy Mode on, Cursor does not send these: the history of your edits, the collection of conversations, and performance recordings *(code)*.

**The ChatGPT extension** in Cursor or VS Code has error reports of its own, to `o33249.ingest.us.sentry.io`. It does not read the editor's telemetry setting, and starts them without asking *(code)*. A block of this address stops them.

## What we tested

- **With both addresses blocked,** a separate copy of Cursor with an empty profile opened normally. It was not signed in, so we could not test chat and Tab with it *(observed)*.
- **The block works:** both names stopped resolving, while `api2.cursor.sh` and the other servers Cursor needs still answered *(observed)*.

## Not checked

- macOS, Linux and other versions.
- What the encrypted requests really contain.
- Tab suggestions with a signed-in account while `api3.cursor.sh` is blocked.
- Team and company accounts, where an administrator sets the rules.

## Check it yourself

This only reads Cursor's files, in PowerShell. It counts how often four texts occur:

```powershell
$app = "$env:LOCALAPPDATA\Programs\cursor\resources\app\out"
$code = [IO.File]::ReadAllText("$app\vs\workbench\workbench.desktop.main.js")
foreach ($text in 'analyticsEnabled(){return!0}', '@metrics.cursor.sh', 'https://api3.cursor.sh', 'telemetry.telemetryLevel') {
  '{0}: {1}' -f $text, [regex]::Matches($code, [regex]::Escape($text)).Count
}
```

In 3.37.9, the first three occur at least once, and the last one never. In another version, the names inside the code can be different. Then a 0 in the first line proves nothing.
