/**
 * logAllChanges()
 *
 * Function to log all changes to cookies and postMessage events every 3 seconds
 */
async function logAllChanges() {
    try {
        postMessageEventsJson = JSON.parse(window.getPostMessageEvents());

        if (postMessageEventsJson.length > 0) {
            let msg = {
                postMessage: {
                    [`${window.location.href}`]: postMessageEventsJson
                },
                id: "enum-tooling-intercepted-post-messages"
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
 * Capture postMessages on the current page.
 *
 * Received messages are caught directly by a content-script 'message' listener.
 * Sent messages require a wrapper in the page's main world — content scripts
 * run in an isolated world, so reassigning window.postMessage here would only
 * affect content-script code, not the page. We inject a small script element
 * that hooks postMessage in page context and forwards a sanitized record back
 * via a CustomEvent. If the page CSP forbids inline scripts, sent-message
 * interception silently degrades; received-message capture still works.
 */
(function interceptPostMessages() {
    console.log('[*][CM] Postmessage monitor initialized');

    // Array to store postMessage events
    const postMessageEvents = [];

    // Inject the page-context hook for outgoing postMessage calls.
    try {
        const pageHook = document.createElement('script');
        pageHook.textContent = `
            (function () {
                if (window.__hmPostMessageHooked) return;
                window.__hmPostMessageHooked = true;
                const origPostMessage = window.postMessage;
                window.postMessage = function (message, targetOrigin, transfer) {
                    try {
                        let safeMessage;
                        try {
                            safeMessage = (typeof message === 'object' && message !== null)
                                ? JSON.parse(JSON.stringify(message))
                                : message;
                        } catch (_) {
                            safeMessage = String(message);
                        }
                        document.dispatchEvent(new CustomEvent('hm-postmessage-sent', {
                            detail: JSON.stringify({
                                message: safeMessage,
                                targetOrigin: String(targetOrigin == null ? '' : targetOrigin),
                                path: location.pathname,
                                timestamp: new Date().toISOString()
                            })
                        }));
                    } catch (_) { /* ignore — never break the page's postMessage */ }
                    return origPostMessage.apply(this, arguments);
                };
            })();
        `;
        (document.head || document.documentElement).appendChild(pageHook);
        pageHook.remove();
    } catch (_) {
        // Page CSP blocked inline script; sent-message interception unavailable.
    }

    // Capture sent messages forwarded from the page-context hook.
    document.addEventListener('hm-postmessage-sent', function (e) {
        try {
            const data = JSON.parse(e.detail);
            postMessageEvents.push({
                message: sanitizeMessage(data.message),
                targetOrigin: data.targetOrigin,
                path: data.path,
                timestamp: data.timestamp
            });
        } catch (_) { /* malformed event detail */ }
    });

    // Capture received messages directly (works from the isolated world).
    window.addEventListener("message", function (event) {
        const sanitizedMessage = sanitizeMessage(event.data);
        const timestamp = new Date().toISOString().replace('T', ' ').replace('Z', '');
        postMessageEvents.push({
            message: sanitizedMessage,
            timestamp: timestamp
        });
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

