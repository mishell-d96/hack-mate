checklist["osint_general"] = [
    {
        chapter: "1. OSINT frameworks & automation",
        checks: [
            {
                title: "OSINT - tool/ resource collection",
                description: "Curated OSINT tool collections - find the right source for the target.",
                code: `# 1. OSINT Framework: tree of OSINT tools grouped by data type
https://osintframework.com/

# 2. osint.sh: free online lookups (subdomains, DNS, certificates)
https://osint.sh

# 3. start.me OSINT tools and resources page
https://start.me/p/gy1BgY/osint-tools-and-resources

# 4. OSINT resources per country (company registers, phone books, maps)
http://cybdetective.com/osintmap/`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - spiderfoot",
                description: "Run SpiderFoot to automatically collect OSINT (subdomains, e-mails, leaks, hosts) on the target domain.",
                code: `# 1. Start the SpiderFoot web UI (default on Kali)
spiderfoot -l 127.0.0.1:4000

# 2. Browse to http://127.0.0.1:4000
# 3. New scan with {{RHOST}} as seed, review per module`,
                code_language: synt_bash,
            }
        ]
    },
    {
        chapter: "2. Domain, DNS & infrastructure",
        checks: [
            {
                title: "OSINT - whois",
                description: "Whois: registrar, owner, name servers and contact e-mail addresses.",
                code: `# 1. Query the whois record from the attacker machine
whois {{RHOST}}

# 2. Look at the fields that tell you more about the target, e.g.:
# - Registrar
# - Registrant Organization
# - Registrant Name
# - DNS Name Server
# - e-mail addresses

# 3. Or the DomainTools web lookup (replace example.com)
https://whois.domaintools.com/example.com
`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - Gather subdomains",
                description: "Find subdomains via passive sources (certificate logs, search engines) and tools.",
                code: ``,
                code_language: synt_bash,
                command_list: [
                    {
                        "description": "Online sources (crt.sh, osint.sh)",
                        "command": `# 1. Search certificate transparency logs for (sub)domains of the target: https://crt.sh
# 2. Use the subdomain finder of osint.sh: https://osint.sh/subdomain/`
                    },
                    {
                        "description": "subfinder / sublist3r (passive)",
                        "command": `# 1. Collect subdomains from crt.name
https://crt.name/v1/search?apex={{RHOST}}

# 1. Collect subdomains from passive sources with subfinder
subfinder -d {{RHOST}}

# 2. Cross-check with sublist3r (search engines and public sources)
sublist3r -d {{RHOST}}`
                    },
                    {
                        "description": "BBOT (active or passive)",
                        "command": `# Reference: BBOT (https://github.com/blacklanternsecurity/bbot)
# 1a. Active: brute-force + resolve (touches the target's DNS)
bbot -t {{RHOST}} -f subdomain-enum

# 1b. Passive enumeration only (no direct interaction with the target)
bbot -t {{RHOST}} -f subdomain-enum -rf passive`
                    },
                    {
                        "description": "theHarvester",
                        "command": `# 1. Subdomains, hosts and e-mail addresses from all sources
theHarvester -d {{RHOST}} -b all -l 200`
                    },
                ]
            },
            {
                title: "OSINT - reverse ip lookup",
                description: "Find all other websites hosted on the same IP address as the target.",
                code: `# 1. Other sites on the same IP (ViewDNS)
https://viewdns.info/reverseip/?host={{RHOST}}&t=1
`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - shodan / censys",
                description: "Exposed services, banners and certificates via Shodan/Censys - without scanning.",
                code: `# 1. Shodan: open ports, banners and known vulnerabilities
https://www.shodan.io/search?query={{RHOST}}

# 2. Censys: hosts, services and TLS certificates linked to the target
https://search.censys.io/search?resource=hosts&q={{RHOST}}
`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - DNSSEC",
                description: "Check whether DNSSEC is enabled and correctly configured for the target domain.",
                code: `# 1. Analyse the DNSSEC chain of trust with the Verisign Labs DNSSEC analyzer
https://dnssec-analyzer.verisignlabs.com/{{RHOST}}`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - Gather SPF/DKIM/DMARC records of the target domain(s)",
                description: "Check the SPF, DKIM and DMARC records of the target domain to see whether e-mail spoofing is possible.",
                code: `# Note: weak/missing SPF (~all, ?all) or DMARC (p=none) = spoofing likely works
domain="{{RHOST}}"

# 1. Check the SPF record (which servers may send mail for the domain)
dig +short TXT \${{{RHOST}}} | grep 'v=spf1'

# 2. Check the DMARC record (policy for mails that fail SPF/DKIM)
dig +short TXT _dmarc.\${{{RHOST}}} | grep 'v=DMARC1'

# 3. DKIM record (selector 'default' - may differ)
dig +short TXT default._domainkey.\${{{RHOST}}} | grep 'v=DKIM1'

# 4. Alternatively, run the same lookups online with MXToolbox:
# https://mxtoolbox.com/
`,
                code_language: synt_bash,
            },
        ]
    },
    {
        chapter: "3. Website",
        checks: [
            {
                title: "OSINT - Google Dork",
                description: "Use Google dorks to find exposed directories, documents, config files and backups of the target domain.",
                code: `# Note: paste these queries into Google, or build your own with https://dorksearch.com/

# 1. Find exposed directory listings
site:{{RHOST}} intitle:"index of"

# 2. Find documents (useful for metadata extraction)
site:{{RHOST}} (filetype:pdf OR filetype:doc OR filetype:xls)

# 3. Find configuration files
site:{{RHOST}} (ext:conf OR ext:cnf OR ext:config OR ext:ini OR ext:env)

# 4. Find pages containing credential-related keywords
site:{{RHOST}} (intext:"password" OR intext:"username" OR intext:"login")

# 5. Find publicly accessible backup and old files
site:{{RHOST}} (ext:bak OR ext:old OR ext:backup OR ext:sql)`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - Waybackurls & GAU",
                description: "Retrieve historical URLs of the target from web archives and keep only the ones that still respond.",
                code: `# 1a. All known URLs (gau), keep the live ones (httpx)
gau {{RHOST}} | httpx

# 1b. Fetch the Wayback Machine URLs with waybackurls and probe them with httpx
waybackurls {{RHOST}} | httpx

# 1c. Without httpx: waybackurls, skip 404s and timeouts
for url in $(echo "http://{{RHOST}}" | waybackurls); do status_code=$(curl -s -o /dev/null -w "%{http_code}" --max-time 0.5 "$url"); [[ "$status_code" != "404" && "$status_code" != "000" ]] && echo "$url"; done`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - urlquery.net",
                description: "Scan the target URL with urlquery.net to see its requests, contacted domains and reputation.",
                code: `# 1. Browse to https://urlquery.net/ and submit the target URL`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - Check technologies used",
                description: "Identify the technologies (CMS, frameworks, analytics, hosting) used by the website with an online tool.",
                code: `# 1. Look up the target domain on BuiltWith
https://builtwith.com/`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - Metadata extraction",
                description: "Metadata of published documents: usernames, software versions, internal paths.",
                code: `# 1. Download the site's documents/images and read their metadata
# Note: check Author/Creator (usernames, naming convention) and paths
exiftool <file>`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - Security headers",
                description: "Check which HTTP security headers the website sets via https://securityheaders.com",
                code: `# 1. Browse to https://securityheaders.com

# 2. Enter the target URL
http://{{RHOST}}`,
                code_language: synt_bash,
            },
            {
                title: "OSINT - SSL labs",
                description: "Grade the TLS configuration and certificate of the website via https://www.ssllabs.com/ssltest/",
                code: `# 1. Browse to https://www.ssllabs.com/ssltest/

# 2. Enter the target URL
https://{{RHOST}}`,
                code_language: synt_bash,
            }
            ,
        ],
    },
    {
        chapter: "4. Code repositories, e-mail addresses & leaks",
        checks: [
            {
                title: "OSINT - Public Code Repositories",
                description: "Search GitHub/GitLab for code of the target organisation and dump exposed .git directories from its websites.",
                code: ``,
                code_language: synt_bash,
                command_list: [
                    {
                        "description": "GitHub organisation & code search",
                        "command": `# 1. Browse the target's GitHub organisation (replace exampleorg)
https://github.com/exampleorg

# 2. Public code mentioning the domain (hosts, credentials, API keys)
https://github.com/search?q={{RHOST}}&type=Code

# 3. Clone an interesting repository and review its code and commit history
git clone https://github.com/exampleorg/repository-name.git`
                    },
                    {
                        "description": "Dump an exposed .git directory (GitTools)",
                        "command": `# Note: install GitTools first: https://github.com/internetwache/GitTools
# 1. Dump the exposed .git directory, then restore with git checkout
gitdumper http://{{RHOST}}/.git/ /path/to/dump/`
                    },
                ]
            },
            {
                title: "OSINT - Leaked secrets (GitHub code search)",
                description: "Use GitHub code search to find leaked secrets (e.g. API keys) related to the target.",
                code: `# 1. Browse to GitHub code search: https://cs.github.com

# 2. Search for a specific secret pattern, e.g. OpenAI API keys:
"OPENAI_API_KEY" "sk-" "T3BlbkFJ"`,
                code_language:
                synt_bash,
            },
            {
                title: "OSINT - Gather email addresses/ passwords",
                description: "Collect e-mail addresses of the target domain and check them against public credential leaks.",
                code: `# 1. Find e-mail addresses for the domain with Anymailfinder
https://newapp.anymailfinder.com/search/single

# 2. Collect e-mail addresses with theHarvester from all sources
theHarvester -d {{RHOST}} -b all -l 200

# 3. Find e-mail addresses for the domain with Prospeo
https://prospeo.io/domain-search

# 4. Search the COMB leak for username/password combinations
https://www.proxynova.com/tools/comb/

# 5. Look up e-mail addresses (breaches, accounts) with intelbase.is
https://intelbase.is/

`,
                code_language: synt_bash,
            },
        ]
    },
]


checklist["osint_dark_web"] = [
    {
        chapter: "1. Dark web OSINT",
        checks: [
            {
                title: "OSINT - Ransomware leak sites (ransomware.live)",
                description: "Is the target listed on ransomware leak sites (past breach, leaked data)?",
                code: `# 1. Browse to https://www.ransomware.live
...

# 2. Search for the target organisation (replace the search term in the URL)
https://www.ransomware.live/search?q=odido&scope=all

# 3. Open the group that listed the victim, e.g. shinyhunters
...

# 4. What was published about the target (date, data, locations)
...`,
                code_language: synt_bash,
            }
        ]
    }
]
