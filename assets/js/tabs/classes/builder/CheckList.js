// storage ids handed out so far, so a copy-pasted containerId is reported instead of silently
// sharing another checklist's stored state
const checkListIdsInUse = new Set();

class CheckList {
    constructor(jsonChecklist, containerId, exportId, title = "") {
        if (!containerId) {
            throw new Error("CheckList requires a containerId: it is the stable storage id");
        }

        this.jsonChecklist = jsonChecklist;
        this.containerId = containerId;
        this.exportId = exportId;
        this.title = title;

        // STABLE per-checklist id, derived from the container and deliberately NOT from the
        // checklist content. A content hash changed with every added check and every fixed typo,
        // and since these ids are also the local storage keys, that orphaned the stored state on
        // every content update and dropped the user back to the first check. The per-check 'done'
        // flag is keyed on the check title instead (#checkboxEventListener), which is why it does
        // survive a content edit - this mirrors that.
        this.checklistId = containerId;
        this.chapterCheckboxId = "checkbox-" + this.checklistId;
        this.vsSelectId = "vs-" + this.checklistId + "-vs-select";
        this.codeElementId = this.checklistId + "-code-element";
        this.firstCheckId = ""

        if (checkListIdsInUse.has(this.checklistId)) {
            console.error(`Duplicate CheckList containerId '${containerId}': two checklists would share stored state`);
        }
        checkListIdsInUse.add(this.checklistId);
    }

    /**
     * buildChecklist()
     *
     * build an entire checklist using an bootstrap accordion structure
     */
    buildChecklist(language) {
        // programming language
        this.language = language

        // container element that contains the select elements and code element
        let containerElement = document.getElementById(this.containerId)
        containerElement.style.cssText = "min-height: 100%; max-height:100%; overflow-x: scroll; overflow-x: hidden;";

        // Add export button at the top
        let headerAndExportButtonContainer = createElement('div', ['d-flex', 'justify-content-start', 'align-items-center', "mb-2", "gap-2"]);

        let header = createElement('p', ["mb-0"]);
        header.innerText = "Checklist" + (this.exportId ? ` - ${this.exportId}` : "");
        let exportButton = this.buildExportButton();

        // Remove margin from export button to align properly
        exportButton.style.cssText = 'cursor: pointer;';
        headerAndExportButtonContainer.appendChild(header);
        headerAndExportButtonContainer.appendChild(exportButton);
        containerElement.appendChild(headerAndExportButtonContainer);

        // init the select element with the chapters and checks
        let containerVsSelectAndCheckbox = createElement("div", ["d-flex", "align-items-center"]);
        let Checkcheckbox = this.#buildCheckbox(false);
        let vsSelectElement = this.#buildVsSelectElement()

        containerVsSelectAndCheckbox.appendChild(Checkcheckbox);
        containerVsSelectAndCheckbox.appendChild(vsSelectElement);

        const savedCheck = localStorage.getItem(vsSelectElement._id);

        // init the code element with a default text
        let containerCodeElement = this.#buildCodeElement('# Please select a check from the dropdown', false);

        // apply the pentest parameters to the default code element
        containerElement.appendChild(containerVsSelectAndCheckbox);
        VirtualSelect.init(vsSelectElement._vsConfig);

        // containerElement.appendChild(selectElement2WithCheckbox);
        containerElement.appendChild(containerCodeElement);

        // add the event listeners to the select elements
        this.#vsSelectElementEventListener(vsSelectElement._id)
        this.#pentestParametersEventListener(vsSelectElement._id)
        this.#checkboxEventListener(vsSelectElement._id);

        // Retrieve the latest check that was selected for the first chapter and set it as the current
        // check, falling back to the first check when there is nothing saved in localstorage yet.
        // Mirrors the value handed to VirtualSelect as selectedValue in #buildVsSelectElement().
        const activeCheck = savedCheck || this.firstCheckId;

        this.#getCheckCode(activeCheck);
        this.#buildCodeElement(this.currentCheckCode);

        // the checkbox is only updated on 'change' afterwards, so its initial state has to be
        // restored here - otherwise a completed check renders unchecked while the export still
        // reports it as done.
        this.#syncCheckboxToSelection(activeCheck);
    }

    /**
     * #buildVsSelectElementWithCheckbox()
     *
     * build the option select element for the chapters with a checkbox
     */
    #buildVsSelectElement() {
        let vsSelectElement = createElement("div", ["mb-1"]);
        let vsSelectElementId = this.vsSelectId;
        vsSelectElement.setAttribute("id", vsSelectElementId);

        let optGroup = [];
        for (let i = 0; i < this.jsonChecklist.length; i++) {
            let options = [];
            for (let j = 0; j < this.jsonChecklist[i].checks.length; j++) {
                options.push({
                    label: this.jsonChecklist[i].checks[j].title,
                    value: "opt-" + Hashing.hashMD5(JSON.stringify(this.jsonChecklist[i].checks[j].title)),
                    alias: this.jsonChecklist[i].checks[j].code,
                });

                // store the id of the first check to set it as the default selected value for the select element, if there is no value in localstorage yet
                if (this.firstCheckId === "" && this.jsonChecklist[i].checks[j].code) {
                    this.firstCheckId = "opt-" + Hashing.hashMD5(JSON.stringify(this.jsonChecklist[i].checks[j].title));
                }
            }

            optGroup.push({
                label: this.jsonChecklist[i].chapter,
                options: options
            });
        }

        // Store init config; call after DOM insertion
        vsSelectElement._vsConfig = {
            ele: `#${vsSelectElementId}`,
            options: optGroup,
            search: true,
            placeholder: 'Select a check...',
            selectedValue: localStorage.getItem(vsSelectElementId) || this.firstCheckId
        };

        // store the id of the select element in the element itself for later use in event listeners
        vsSelectElement._id = vsSelectElementId;

        // return the element without initializing it, as it needs to be initialized after being appended to the DOM
        return vsSelectElement
    }

    /**
     * #buildCheckbox()
     *
     * builds a bootstrap checkbox
     * @param id - the id of the checkbox
     * @param checked - whether the checkbox is checked or not
     * @returns {HTMLElement}  the checkbox element
     */
    #buildCheckbox() {
        const containerCheckbox = createElement('div', ['d-flex', 'align-items-center']);
        containerCheckbox.style.cssText = 'margin-left: 12px; margin-right: 15px; margin-bottom: 7px;';

        // create Bootstrap checkbox
        const checkbox = createElement('input', ['form-check-input', 'border-vscode-blue']);
        checkbox.type = 'checkbox';

        // enlarge safely while keeping layout intact
        checkbox.style.transform = 'scale(2.25)';
        checkbox.style.transformOrigin = 'center';
        checkbox.style.cursor = 'pointer';
        checkbox.style.boxShadow = 'none'; // removes Bootstrap's glow shadow

        checkbox.setAttribute('id', this.chapterCheckboxId);

        // The done state of a check is stored per check (#checkboxEventListener), keyed on the check
        // title - not per chapter. This element is only a view of that state, which
        // #syncCheckboxToSelection() restores. Without opting out, the generic element persistence
        // stored it under this chapter-wide id and then re-applied that selection-agnostic value on
        // top, so after a reopen every check in the chapter inherited the last-rendered tick.
        checkbox.setAttribute('data-no-persist', 'true');

        // one-time cleanup of the chapter-wide key earlier versions let the sweep write
        localStorage.removeItem(this.chapterCheckboxId);

        // alter border (Bootstrap uses custom vars, so we override them inline)
        containerCheckbox.appendChild(checkbox);
        return containerCheckbox;
    }

    /**
     * #syncCheckboxToSelection()
     *
     * Mirrors the stored 'done' state of the given check onto the chapter checkbox. Uses the same
     * key format as #checkboxEventListener() and #generateMarkdown().
     * @param selectedValue the currently selected check (opt-<hash>)
     */
    #syncCheckboxToSelection(selectedValue) {
        const checkbox = document.getElementById(this.chapterCheckboxId);
        if (!checkbox) {
            return;
        }

        checkbox.checked = localStorage.getItem("checkbox-" + Hashing.hashMD5(selectedValue)) === "true";
    }

    /**
     * #getCheckCode()
     *
     * Retrieves the code for the selected check based on its title.
     * @param selectedTitleCheckCode
     */
    #getCheckCode(selectedTitleCheckCode) {
        this.jsonChecklist.forEach((chapterObject => {
            chapterObject.checks.forEach((check) => {
                if (selectedTitleCheckCode === "opt-" + Hashing.hashMD5(JSON.stringify(check.title))) {
                    // update the code element with the selected check's code
                    this.currentCheckCode = check.code;
                }
            });
        }));
    }

    /**
     * #buildCodeElement()
     *
     * Builds the code element for the selected check.
     * @param code
     * @param replace - whether to replace the existing code element or return a new one (default: true)
     * @returns {HTMLElement}
     */
    #buildCodeElement(code, replace = true) {
        // Create a new code element with the same properties as the old one
        let codeElement = new CodeElement(this.codeElementId, this.language, code, true, 5).buildCodeElement(false);
        codeElement.style.cssText = "max-height: 363px; min-height: 363px; overflow-y: scroll; width: 100%; ";

        let codeElementContainer = createElement("div", ["mt-1"]);
        codeElementContainer.setAttribute("id", this.codeElementId + "-container");
        codeElementContainer.appendChild(codeElement);

        if (replace) {
            document.getElementById(this.codeElementId + "-container").remove()
            document.getElementById(this.containerId).appendChild(codeElementContainer);
        } else {
            return codeElementContainer;
        }
    }

    /**
     * #pentestParametersEventListener()
     *
     * if the pentest parameters get changed, update the code element with the new parameters
     */
    #pentestParametersEventListener(id) {
        document.getElementById(pentestParameterUpdateButtonId).addEventListener("click", () => {
            dispatchChangeEvent(document.getElementById(id));
        })
    }

    /**
     * vsSelectElementEventListener()
     *
     * if the pentest parameters get changed, update the code element with the new parameters
     */
    #vsSelectElementEventListener(vsSelectId) {
        document.getElementById(vsSelectId).addEventListener("change", () => {
            // retrieve the correct code that is associated with the selected check and update the code element with it
            let selectedValue = document.getElementById(vsSelectId).value;
            this.#getCheckCode(selectedValue)

            // update the checkbox state based on the localstorage value for the selected check
            this.#syncCheckboxToSelection(selectedValue);

            // update the code element with the new code
            this.#buildCodeElement(this.currentCheckCode);

            // set the localstorage
            localStorage.setItem(vsSelectId, selectedValue);
        })
    }

    /**
     * #checkboxEventListener()
     *
     * Adds an event listener to the chapter checkbox that saves its state in localStorage based on the currently selected check in the vsSelect element.
     * The checkbox state is saved with a key that combines "checkbox-" and the MD5 hash of the selected check's value.
     * @param vsSelectId
     */
    #checkboxEventListener(vsSelectId) {
        document.getElementById(this.chapterCheckboxId).addEventListener("change", (event) => {
            let vsSelectValue = document.getElementById(vsSelectId).value;
            let checked = event.target.checked;

            // if the checkbox is checked, save its value to localstorage, otherwise remove it.
            if (checked) {
                localStorage.setItem("checkbox-" + Hashing.hashMD5(vsSelectValue), "true");
            } else {
                localStorage.removeItem("checkbox-" + Hashing.hashMD5(vsSelectValue));
            }
        });
    }

    // --- EXPORT --- //

    /**
     * buildExportButton()
     *
     * builds the export button with a dropdown menu to export the checklist in different formats
     * @returns {HTMLElement}
     */
    buildExportButton() {
        const wrapper = createElement('div', ['dropdown']);

        const exportButton = createElement('div', ['dropdown-toggle']);
        exportButton.style.cssText = 'cursor: pointer;';
        exportButton.setAttribute('data-bs-toggle', 'dropdown');
        exportButton.setAttribute('data-bs-auto-close', 'true');
        exportButton.setAttribute('title', `Export '${this.exportId}' checklist to Markdown`);

        const exportImage = createElement('img', []);
        exportImage.style.cssText = 'transition: all 0.3s ease; width: 25px; height: 25px;';
        exportImage.src = 'assets/icons/general/export.png';

        exportButton.addEventListener('mouseenter', () => {
            exportImage.src = 'assets/icons/general/export-hover.png';
        });

        exportButton.addEventListener('mouseleave', () => {
            exportImage.src = 'assets/icons/general/export.png';
        });

        const icon = (name) => `<img src="assets/icons/general/${name}.png" alt="${name}" style="width: 16px; height: 16px; margin-right: 8px;" />`;

        const dropdownMenu = createElement('ul', ['dropdown-menu', 'bg-code-3', 'border-vscode-blue']);
        dropdownMenu.innerHTML = `
        <li><h6 class="dropdown-header text-white-50">Copy current chapter</h6></li>
        <li><a class="dropdown-item text-white" href="#" data-scope="chapter" data-titles-only="false">${icon('export-full')}Complete chapter </a></li>
        <li><a class="dropdown-item text-white" href="#" data-scope="chapter" data-titles-only="true">${icon('export')}Titles only</a></li>
        <li><hr class="dropdown-divider border-secondary"></li>
        <li><h6 class="dropdown-header text-white-50">Export full checklist</h6></li>
        <li><a class="dropdown-item text-white" href="#" data-scope="all" data-titles-only="false">${icon('export-full')}Complete checklist</a></li>
        <li><a class="dropdown-item text-white" href="#" data-scope="all" data-titles-only="true">${icon('export')}Titles only</a></li>
    `;

        dropdownMenu.querySelectorAll('[data-scope]').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const titlesOnly = item.dataset.titlesOnly === 'true';
                const chapterOnly = item.dataset.scope === 'chapter';
                const markdown = this.#generateMarkdown(titlesOnly, chapterOnly);

                if (chapterOnly) {
                    navigator.clipboard.writeText(markdown);
                    createToast('Content has been copied successfully!', 3000);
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
     * Generates markdown content based on the checklist data. It can generate either the full checklist or just the titles, and can also be limited to the currently selected chapter.
     * @param titlesOnly
     * @param chapterOnly
     * @returns {string}
     */
    #generateMarkdown(titlesOnly = false, chapterOnly = false) {
        let markdown = '';

        // determine which chapters to include
        let chapters;
        if (chapterOnly) {
            const vsSelectId = this.vsSelectId;
            const selectedValue = document.getElementById(vsSelectId)?.value;

            const selectedIndex = this.jsonChecklist.findIndex(chapter =>
                chapter.checks.some(check =>
                    "opt-" + Hashing.hashMD5(JSON.stringify(check.title)) === selectedValue
                )
            );

            chapters = selectedIndex !== -1
                ? [{data: this.jsonChecklist[selectedIndex], index: selectedIndex}]
                : this.jsonChecklist.map((ch, i) => ({data: ch, index: i}));
        } else {
            chapters = this.jsonChecklist.map((ch, i) => ({data: ch, index: i}));
            markdown += `# Security Checklist\n`;
            markdown += `*Generated: ${new Date().toLocaleString()}*\n\n`;
        }

        chapters.forEach(({data: chapterObject, index: chapterIndex}) => {
            markdown += `## ${chapterObject.chapter}\n\n`;

            chapterObject.checks.forEach((check, checkIndex) => {
                // use the same key format as #checkboxEventListener
                const checkValue = "opt-" + Hashing.hashMD5(JSON.stringify(check.title));
                const isChecked = localStorage.getItem("checkbox-" + Hashing.hashMD5(checkValue)) === "true";
                const checkboxSymbol = isChecked ? '- [x]' : '- [ ]';

                markdown += `${checkboxSymbol} **${chapterIndex + 1}.${checkIndex + 1}. ${check.title}**\n`;

                if (check.description) {
                    markdown += `${check.description}\n\n`;
                }

                if (check.code && !titlesOnly) {
                    markdown += `\`\`\`${this.language || 'bash'}\n`;
                    check.code.split('\n').forEach(line => {
                        markdown += replacePentestParameters(`${line}\n`);
                    });
                    markdown += `\`\`\`\n`;
                }

                markdown += `\n`;
            });
        });

        return markdown;
    }

    /**
     * #downloadMarkdown()
     *
     * Downloads the markdown content as a file
     * @param {string} content - the markdown content to download
     */
    #downloadMarkdown(content) {
        const blob = new Blob([content], {type: 'text/markdown'});
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        // Generate filename with timestamp
        link.download = `checklist-export-${this.exportId}.md`;
        link.href = url;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        // Clean up the URL object
        URL.revokeObjectURL(url);
    }

    // --- EXPORT --- //
}

