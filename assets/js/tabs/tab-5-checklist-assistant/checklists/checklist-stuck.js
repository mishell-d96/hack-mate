checklist["stuck_general"] = [
    {
        chapter: "1. General tips when stuck",
        checks: [
            {
                title: "Writeups of similar machines",
                description: "Search writeups of similar applications or machines for ideas on how to proceed.",
                code: `# 1. Search writeups of machines with the same application, service or technique
# Note: ippsec.rocks searches IppSec's videos by keyword
https://ippsec.rocks
https://0xdf.gitlab.io/search`,
                code_language: synt_bash,
            },
            {
                title: "Alternative exploits (search by CVE)",
                description: "Exploit fails? Search another PoC by CVE before giving up.",
                code: `# 1. Google another exploit for the same CVE:
# - "CVE-XXXX-XXXX" PoC site:github.com
# - "CVE-XXXX-XXXX" Proof of concept site:github.com
# - "CVE-XXXX-XXXX" exploit site:github.com`,
                code_language: synt_bash,
            },
        ]
    },
    {
        chapter: "2. Stuck per protocol",
        checks: [
            {
                title: "HTTP(S) - easily missed checks",
                description: "Easily missed: HTTP and HTTPS on one port, SSH keys of app users via LFI.",
                code: `# 1. Check whether the port serves both HTTP and HTTPS (browse to http:// and https:// on the same port, the content can differ)
...

# 2. [LFI] Read the SSH keys of the app's default users (don't assume app-only)
# Example: PG 'DRV4' - app user 'viewer' had a home dir and an SSH key
/home/<FOUND_USER>/.ssh/id_rsa
/users/<FOUND_USER>/.ssh/id_rsa

# Note: also try the other key names (id_ecdsa, id_ed25519)
`,
                code_language: synt_bash,
            },
        ]
    },
]

