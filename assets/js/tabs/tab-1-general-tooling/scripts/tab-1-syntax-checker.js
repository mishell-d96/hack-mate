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
    const wrapper = createElement("div", ["d-flex", "flex-column", "h-100", "gap-2"]);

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
        "assets/icons/general/syntax-checker.png",
        "assets/icons/general/syntax-checker.png",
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
 * Everything before the first mismatch is greyed out (#858585).
 * Mismatch characters get a colored background + flicker.
 * Text after the first mismatch that is not itself an error stays default.
 *
 * @param {string} code
 * @returns {object}
 */
function checkSyntax(code) {
    const pairs = [
        { open: '(', close: ')', name: 'Parentheses',   color: '#c586c0' },
        { open: '{', close: '}', name: 'Curly brackets', color: '#dcdcaa' },
        { open: '[', close: ']', name: 'Brackets',       color: '#6a9955' },
        { open: '<', close: '>', name: 'Angle brackets', color: '#569cd6' },
    ];
    const quotes = [
        { char: '`',  name: 'Backtick',    color: '#ce9178' },
        { char: "'",  name: 'Single quote', color: '#4ec9b0' },
        { char: '"',  name: 'Double quote', color: '#9cdcfe' },
    ];

    const mismatches = [];
    const errorPositions = new Set();

    for (const pair of pairs) {
        const stack = [];
        for (let i = 0; i < code.length; i++) {
            if (code[i] === pair.open) stack.push(i);
            if (code[i] === pair.close) {
                if (stack.length > 0) {
                    stack.pop();
                } else {
                    errorPositions.add(i);
                    mismatches.push({ name: pair.name, type: 'extra_close', char: pair.close, pos: i, color: pair.color });
                }
            }
        }
        for (const pos of stack) {
            errorPositions.add(pos);
            mismatches.push({ name: pair.name, type: 'unclosed', char: pair.open, pos: pos, color: pair.color });
        }
    }

    for (const q of quotes) {
        const count = countChar(code, q.char);
        if (count % 2 !== 0) {
            let toggle = false, lastOpen = -1;
            for (let i = 0; i < code.length; i++) {
                if (code[i] === q.char) {
                    toggle = !toggle;
                    if (toggle) lastOpen = i;
                }
            }
            if (lastOpen >= 0) {
                errorPositions.add(lastOpen);
                mismatches.push({ name: q.name, type: 'unclosed', char: q.char, pos: lastOpen, color: q.color });
            }
        }
    }

    let firstError = code.length;
    for (const pos of errorPositions) {
        if (pos < firstError) firstError = pos;
    }

    const charColor = {};
    for (const p of pairs) { charColor[p.open] = p.color; charColor[p.close] = p.color; }
    for (const q of quotes) { charColor[q.char] = q.color; }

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

function countChar(str, ch) {
    let n = 0;
    for (let i = 0; i < str.length; i++) if (str[i] === ch) n++;
    return n;
}