// storage ids handed out so far, so a copy-pasted containerId is reported instead of silently
// sharing another checklist's stored state
const checkListIdsInUse = new Set();

class CheckList {
    // The code element and the command_list picker share the same box: while the picker is shown the
    // code element gives up exactly the space the picker takes. The picker height is fixed
    // (virtual-select: 22px value + 2x 7px padding + 2x 1px border = 38px) instead of measured,
    // because a checklist is usually built while its tab is hidden and would measure 0.
    // The picker has no margin of its own: the gap below it is the mt-1 of the code element wrapper,
    // which is already there without a picker - a margin here would collapse into that one and leave
    // the code element 4px short, lifting its bottom edge.
    static CODE_ELEMENT_HEIGHT = 363;
    static COMMAND_LIST_PICKER_HEIGHT = 38;

    constructor(jsonChecklist, containerId, exportId) {
        if (!containerId) {
            throw new Error("CheckList requires a containerId: it is the stable storage id");
        }

        this.jsonChecklist = jsonChecklist;
        this.containerId = containerId;
        this.exportId = exportId;

        // STABLE ids, derived from the container and deliberately NOT from the checklist content.
        // A content hash changed with every added check and every fixed typo, and since these ids are
        // also the local storage keys, that orphaned the stored state on every content update and
        // dropped the user back to the first check. The per-check 'done' flag is keyed on the check
        // title instead (#doneStorageKey), which is why it does survive a content edit.
        this.chapterCheckboxId = "checkbox-" + containerId;
        this.vsSelectId = "vs-" + containerId + "-vs-select";
        this.codeElementId = containerId + "-code-element";
        this.codeElementWrapperId = this.codeElementId + "-wrapper";
        this.commandListSelectId = "vs-" + containerId + "-command-list-select";
        this.commandListContainerId = this.commandListSelectId + "-container";

        this.commandListVisible = false;

        if (checkListIdsInUse.has(containerId)) {
            console.error(`Duplicate CheckList containerId '${containerId}': two checklists would share stored state`);
        }
        checkListIdsInUse.add(containerId);
    }

    /**
     * buildChecklist()
     *
     * Builds the checklist: a header with the export button, the check picker with its 'done'
     * checkbox, the command_list picker (only shown for checks that have one) and the code element.
     * @param language the highlight.js language of the code, e.g. language-bash
     */
    buildChecklist(language) {
        this.language = language;

        const containerElement = document.getElementById(this.containerId);
        containerElement.style.cssText = "min-height: 100%; max-height: 100%; overflow-x: hidden;";

        const header = createElement("div", ["d-flex", "justify-content-start", "align-items-center", "mb-2", "gap-2"]);
        const title = createElement("p", ["mb-0"]);
        title.innerText = "Checklist" + (this.exportId ? ` - ${this.exportId}` : "");
        header.appendChild(title);
        header.appendChild(this.#buildExportButton());

        const checkPickerRow = createElement("div", ["d-flex", "align-items-center"]);
        checkPickerRow.appendChild(this.#buildCheckbox());
        checkPickerRow.appendChild(this.#buildCheckPicker());

        const commandListContainer = createElement("div", ["d-none"]);
        commandListContainer.setAttribute("id", this.commandListContainerId);
        commandListContainer.style.cssText = `height: ${CheckList.COMMAND_LIST_PICKER_HEIGHT}px;`;

        const codeElementWrapper = createElement("div", ["mt-1"]);
        codeElementWrapper.setAttribute("id", this.codeElementWrapperId);

        containerElement.appendChild(header);
        containerElement.appendChild(checkPickerRow);
        containerElement.appendChild(commandListContainer);
        containerElement.appendChild(codeElementWrapper);

        // VirtualSelect.init() needs its element to be in the document
        const firstCheckValue = this.#firstCheckValue();
        const activeCheck = localStorage.getItem(this.vsSelectId) || firstCheckValue;

        VirtualSelect.init({
            ele: `#${this.vsSelectId}`,
            options: this.#buildCheckPickerOptions(),
            search: true,
            placeholder: "Select a check...",
            selectedValue: activeCheck
        });

        this.#addCheckPickerEventListener();
        this.#addCheckboxEventListener();

        // the picker re-renders the selected check on 'change', so applying the pentest parameters
        // re-renders it with the new values
        document.getElementById(pentestParameterUpdateButtonId).addEventListener("click", () => {
            dispatchChangeEvent(document.getElementById(this.vsSelectId));
        });

        this.#renderCheck(activeCheck);
    }

    // --- CHECK PICKER --- //

    /**
     * #checkValue()
     *
     * The picker value of a check. Also the base of its 'done' storage key, so it must never change
     * for an existing check.
     * @param check
     * @returns {string}
     */
    #checkValue(check) {
        return "opt-" + Hashing.hashMD5(JSON.stringify(check.title));
    }

    /**
     * #findCheck()
     *
     * @param value the picker value of a check (opt-<hash>)
     * @returns {Object|null} the check, or null when no check has that value (anymore)
     */
    #findCheck(value) {
        for (const chapter of this.jsonChecklist) {
            const check = chapter.checks.find(check => this.#checkValue(check) === value);
            if (check) {
                return check;
            }
        }
        return null;
    }

    /**
     * #firstCheckValue()
     *
     * The check that is selected when nothing is stored yet: the first one that has code.
     * @returns {string}
     */
    #firstCheckValue() {
        for (const chapter of this.jsonChecklist) {
            const check = chapter.checks.find(check => check.code);
            if (check) {
                return this.#checkValue(check);
            }
        }
        return "";
    }

    /**
     * #buildCheckPickerOptions()
     *
     * One option group per chapter, one option per check.
     * @returns {Array}
     */
    #buildCheckPickerOptions() {
        return this.jsonChecklist.map(chapter => ({
            label: chapter.chapter,
            options: chapter.checks.map(check => ({
                label: check.title,
                value: this.#checkValue(check),
                alias: this.#buildCheckAlias(check)
            }))
        }));
    }

    /**
     * #buildCheckAlias()
     *
     * The search alias of a check: its code plus the commands of its command_list, so searching the
     * check picker for a command also finds the check that holds it in its command_list.
     * @param check
     * @returns {string}
     */
    #buildCheckAlias(check) {
        const commands = Array.isArray(check.command_list)
            ? check.command_list.filter(entry => entry && entry.command).map(entry => entry.command)
            : [];

        return [check.code, ...commands].filter(Boolean).join("\n");
    }

    /**
     * #buildCheckPicker()
     *
     * The element the check picker is initialised on, once it is in the document.
     * @returns {HTMLElement}
     */
    #buildCheckPicker() {
        const checkPicker = createElement("div", ["mb-1"]);
        checkPicker.setAttribute("id", this.vsSelectId);
        return checkPicker;
    }

    #addCheckPickerEventListener() {
        const checkPicker = document.getElementById(this.vsSelectId);

        checkPicker.addEventListener("change", () => {
            this.#renderCheck(checkPicker.value);
            localStorage.setItem(this.vsSelectId, checkPicker.value);
        });
    }

    /**
     * #renderCheck()
     *
     * Renders the given check: its 'done' state, the command_list picker when the check has one, and
     * the code element. A command_list takes priority over the code of the check, the same way it
     * takes priority over command_variation in the useful commands - the code element then shows the
     * selected command.
     * @param checkValue the selected check (opt-<hash>)
     */
    #renderCheck(checkValue) {
        const check = this.#findCheck(checkValue);
        const commandListOptions = this.#buildCommandListOptions(check);

        this.#syncCheckboxToSelection(checkValue);
        this.#renderCommandList(checkValue, commandListOptions);

        if (commandListOptions.length > 0) {
            this.#renderCodeElement(this.#resolveCommandListSelection(checkValue, commandListOptions).customData.command);
        } else {
            this.#renderCodeElement(check ? check.code : "# Please select a check from the dropdown");
        }
    }

    // --- DONE CHECKBOX --- //

    /**
     * #doneStorageKey()
     *
     * The 'done' flag is stored per check, keyed on the check title - not per chapter.
     * @param checkValue the picker value of the check (opt-<hash>)
     * @returns {string}
     */
    #doneStorageKey(checkValue) {
        return "checkbox-" + Hashing.hashMD5(checkValue);
    }

    #isDone(checkValue) {
        return localStorage.getItem(this.#doneStorageKey(checkValue)) === "true";
    }

    /**
     * #buildCheckbox()
     *
     * Builds the enlarged bootstrap checkbox that marks the selected check as done.
     * @returns {HTMLElement}
     */
    #buildCheckbox() {
        const containerCheckbox = createElement("div", ["d-flex", "align-items-center"]);
        containerCheckbox.style.cssText = "margin-left: 12px; margin-right: 15px; margin-bottom: 7px;";

        const checkbox = createElement("input", ["form-check-input", "border-vscode-blue"]);
        checkbox.type = "checkbox";
        checkbox.setAttribute("id", this.chapterCheckboxId);
        // enlarged with a transform, so the layout around it is not affected
        checkbox.style.cssText = "transform: scale(2.25); transform-origin: center; cursor: pointer; box-shadow: none;";

        // This element is only a view of the per-check 'done' state, which #syncCheckboxToSelection()
        // restores. Without opting out, the generic element persistence stored it under this
        // chapter-wide id and then re-applied that selection-agnostic value on top, so after a reopen
        // every check in the chapter inherited the last-rendered tick.
        checkbox.setAttribute("data-no-persist", "true");

        // one-time cleanup of the chapter-wide key earlier versions let the sweep write
        localStorage.removeItem(this.chapterCheckboxId);

        containerCheckbox.appendChild(checkbox);
        return containerCheckbox;
    }

    /**
     * #syncCheckboxToSelection()
     *
     * Mirrors the stored 'done' state of the given check onto the checkbox.
     * @param checkValue the selected check (opt-<hash>)
     */
    #syncCheckboxToSelection(checkValue) {
        const checkbox = document.getElementById(this.chapterCheckboxId);
        if (checkbox) {
            checkbox.checked = this.#isDone(checkValue);
        }
    }

    #addCheckboxEventListener() {
        document.getElementById(this.chapterCheckboxId).addEventListener("change", (event) => {
            const key = this.#doneStorageKey(document.getElementById(this.vsSelectId).value);

            if (event.target.checked) {
                localStorage.setItem(key, "true");
            } else {
                localStorage.removeItem(key);
            }
        });
    }

    // --- COMMAND LIST PICKER --- //

    /**
     * #buildCommandListOptions()
     *
     * Reuses the useful commands option builder, so a command_list behaves - and is numbered with
     * roman numerals - identically in both places.
     * @param check the selected check, may be null
     * @returns {Array} the options, empty when the check has no usable command_list
     */
    #buildCommandListOptions(check) {
        return check ? UsefulCommandList.buildCommandListOptions(check.command_list) : [];
    }

    /**
     * #commandListStorageKey()
     *
     * The selected command_list entry is stored per check, so every check remembers its own command.
     * @param checkValue the selected check (opt-<hash>)
     * @returns {string}
     */
    #commandListStorageKey(checkValue) {
        return this.commandListSelectId + "-" + Hashing.hashMD5(checkValue);
    }

    /**
     * #resolveCommandListSelection()
     *
     * The stored command_list entry of the check when it still exists, the first one otherwise - so a
     * renamed or removed entry can never leave the code element without a command.
     * @param checkValue the selected check (opt-<hash>)
     * @param commandListOptions
     * @returns {Object} the selected option
     */
    #resolveCommandListSelection(checkValue, commandListOptions) {
        const storedValue = localStorage.getItem(this.#commandListStorageKey(checkValue));

        return commandListOptions.find(option => option.value === storedValue) || commandListOptions[0];
    }

    /**
     * #renderCommandList()
     *
     * (Re)builds the command_list picker for the selected check, or hides it when the check has no
     * command_list. The options differ per check, so the picker is rebuilt instead of reused.
     * @param checkValue the selected check (opt-<hash>)
     * @param commandListOptions
     */
    #renderCommandList(checkValue, commandListOptions) {
        const container = document.getElementById(this.commandListContainerId);
        if (!container) {
            return;
        }

        const previousSelect = document.getElementById(this.commandListSelectId);
        if (previousSelect && typeof previousSelect.destroy === "function") {
            previousSelect.destroy();
        }
        container.replaceChildren();

        // read by #renderCodeElement() to shrink the code element while the picker is shown
        this.commandListVisible = commandListOptions.length > 0;
        container.classList.toggle("d-none", !this.commandListVisible);

        if (!this.commandListVisible) {
            return;
        }

        const selectElement = createElement("div", ["w-100"]);
        selectElement.setAttribute("id", this.commandListSelectId);
        // the selection is stored per check below, the generic element persistence must stay out of it
        selectElement.setAttribute("data-no-persist", "true");
        container.appendChild(selectElement);

        VirtualSelect.init({
            ele: `#${this.commandListSelectId}`,
            options: commandListOptions,
            search: true,
            placeholder: `Search through ${commandListOptions.length} commands...`,
            selectedValue: this.#resolveCommandListSelection(checkValue, commandListOptions).value
        });

        selectElement.addEventListener("change", () => {
            const selectedOption = commandListOptions.find(option => option.value === selectElement.value);
            if (!selectedOption) {
                return;
            }

            this.#renderCodeElement(selectedOption.customData.command);
            localStorage.setItem(this.#commandListStorageKey(checkValue), selectedOption.value);
        });
    }

    // --- CODE ELEMENT --- //

    /**
     * #renderCodeElement()
     *
     * Replaces the code element with one holding the given code.
     * @param code
     */
    #renderCodeElement(code) {
        const codeElementWrapper = document.getElementById(this.codeElementWrapperId);
        if (!codeElementWrapper) {
            return;
        }

        const height = this.commandListVisible
            ? CheckList.CODE_ELEMENT_HEIGHT - CheckList.COMMAND_LIST_PICKER_HEIGHT
            : CheckList.CODE_ELEMENT_HEIGHT;

        const codeElement = new CodeElement(this.codeElementId, this.language, code, true, 5).buildCodeElement();
        codeElement.classList.add("popup-corner-code-element");
        codeElement.style.cssText = `max-height: ${height}px; min-height: ${height}px; overflow-y: scroll; width: 100%;`;

        codeElementWrapper.replaceChildren(codeElement);
    }

    // --- EXPORT --- //

    /**
     * #buildExportButton()
     *
     * Builds the export button with a dropdown menu to copy the current chapter or download the
     * full checklist as Markdown.
     * @returns {HTMLElement}
     */
    #buildExportButton() {
        const wrapper = createElement("div", ["dropdown"]);
        wrapper.style.cssText = "cursor: pointer;";

        const exportButton = createElement("div", ["dropdown-toggle"]);
        exportButton.style.cssText = "cursor: pointer;";
        exportButton.setAttribute("data-bs-toggle", "dropdown");
        exportButton.setAttribute("data-bs-auto-close", "true");
        exportButton.setAttribute("title", `Export '${this.exportId}' checklist to Markdown`);

        const exportImage = createElement("img", []);
        exportImage.style.cssText = "transition: all 0.3s ease; width: 25px; height: 25px;";
        exportImage.src = "assets/icons/general/export.png";

        exportButton.addEventListener("mouseenter", () => {
            exportImage.src = "assets/icons/general/export-hover.png";
        });
        exportButton.addEventListener("mouseleave", () => {
            exportImage.src = "assets/icons/general/export.png";
        });

        // static markup only - nothing from the checklist content ends up in this innerHTML
        const icon = (name) => `<img src="assets/icons/general/${name}.png" alt="${name}" style="width: 16px; height: 16px; margin-right: 8px;" />`;

        const dropdownMenu = createElement("ul", ["dropdown-menu", "bg-code-3", "border-vscode-blue"]);
        dropdownMenu.innerHTML = `
        <li><h6 class="dropdown-header text-white-50">Copy current chapter</h6></li>
        <li><a class="dropdown-item text-white" href="#" data-scope="chapter" data-titles-only="false">${icon("export-full")}Complete chapter </a></li>
        <li><a class="dropdown-item text-white" href="#" data-scope="chapter" data-titles-only="true">${icon("export")}Titles only</a></li>
        <li><hr class="dropdown-divider border-secondary"></li>
        <li><h6 class="dropdown-header text-white-50">Export full checklist</h6></li>
        <li><a class="dropdown-item text-white" href="#" data-scope="all" data-titles-only="false">${icon("export-full")}Complete checklist</a></li>
        <li><a class="dropdown-item text-white" href="#" data-scope="all" data-titles-only="true">${icon("export")}Titles only</a></li>
    `;

        dropdownMenu.querySelectorAll("[data-scope]").forEach(item => {
            item.addEventListener("click", (event) => {
                event.preventDefault();
                const titlesOnly = item.dataset.titlesOnly === "true";
                const chapterOnly = item.dataset.scope === "chapter";
                const markdown = this.#generateMarkdown(titlesOnly, chapterOnly);

                if (chapterOnly) {
                    navigator.clipboard.writeText(markdown)
                        .then(() => createToast("Content has been copied successfully!", 3000))
                        .catch(() => createToast("Failed to copy the chapter to the clipboard!", 3000, "error"));
                } else {
                    this.#downloadMarkdown(markdown);
                }
            });
        });

        exportButton.appendChild(exportImage);
        wrapper.appendChild(exportButton);
        wrapper.appendChild(dropdownMenu);
        return wrapper;
    }

    /**
     * #generateMarkdown()
     *
     * Generates Markdown for the full checklist or only the chapter of the selected check, with or
     * without the code (and command_list commands) of every check.
     * @param titlesOnly
     * @param chapterOnly
     * @returns {string}
     */
    #generateMarkdown(titlesOnly = false, chapterOnly = false) {
        // markdown fences take the bare language name: language-bash -> bash
        const fenceLanguage = (this.language || "bash").replace(/^language-/, "");
        const codeBlock = (code) => `\`\`\`${fenceLanguage}\n${replacePentestParameters(code)}\n\`\`\`\n`;

        let markdown = "";
        let chapters = this.jsonChecklist.map((chapter, index) => ({chapter, index}));

        if (chapterOnly) {
            const selectedValue = document.getElementById(this.vsSelectId)?.value;
            const selected = chapters.find(({chapter}) =>
                chapter.checks.some(check => this.#checkValue(check) === selectedValue)
            );

            if (selected) {
                chapters = [selected];
            }
        } else {
            markdown += `# Security Checklist\n`;
            markdown += `*Generated: ${new Date().toLocaleString()}*\n\n`;
        }

        chapters.forEach(({chapter, index: chapterIndex}) => {
            markdown += `## ${chapter.chapter}\n\n`;

            chapter.checks.forEach((check, checkIndex) => {
                const checkboxSymbol = this.#isDone(this.#checkValue(check)) ? "- [x]" : "- [ ]";
                markdown += `${checkboxSymbol} **${chapterIndex + 1}.${checkIndex + 1}. ${check.title}**\n`;

                if (check.description) {
                    markdown += `${check.description}\n\n`;
                }

                if (!titlesOnly) {
                    if (check.code) {
                        markdown += codeBlock(check.code);
                    }

                    this.#buildCommandListOptions(check).forEach(option => {
                        markdown += `\n*${option.label}*\n`;
                        markdown += codeBlock(option.customData.command);
                    });
                }

                markdown += `\n`;
            });
        });

        return markdown;
    }

    /**
     * #downloadMarkdown()
     *
     * Downloads the Markdown as checklist-export-<exportId>.md
     * @param {string} content
     */
    #downloadMarkdown(content) {
        const url = URL.createObjectURL(new Blob([content], {type: "text/markdown"}));
        const link = document.createElement("a");
        link.download = `checklist-export-${this.exportId}.md`;
        link.href = url;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    }
}
