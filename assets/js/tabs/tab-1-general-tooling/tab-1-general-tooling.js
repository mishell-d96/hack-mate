// add all event listeners for the tab-1-tooling
document.addEventListener("DOMContentLoaded", function () {
    // Encoding tab
    GT_encoder();

    // Hashing tab
    GT_hashing();

    // Formatter tab
    GT_formatter();

    // Code Highlighter
    GT_buildCodeHighlighter();

    // syntax checker (button in code highlighter tab)
    GT_buildSyntaxChecker();
});

function GT_encoder() {
    const encodingSelect = document.getElementById("encoding-select-technique");
    const encodingInput = document.getElementById("encoding-decoding-input-textarea");
    const encodingOutput = document.getElementById("encoding-decoding-output-textarea");

    const updateEncodingOutput = () => {
        const result = decideEncodingOrDecoding(encodingSelect.value, encodingInput.value);
        encodingOutput.innerText = result;
        encodingOutput.value = result;
    };

    encodingSelect.addEventListener("change", updateEncodingOutput);
    encodingInput.addEventListener("input", updateEncodingOutput);
}

function GT_hashing() {
    const hashSelect = document.getElementById("hash-select-algorithm");
    const hashGenInput = document.getElementById("hash-generate-input");
    const hashGenOutput = document.getElementById("hash-generate-output");

    const updateHashGenOutput = () => {
        const result = decideHashingAlgorithm(hashSelect.value, hashGenInput.value);
        hashGenOutput.innerText = result;
        hashGenOutput.value = result;
    };

    hashSelect.addEventListener("change", updateHashGenOutput);
    hashGenInput.addEventListener("input", updateHashGenOutput);
}

// How long the formatter waits after the last keystroke. Typing is debounced because reindenting
// between two keystrokes moves the text under the caret while the user is still in the middle of a
// token; a paste bypasses this and formats straight away.
const FORMATTER_DEBOUNCE_MS = 350;

// Formatting writes the textarea value and then dispatches an input event, so the persistence layer
// picks up a change it can otherwise not see. That event would re-enter the input handler, so the
// formatter marks itself as busy while it runs.
let formatterIsFormatting = false;

/**
 * GT_formatter()
 *
 * Wires up the code formatter tab. There is no format button: pick a language, paste the code, done.
 */
function GT_formatter() {
    const formatterTextarea = document.getElementById("general-tooling-input-formatter-text");
    const formatterSelect = document.getElementById("general-tooling-code-formatter-options")

    let debounceHandle = null;

    const cancelPending = () => {
        if (debounceHandle !== null) {
            clearTimeout(debounceHandle);
            debounceHandle = null;
        }
    };

    const formatNow = () => {
        cancelPending();
        formatCodeInPlace(formatterTextarea, formatterSelect.value);
    };

    const formatDebounced = () => {
        // the input event this formatter dispatched itself must not start another round
        if (formatterIsFormatting) {
            return;
        }

        cancelPending();
        debounceHandle = setTimeout(formatNow, FORMATTER_DEBOUNCE_MS);
    };

    formatterTextarea.addEventListener("input", formatDebounced);

    // A paste is what this tab is for, so it does not wait for the debounce. The paste event fires
    // before the textarea holds the pasted text, so the formatting is deferred by a tick.
    formatterTextarea.addEventListener("paste", () => setTimeout(formatNow, 0));

    // picking a different language reformats what is already in the textarea
    formatterSelect.addEventListener("change", formatNow);
}

/**
 * formatCodeInPlace()
 *
 * Formats the contents of a textarea, keeping the caret on the same character of the code.
 *
 * The text is left untouched when it cannot be formatted. That is the normal case while typing:
 * Formatter.formatJSON() and Formatter.formatSQL() both throw on input that is not yet valid, and
 * overwriting the textarea on every keystroke would destroy what the user is working on.
 *
 * @param textarea the textarea holding the code
 * @param algorithm the formatter to use, i.e. the selected language
 */
function formatCodeInPlace(textarea, algorithm) {
    const original = textarea.value;

    if (original.trim() === "") {
        return;
    }

    let formatted;
    try {
        formatted = decideFormatterAlgorithm(algorithm, original);
    } catch (error) {
        // not formattable yet - leave the code exactly as it was typed
        return;
    }

    // decideFormatterAlgorithm() returns undefined for a language it does not handle, and assigning
    // that would replace the code with the string "undefined"
    if (typeof formatted !== "string" || formatted === original) {
        return;
    }

    const selectionStart = countSignificantChars(original, textarea.selectionStart);
    const selectionEnd = countSignificantChars(original, textarea.selectionEnd);
    const scrollTop = textarea.scrollTop;

    formatterIsFormatting = true;
    try {
        textarea.value = formatted;

        textarea.setSelectionRange(
            offsetOfSignificantChar(formatted, selectionStart),
            offsetOfSignificantChar(formatted, selectionEnd)
        );

        // reindenting changes the height of the content, which would otherwise jump the view
        textarea.scrollTop = scrollTop;

        dispatchInputEvent(textarea);
    } finally {
        formatterIsFormatting = false;
    }
}

/**
 * countSignificantChars()
 *
 * Counts the non-whitespace characters before the given offset.
 *
 * Formatting only moves whitespace around, so this count is the one thing about a caret position
 * that survives it - a plain character offset would drift by however much indentation was added
 * above it.
 *
 * @param text the text the offset refers to
 * @param offset a character offset into that text
 * @returns {number}
 */
function countSignificantChars(text, offset) {
    let count = 0;

    for (let i = 0; i < offset && i < text.length; i++) {
        if (!/\s/.test(text[i])) {
            count++;
        }
    }

    return count;
}

/**
 * offsetOfSignificantChar()
 *
 * The inverse of countSignificantChars(): the offset just after the nth non-whitespace character,
 * which is where the caret belongs in the formatted text.
 *
 * @param text the formatted text
 * @param target how many non-whitespace characters should be before the caret
 * @returns {number}
 */
function offsetOfSignificantChar(text, target) {
    // nothing significant before the caret means the very start, not the first character - anything
    // else would drop the caret behind the leading indentation
    if (target <= 0) {
        return 0;
    }

    let count = 0;

    for (let i = 0; i < text.length; i++) {
        if (!/\s/.test(text[i])) {
            count++;

            if (count === target) {
                return i + 1;
            }
        }
    }

    // fewer significant characters than expected: park the caret after the last one rather than
    // behind the trailing newline a formatter may have added
    return text.length;
}

function GT_buildCodeHighlighter() {
    // Code Highlight
    const codeHighlightSelect = document.getElementById("general-tooling-code-highlighter-options");
    const codeHighlightInput = document.getElementById("general-tooling-code-highlighter-input");
    const codeHighlightOutput = document.getElementById("general-tooling-code-highlighter-output-pre");
    const screenshotElement = document.getElementById("general-tooling-code-highlighting-screenshot");
    const codeHighlightInputCount = document.getElementById("general-tooling-code-highlighter-input-count");

    const updateCodeHighlight = () => {
        updateCodeElement(codeHighlightOutput.querySelector("code"), codeHighlightInput.value, codeHighlightSelect);
        updateCharacterCount(codeHighlightInputCount, codeHighlightInput.value);
    };

    codeHighlightInput.addEventListener("input", function () {
        updateCodeHighlight()
    });
    codeHighlightSelect.addEventListener("change", function () {
        updateCodeHighlight()
    });

    screenshotElement.addEventListener("click", () => {
        screenshotElement.src = "assets/icons/general/screenshot-success.png";
        screenshotElement.closest("a").classList.add("inactive-link");

        // let the icon update paint before the capture occupies the main thread
        requestAnimationFrame(() => setTimeout(() => {
            captureAndCopyCodeElementToClipboard(codeHighlightOutput.querySelector("code"), codeHighlightSelect.value);
        }, 0));

        setTimeout(() => {
            screenshotElement.src = "assets/icons/general/screenshot.png";
            screenshotElement.closest("a").classList.remove("inactive-link");
        }, 2000);
    });

    updateCodeHighlight();
}

/**
 * GT_buildSyntaxChecker()
 *
 * Creates the "Syntax checker" button listener.
 * Call this once during page init (e.g. inside GT_buildCodeHighlighter).
 */
function GT_buildSyntaxChecker() {
    const btn = document.getElementById("general-tooling-syntax-checker-button");
    if (!btn) return;

    btn.addEventListener("click", () => {
        const input = document.getElementById("general-tooling-code-highlighter-input");
        if (!input || !input.value.trim()) return;
        openSyntaxCheckerModal(input.value);
    });
}

/**
 * updateCodeElement()
 *
 * update the old code element with the new code element
 *
 * @param oldCodeElement
 * @param codeHighlightInput
 * @param codeHighlightSelectMenu
 */
function updateCodeElement(oldCodeElement, codeHighlightInputValue, codeHighlightSelectMenu) {
    if (oldCodeElement) {
        oldCodeElement.textContent = codeHighlightInputValue
        let newCodeElement = buildCodeElement(oldCodeElement, codeHighlightSelectMenu.value)
        oldCodeElement.parentNode.replaceChild(newCodeElement, oldCodeElement)
    }
}

/**
 * updateCharacterCount()
 *
 * writes the amount of characters of the given text into the counter element
 *
 * @param counterElement element that displays the count
 * @param text text to count the characters of
 */
function updateCharacterCount(counterElement, text) {
    if (counterElement) {
        counterElement.innerText = (text || "").length;
    }
}

/**
 * buildCodeElement()
 *
 * build a new code element with the given language
 * @param oldCodeElement
 * @param language
 * @returns {HTMLElement}
 */
function buildCodeElement(oldCodeElement, language) {
    const codeElement = document.createElement("code");
    codeElement.className = `rounded ${language} p-2`;
    codeElement.textContent = oldCodeElement.innerText;
    hljs.highlightElement(codeElement);
    // hljs.lineNumbersBlock(codeElement);

    return codeElement;
}

function decideFormatterAlgorithm(algorithm, text) {
    switch (algorithm) {
        case "xml":
        case "html":
            return Formatter.formatHTML(text);
        case "javascript":
            return Formatter.formatJavaScript(text);
        case "sql":
            return Formatter.formatSQL(text);
        case "pgsql":
            return Formatter.formatSQL(text);
        case "json":
            return Formatter.formatJSON(text);
        case "css":
            return Formatter.formatCSS(text);
    }
}

/**
 * decideHashingAlgorithm()
 *
 * decides based off the input what hashing algorithm it should use
 *
 * @param algorithm algorithm to use
 * @param text text to hash
 * @returns {*|string} returns a hashed string
 */
function decideHashingAlgorithm(algorithm, text) {
    switch (algorithm) {
        case "md5":
            return Hashing.hashMD5(text);
        case "bcrypt":
            return Hashing.hashBcrypt(text);
        case "ntlmv1":
            return Hashing.hashNTLM(text);
        case "sha1":
            return Hashing.hashSHA1(text);
        case "sha224":
            return Hashing.hashSHA224(text);
        case "sha256":
            return Hashing.hashSHA256(text);
        case "sha384":
            return Hashing.hashSHA384(text);
        case "sha512":
            return Hashing.hashSHA512(text);
    }
}

/**
 * decideEncodingOrDecoding()
 *
 * decides based off the technique what encoding or decoding technique it should use, and it returns the
 *
 * @param technique
 * @param text
 * @returns {*|string}
 */
function decideEncodingOrDecoding(technique, text) {
    switch (technique) {
        case "b64-e":
            return EncoderDecoder.encodeBase64(text);
        case "b64-d":
            return EncoderDecoder.decodeBase64(text);
        case "b64-e-utf16le":
            return EncoderDecoder.encodeBase64(text, true);
        case "b64-d-utf16le":
            return EncoderDecoder.decodeBase64(text, true);
        case "uri-e":
            return EncoderDecoder.encodeURI(text);
        case "uri-e-all":
            return EncoderDecoder.encodeURI(text, true);
        case "uri-d":
            return EncoderDecoder.decodeURI(text);
        case "decimal-e":
            return EncoderDecoder.encodeDecimal(text);
        case "decimal-d":
            return EncoderDecoder.decodeDecimal(text);
        case "hex-e":
            return EncoderDecoder.encodeHex(text);
        case "hex-d":
            return EncoderDecoder.decodeHex(text);
        case "html-e":
            return EncoderDecoder.encodeHTML(text);
        case "html-d":
            return EncoderDecoder.decodeHTML(text);
        case "unicode-e":
            return EncoderDecoder.encodeUnicode(text);
        case "unicode-d":
            return EncoderDecoder.decodeUnicode(text);
        case "hexjs-e":
            return EncoderDecoder.encodeHexJS(text);
        case "hexjs-d":
            return EncoderDecoder.decodeHexJS(text);
        default:
            return text;
    }
}