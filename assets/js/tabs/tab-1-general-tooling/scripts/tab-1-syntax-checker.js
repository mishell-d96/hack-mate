
/**
 * openSyntaxCheckerModal()
 *
 * Runs checkSyntax(), builds a modal with a description paragraph
 * and a code element filling the remaining modal height.
 *
 * @param {string} code
 */
function openSyntaxCheckerModal(code) {
    const modalId = "syntax-checker-modal";

    const existing = document.getElementById(modalId);
    if (existing) existing.remove();

    injectSyntaxCheckerStyles();

    const result = checkSyntax(code);

    // ── Wrapper fills modal height ──
    const wrapper = createElement("div", ["d-flex", "flex-column", "h-100", "p-0", "gap-2"]);

    // ── Code element (fills remaining space) ──
    const codeContainer = createElement("div", ["d-flex", "justify-content-between", "rounded", "border-vscode-blue", "bg-code-4"]);
    codeContainer.style.cssText = "flex:1; min-height:0; overflow:hidden; position:relative;";

    const pre = createElement("pre", ["p-0", "m-0", "w-100"]);
    pre.style.cssText = "overflow-y:auto; overflow-x:auto; margin:0;";

    const codeEl = createElement("code", ["p-2", "rounded"]);
    codeEl.style.cssText = "white-space:pre-wrap;word-break:break-all;display:block;min-height:100%;font-family:consolas,monospace;font-size:17px;line-height:1.7;background:var(--vscode-dark-4)!important;color:#d4d4d4;";
    codeEl.innerHTML = result.highlighted;

    pre.appendChild(codeEl);
    codeContainer.appendChild(pre);

    // ── Copy button (same as CodeElement) ──
    const copyLink = createElement("a", []);
    copyLink.setAttribute("href", "#");

    const copyImg = createElement("img", ["copy-icon-code", "m-2"]);
    copyImg.src = "assets/icons/general/copy.png";
    copyImg.style.cssText = "position:absolute; bottom:-3px; right:-3px; height:25px; width:25px; cursor:pointer;";
    copyImg.setAttribute("alt", "Copy");

    copyLink.appendChild(copyImg);
    codeContainer.appendChild(copyLink);

    wrapper.appendChild(codeContainer);

    // ── Create + open modal ──
    const modal = new Modal(
        modalId,
        "#",
        "#",
        0, 0,
        "Breakpoint checker",
        "Breakpoint checker"
    );
    modal.buildModal(wrapper);

    const bsModal = new bootstrap.Modal(document.getElementById(modalId));
    bsModal.show();
}


/**
 * injectSyntaxCheckerStyles()
 */
function injectSyntaxCheckerStyles() {
    if (document.getElementById("sc-injected-styles")) return;
    const style = document.createElement("style");
    style.id = "sc-injected-styles";
    style.textContent = `@keyframes sc-flicker{0%,100%{opacity:1}50%{opacity:0.3}}`;
    document.head.appendChild(style);
}


/* ═══════════════════════════════════════════════════════════
   Core analysis
   ═══════════════════════════════════════════════════════════ */

/**
 * checkSyntax()
 *
 * Context-aware analysis: characters inside a quoted string
 * are ignored. Only structural (unquoted) characters are checked.
 *
 * Everything before the first mismatch is greyed out (#858585).
 * Mismatch characters get a colored background + flicker.
 *
 * @param {string} code
 * @returns {object}
 */
function checkSyntax(code) {
    const pairDefs = [
        { open: '(', close: ')', name: 'Parentheses',   color: '#c586c0' },
        { open: '{', close: '}', name: 'Curly brackets', color: '#dcdcaa' },
        { open: '[', close: ']', name: 'Brackets',       color: '#6a9955' },
        { open: '<', close: '>', name: 'Angle brackets', color: '#569cd6' },
    ];
    const quoteDefs = [
        { char: '`',  name: 'Backtick',    color: '#ce9178' },
        { char: "'",  name: 'Single quote', color: '#4ec9b0' },
        { char: '"',  name: 'Double quote', color: '#9cdcfe' },
    ];

    // Build lookup maps
    const openToClose = {};
    const closeToOpen = {};
    const pairColor = {};
    for (const p of pairDefs) {
        openToClose[p.open] = p.close;
        closeToOpen[p.close] = p.open;
        pairColor[p.open] = p.color;
        pairColor[p.close] = p.color;
    }
    const quoteChars = new Set(quoteDefs.map(q => q.char));
    const quoteColor = {};
    const quoteName = {};
    for (const q of quoteDefs) {
        quoteColor[q.char] = q.color;
        quoteName[q.char] = q.name;
    }

    const mismatches = [];
    const errorPositions = new Set();

    // ── Independent stack per bracket type ──
    const stacks = {};
    for (const p of pairDefs) {
        stacks[p.open] = [];  // each pair type gets its own stack
    }

    let inQuote = null;
    let quoteOpenPos = -1;

    for (let i = 0; i < code.length; i++) {
        const ch = code[i];

        // Inside a quoted string: only look for the closing quote
        if (inQuote !== null) {
            if (ch === inQuote) {
                inQuote = null;
            }
            continue;
        }

        // Quote open
        if (quoteChars.has(ch)) {
            inQuote = ch;
            quoteOpenPos = i;
            continue;
        }

        // Bracket open
        if (openToClose[ch]) {
            stacks[ch].push(i);
            continue;
        }

        // Bracket close
        if (closeToOpen[ch]) {
            const openChar = closeToOpen[ch];
            if (stacks[openChar].length > 0) {
                stacks[openChar].pop();
            } else {
                errorPositions.add(i);
                const pName = pairDefs.find(p => p.close === ch)?.name || ch;
                mismatches.push({ name: pName, type: 'extra_close', char: ch, pos: i, color: pairColor[ch] });
            }
            continue;
        }
    }

    // Unclosed quote — flag only the quote, not brackets
    if (inQuote !== null) {
        errorPositions.add(quoteOpenPos);
        mismatches.push({ name: quoteName[inQuote], type: 'unclosed', char: inQuote, pos: quoteOpenPos, color: quoteColor[inQuote] });
    }

    // Unclosed brackets — each type checked independently
    for (const p of pairDefs) {
        while (stacks[p.open].length) {
            const pos = stacks[p.open].pop();
            // If an unclosed quote swallowed the closing bracket, skip it
            if (inQuote !== null && pos < quoteOpenPos) continue;
            errorPositions.add(pos);
            mismatches.push({ name: p.name, type: 'unclosed', char: p.open, pos: pos, color: p.color });
        }
    }

    // ── Find first error position ──
    let firstError = code.length;
    for (const pos of errorPositions) {
        if (pos < firstError) firstError = pos;
    }

    // ── Build char→color for errors ──
    const charColor = { ...pairColor, ...quoteColor };

    // ── Build highlighted HTML ──
    let inner = '';
    for (let i = 0; i < code.length; i++) {
        const ch = code[i];
        const escaped = escHtml(ch);

        if (errorPositions.has(i)) {
            const color = charColor[ch] || '#f44747';
            inner += `<span style="background:${color};color:#1e1e1e;border-radius:2px;padding:0 2px;font-weight:bold;animation:sc-flicker 0.8s ease-in-out infinite;">${escaped}</span>`;
        } else if (i < firstError) {
            inner += `<span style="color:#858585;">${escaped}</span>`;
        } else {
            inner += escaped;
        }
    }

    const highlighted =
        `<pre style="margin:0;white-space:pre-wrap;word-break:break-all;font-family:inherit;color:inherit;background:transparent;">${inner}</pre>`;

    return {
        ok: mismatches.length === 0,
        mismatches,
        highlighted
    };
}


/* ═══════════════════════════════════════════════════════════
   Utilities
   ═══════════════════════════════════════════════════════════ */

function escHtml(str) {
    let out = '';
    for (let i = 0; i < str.length; i++) {
        switch (str[i]) {
            case '&':  out += '&#38;';  break;
            case '<':  out += '&#60;';  break;
            case '>':  out += '&#62;';  break;
            case '"':  out += '&#34;';  break;
            case "'":  out += '&#39;';  break;
            case '`':  out += '&#96;';  break;
            case '{':  out += '&#123;'; break;
            case '}':  out += '&#125;'; break;
            case '(':  out += '&#40;';  break;
            case ')':  out += '&#41;';  break;
            case '[':  out += '&#91;';  break;
            case ']':  out += '&#93;';  break;
            case '/':  out += '&#47;';  break;
            case '\\': out += '&#92;';  break;
            default:   out += str[i];   break;
        }
    }
    return out;
}