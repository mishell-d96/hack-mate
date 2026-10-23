class CodeElement {

    /**
     * constructor for setting up a code element
     *
     * @param idCode id of the code element
     * @param language language of the code (specified by highlight.js standards): language-bash, language-powershell, language-python etc.
     * @param code code to be displayed in the code area
     * @param copyButton boolean to indicate if a copy button should be added to the code element
     * @param copyButtonOffset distance in px of the copy button from the bottom of its positioned ancestor, default is 5
     */
    constructor(idCode, language, code, copyButton = true, copyButtonOffset = 5) {
        this.idCode = idCode;
        this.idCodeContainer = `${idCode}-container`;
        this.language = language;
        this.code = code;
        this.copyButton = copyButton;
        this.copyButtonOffset = copyButtonOffset;
    }

    /**
     * buildCodeElement()
     *
     * builds the code element - a bordered container holding the highlighted code and, optionally,
     * a copy button - and returns it
     * @returns {HTMLElement}
     */
    buildCodeElement() {
        const containerDiv = createElement("div", ["d-flex", "justify-content-between", "rounded", "h-100", "border-vscode-blue", "bg-code-4"]);
        containerDiv.setAttribute("id", this.idCodeContainer);

        const pre = createElement("pre", ["p-0", "m-0", "w-100"]);
        if (this.idCode != null) {
            pre.setAttribute("id", this.idCode);
        }

        const code = createElement("code", [this.language, "p-2", "me-2", "rounded"]);
        code.textContent = replacePentestParameters(this.code);
        code.style.cssText = "white-space: pre-wrap; min-height: 100%; overflow-y: auto;";

        pre.appendChild(code);
        containerDiv.appendChild(pre);

        if (this.copyButton) {
            containerDiv.appendChild(this.#buildCopyButton());
        }

        hljs.highlightElement(code);
        hljs.lineNumbersBlock(code);

        return containerDiv;
    }

    #buildCopyButton() {
        const a = createElement("a", []);
        a.setAttribute("href", "#");

        const img = createElement("img", ["copy-icon-code", "m-2"]);
        img.src = "assets/icons/general/copy.png";
        img.style.cssText = `position: absolute; bottom: ${this.copyButtonOffset}px; right: 5px; height: 25px; width: 25px;`;
        img.setAttribute("alt", "Copy");

        a.appendChild(img);
        return a;
    }

    /**
     * applyCustomEventListener()
     *
     * rebuilds the code element with the current pentest parameters whenever they are applied
     * NOTE: Should only be used on standalone code elements (not larger datasets such as exploit assistant/ checklist assistant)
     */
    applyCustomEventListener() {
        document.getElementById(pentestParameterUpdateButtonId).addEventListener("click", () => {
            if (this.idCode === null) {
                return;
            }

            document.getElementById(this.idCodeContainer)?.replaceWith(this.buildCodeElement());
        });
    }
}
