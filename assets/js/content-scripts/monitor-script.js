/**
 * logAllChanges()
 *
 * Function to log all changes to cookies and postMessage events every 3 seconds
 */
async function logAllChanges() {
    try {
        postMessageEventsJson = JSON.parse(window.getPostMessageEvents());
        keywordMonitorEventJson = await findKeywordsInPage(potentialSearchTerms);

        if (postMessageEventsJson.length > 0) {
            let msg = {
                postMessage: {
                    [`${window.location.href}`]: postMessageEventsJson
                },
                id: "enum-tooling-intercepted-post-messages"
            }
            browser.runtime.sendMessage(msg);
        }

        if (keywordMonitorEventJson.length > 0) {
            let msg = {
                keywordMonitor: {
                    [`${window.location.href}`]: keywordMonitorEventJson
                },
                id: "enum-tooling-keyword-monitor"
            }
            browser.runtime.sendMessage(msg);
        }

    } catch (error) {

    }

    setTimeout(logAllChanges, 5000);
}

// Start logging changes every 3 seconds
logAllChanges();

/**
 * interceptPostMessages()
 *
 * intercept all POST messages that can be retrieved from the current URL the user is on
 *
 */
(function interceptPostMessages() {
    const originalPostMessage = window.postMessage;
    console.log('[*][CM] Postmessage monitor initialized');

    // Array to store postMessage events
    const postMessageEvents = [];

    window.postMessage = function (message, targetOrigin, transfer) {
        const sanitizedMessage = sanitizeMessage(message);
        const eventDetails = {
            message: sanitizedMessage,
            targetOrigin: targetOrigin,
            transfer: transfer,
            path: location.pathname,
            timestamp: new Date().toISOString()
        };
        postMessageEvents.push(eventDetails);

        // Call the original postMessage function
        return originalPostMessage.apply(this, arguments);
    };

    // Intercept received messages
    window.addEventListener("message", function (event) {
        const sanitizedMessage = sanitizeMessage(event.data);
        const timestamp = new Date().toISOString().replace('T', ' ').replace('Z', '');
        const eventDetails = {
            message: sanitizedMessage,
            timestamp: timestamp
        };
        postMessageEvents.push(eventDetails);
    });

    // Expose function to get all postMessage events as a JSON string
    window.getPostMessageEvents = function () {
        return JSON.stringify(postMessageEvents, getCircularReplacer(), 2);
    };
})();

/**
 * getCircularReplacer()
 *
 * Function to handle circular references in objects
 */
function getCircularReplacer() {
    const seen = new WeakSet();
    return (key, value) => {
        if (typeof value === "object" && value !== null) {
            if (seen.has(value)) {
                return;
            }
            seen.add(value);
        }
        return value;
    };
}

/**
 * sanitizeMessage()
 *
 * Function to sanitize messages by removing any properties that might cause cross-origin issues
 */
function sanitizeMessage(message) {
    if (typeof message !== "object" || message === null) {
        message = {message}
    }

    const sanitized = {cm_wrap: {}};
    for (const key in message) {
        if (message.hasOwnProperty(key)) {
            try {
                sanitized.cm_wrap[key] = message[key];
            } catch (e) {
                console.warn(`Unable to access property ${key}:`, e);
            }
        }
    }
    return sanitized;
}

// start keyword monitor
async function findKeywordsInPage(keywords) {
    if (!Array.isArray(keywords) || keywords.length === 0) {
        throw new Error('Input must be a non-empty array of keywords');
    }

    const matches = [];

    async function fetchFileContent(url) {
        try {
            const currentDomain = window.location.origin;
            if (!url.startsWith(currentDomain)) {
                return '';
            }
            const response = await fetch(url);
            return response.ok ? await response.text() : '';
        } catch (error) {
            console.error(`Failed to fetch ${url}:`, error);
            return '';
        }
    }

    function searchInContent(content, keywords, source) {
        const regexKeywords = keywords.map(keyword => new RegExp(keyword, 'gi'));
        content.split('\n').forEach((line, index) => {
            regexKeywords.forEach((regex, i) => {
                let match;
                while ((match = regex.exec(line)) !== null) {
                    const start = Math.max(0, match.index - 20);
                    const end = Math.min(line.length, match.index + match[0].length + 20);
                    const snippet = line.substring(start, match.index) +
                        `{{${match[0]}}}` +
                        line.substring(match.index + match[0].length, end).trim();
                    matches.push({
                        keyword: keywords[i],
                        source: source,
                        lineNumber: index + 1,
                        snippet: snippet
                    });
                }
            });
        });
    }

    return (async () => {
        // Search in the current HTML page
        const htmlContent = document.documentElement.innerHTML;
        searchInContent(htmlContent, keywords, 'current_page');

        // Search in all JavaScript files linked in the page
        const scripts = Array.from(document.querySelectorAll('script[src]')).filter(script => {
            const src = script.src.toLowerCase();
            return !src.includes('bootstrap') && !src.includes('jquery');
        });
        const scriptFetchPromises = scripts.map(script => fetchFileContent(script.src));
        const scriptContents = await Promise.all(scriptFetchPromises);

        scriptContents.forEach((content, index) => {
            const source = scripts[index].src;
            if (content) {
                searchInContent(content, keywords, source);
            }
        });

        return matches;
    })();
}

// List of potentially interesting search terms for a hacker
const potentialSearchTerms = [
    // Credentials and Secrets
    'secret', 'token', 'apiKey', 'auth', 'credential', 'ssh_key', 'jwt', window.location.host, 'document.write', 'innerHTML', 'outerHTML', 'localStorage', 'sessionStorage', 'fetch', 'websocket', 'objectstore', 'sharedworker',

    // Sensitive File Paths
    '.htaccess', '.env', '.git', 'config', 'database.yml', 'wp-config.php',

    // Potential Security Weaknesses
    'admin', 'debug', 'backup', 'eval', 'exec', 'shell', 'command',

    // Encryption and Keys
    'private_key', 'public_key', 'certificate', 'ssl',

    // Network and System Info
    'ip_address', 'hostname', 'socket', 'dns', 'proxy', 'internal', 'network',

    // Database Information
    'sql', 'query', 'select *', 'insert into', 'db_password', 'mongo', 'sql_injection',

    // Unintended Exposure
    'todo', 'fixme', 'not_secure', 'temporary', 'hardcoded',
];

