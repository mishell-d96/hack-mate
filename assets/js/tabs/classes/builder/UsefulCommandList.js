class UsefulCommandList {
    constructor(jsonUsefulCommandList, containerId) {
        this.jsonUsefulCommandList = jsonUsefulCommandList;
        this.containerId = containerId;
    }

    /**
     * buildUsefulCommandList()
     *
     * build an entire UsefulCommandList using an bootstrap accordion structure
     */
    buildUsefulCommandList(linuxVsWindows = false, type = false) {
        let containerElement = document.getElementById(this.containerId)
        containerElement.classList.add("accordion");

        // loop through the UsefulCommandList for the number of chapters
        for (let i = 0; i < this.jsonUsefulCommandList.length; i++) {
            const chapter = this.jsonUsefulCommandList[i].chapter;
            // STABLE per-chapter id, derived from the container and the chapter title and
            // deliberately NOT from the chapter CONTENT. These ids end up as the accordion item id,
            // which is what the open-chapter position is stored under - a content hash moved them
            // on every added command and silently orphaned that position. Hashed rather than
            // slugged because chapter titles contain spaces and punctuation that are not safe in
            // an '#id' selector or in data-bs-target.
            const hashedChapter = Hashing.hashMD5(`${this.containerId}|${chapter}`);

            // accordion item is build here
            let UsefulCommandListChapter = this.#buildUsefulCommandListChapter(hashedChapter, chapter, this.jsonUsefulCommandList[i].chapter_commands.length)
            let UsefulCommandListContent = null

            // if it is a linux vs a windows equivalent, write it in the 'if', otherwise pass it to the else
            if (linuxVsWindows) {
                UsefulCommandListContent = this.#buildUsefulCommandListContentLinuxVsWindows(hashedChapter, chapter, this.jsonUsefulCommandList[i].chapter_commands)
            } else {
                UsefulCommandListContent = this.#buildUsefulCommandListContent(hashedChapter, chapter, this.jsonUsefulCommandList[i].chapter_commands, type)
            }

            // append the accordion item to the accordion container
            containerElement.appendChild(UsefulCommandListChapter);
            containerElement.appendChild(UsefulCommandListContent);
        }

        return containerElement
    }

    #buildUsefulCommandListChapter(hashedChapter, chapter, commandCount) {
        // accordion item container
        let accordionItem = createElement("div", ["accordion-item", "border-vscode-blue", "rounded"]);
        accordionItem.style.cssText = "margin-top: 1px;"

        // header of the accordion item
        let accordionHeader = createElement("h2", ["accordion-header", "rounded"]);
        accordionHeader.setAttribute("id", `heading-${hashedChapter}`);

        // button to click on
        let accordionButton = createElement("button", ["accordion-button", "collapsed", "btn-outline-custom", "rounded", "d-flex", "justify-content-between"]);
        accordionButton.setAttribute("type", "button");
        accordionButton.setAttribute("data-bs-toggle", "collapse");
        accordionButton.setAttribute("data-bs-target", `#collapse-${hashedChapter}`);
        accordionButton.setAttribute("aria-expanded", "false");
        accordionButton.setAttribute("aria-controls", `collapse-${hashedChapter}`);
        accordionButton.style.cssText = "max-height: 36.6px; outline: none;";

        // chapter title (left)
        let titleSpan = createElement("span", ["w-100"]);
        titleSpan.innerText = chapter;

        // command count badge (right)
        let badgeContainer = createElement("div", ["w-50", "d-flex", "justify-content-end", "align-items-center"]);
        let badgeNumber = createElement("span", []);
        badgeNumber.innerText = commandCount;
        badgeNumber.style.cssText = "font-weight: bold; font-size: 0.9em; color: rgba(255,255,255,0.5);";
        let badgeText = createElement("span", []);
        badgeText.innerText = "\u00A0items";
        badgeText.style.cssText = "font-size: 0.8em; color: rgba(255,255,255,0.25);";
        badgeContainer.style.cssText = "margin-right: 10px;";
        badgeContainer.appendChild(badgeNumber);
        badgeContainer.appendChild(badgeText);

        accordionButton.appendChild(titleSpan);
        accordionButton.appendChild(badgeContainer);

        // append the button to the header
        accordionHeader.appendChild(accordionButton);
        accordionItem.appendChild(accordionHeader);

        // return the accordion header
        return accordionItem
    }

    // variation 1
    #buildUsefulCommandListContent(hashedChapter, chapter, chapterCommands, type) {
        let accordionCollapse = createElement("div", ["accordion-collapse", "collapse"]);
        accordionCollapse.setAttribute("id", `collapse-${hashedChapter}`);
        accordionCollapse.setAttribute("aria-labelledby", `heading-${hashedChapter}`);
        accordionCollapse.setAttribute("data-bs-parent", `#${this.containerId}`);

        let accordionBody = createElement("div", ["accordion-body"]);
        let listSearch = createElement("input", ["form-control", "bg-code-4", "border-vscode-blue", "text-white"])
        listSearch.type = "text"
        listSearch.placeholder = "Search command..."
        listSearch.setAttribute("id", `input-search-${hashedChapter}`)

        let listHeaders = createElement("div", ["d-flex", "justify-content-between", "mt-2", "mb-2"])
        let listHeader1 = createElement("span", ["font-weight-bold", "w-100", "me-1"]);
        listHeader1.innerHTML = "<strong>Command</strong>"
        listHeaders.appendChild(listHeader1)

        let ul = createElement("ul", ["border"]);
        ul.setAttribute("id", `table-search-${hashedChapter}`);

        // Apply styles to remove indentation
        ul.style.cssText = `
            list-style-position: inside;
            padding-left: 0;
            margin-left: 0;
            border: none !important;
        `;

        for (let i = 0; i < chapterCommands.length; i++) {
            ul.appendChild(this.#buildUsefulCommandElement(chapterCommands[i], hashedChapter, i + 1, type));
        }

        accordionBody.appendChild(listSearch)
        accordionBody.appendChild(listHeaders)
        accordionBody.appendChild(ul)
        accordionCollapse.appendChild(accordionBody);

        searchList(`input-search-${hashedChapter}`, `table-search-${hashedChapter}`)

        return accordionCollapse
    }

    // variation 2
    #buildUsefulCommandListContentLinuxVsWindows(hashedChapter, chapter, chapterCommands) {
        let accordionCollapse = createElement("div", ["accordion-collapse", "collapse"]);
        accordionCollapse.setAttribute("id", `collapse-${hashedChapter}`);
        accordionCollapse.setAttribute("aria-labelledby", `heading-${hashedChapter}`);
        accordionCollapse.setAttribute("data-bs-parent", `#${this.containerId}`);

        let accordionBody = createElement("div", ["accordion-body"]);
        let listSearch = createElement("input", ["form-control", "bg-code-4", "border-vscode-blue", "text-white"])
        listSearch.type = "text"
        listSearch.placeholder = "Search command..."
        listSearch.setAttribute("id", `input-search-${hashedChapter}`)

        let listHeaders = createElement("div", ["d-flex", "justify-content-between", "mt-2", "mb-2"])
        let listHeader1 = createElement("span", ["font-weight-bold", "w-50", "me-1"]);
        listHeader1.innerHTML = "<strong>Linux command</strong>"
        let listHeader2 = createElement("span", ["font-weight-bold", "w-50", "ms-1"]);
        listHeader2.innerHTML = "<strong>Windows equivalent</strong>"
        listHeaders.appendChild(listHeader1)
        listHeaders.appendChild(listHeader2)

        let ul = createElement("ul", ["border"]);
        ul.setAttribute("id", `table-search-${hashedChapter}`);

        // Apply styles to remove indentation
        ul.style.cssText = `
            list-style-position: inside;
            padding-left: 0;
            margin-left: 0;
            border: none !important;
        `;

        for (let i = 0; i < chapterCommands.length; i++) {
            ul.appendChild(this.#buildUsefulCommandElementLinuxVsWindows(chapterCommands[i], hashedChapter, i + 1));
        }

        accordionBody.appendChild(listSearch)
        accordionBody.appendChild(listHeaders)
        accordionBody.appendChild(ul)
        accordionCollapse.appendChild(accordionBody);

        searchList(`input-search-${hashedChapter}`, `table-search-${hashedChapter}`)

        return accordionCollapse
    }

    // variation 1
    #buildUsefulCommandElement(usefulChapterCommand, hashedChapter, index, type) {
        // Create the list item element
        let li = createElement("li", ["p-0", "m-0"]);
        li.style.cssText = "width: 100%;";

        let commandContainerDiv = createElement("div", ["d-flex", "justify-content-between"])

        // Create containers for Linux and Windows commands
        let commandContainer = createElement("div", ["pb-1"]);
        commandContainer.style.cssText = "width: 100%;height:100%;"

        // Build the code element (small)
        let codeElement = new CodeElement(
            `code-element-${hashedChapter}-${index}`,
            usefulChapterCommand.language,
            usefulChapterCommand.command,
            false
        ).buildCodeElement()

        codeElement.querySelector("code").style.cssText = "overflow-x: scroll; overflow-y: scroll;";

        // A command_list takes priority over command_variation: when one is present the modal shows
        // a searchable picker with the selected command underneath it, otherwise it keeps showing
        // the single command_variation block.
        let commandListOptions = UsefulCommandList.buildCommandListOptions(usefulChapterCommand.command_list);
        let modalBodyContent = null;

        if (commandListOptions.length > 0) {
            modalBodyContent = this.#buildCommandListModalBody(usefulChapterCommand, hashedChapter, index, commandListOptions);
        } else {
            // Build the large code element (if needed)
            let codeClassLarge = new CodeElement(
                `large-code-element-${hashedChapter}-${index}`,
                usefulChapterCommand.language,
                usefulChapterCommand.command_variation
            );
            modalBodyContent = codeClassLarge.buildCodeElement(false);
            codeClassLarge.applyCustomEventListener()
        }

        let codeElementModal = new Modal(`useful-command-modal-${hashedChapter}-${index}`, 'assets/icons/navbar/tab-5-checklist-assistant/general/code.png', 'assets/icons/navbar/tab-5-checklist-assistant/general/code-hover.png', 25, 25, `${usefulChapterCommand.explanation}`, `${usefulChapterCommand.title}`).buildModal(modalBodyContent);
        codeElementModal.classList.add("me-1")
        codeElementModal.classList.add("mt-1")

        // VirtualSelect.init() needs its element to be in the document and buildModal() is what puts
        // the modal body there, so the picker can only be wired up once the modal has been built.
        if (commandListOptions.length > 0) {
            this.#initCommandListSelect(usefulChapterCommand, hashedChapter, index, commandListOptions);
        }

        // add basic command + modalId to the search array
        this.appendTousefullCommandsSearchList({
            "command": usefulChapterCommand.command,
            "modalId": `useful-command-modal-${hashedChapter}-${index}`,
            "type": type
        })

        // Append code elements to their respective containers
        commandContainer.appendChild(codeElement);
        codeElement.appendChild(codeElementModal)

        commandContainerDiv.appendChild(commandContainer)

        // Append the command containers to the list item
        li.appendChild(commandContainer);

        // Return the list item element
        return li;
    }

    // --- COMMAND LIST PICKER --- //

    /**
     * buildCommandListOptions()
     *
     * Turns the command_list of a single useful command into VirtualSelect options.
     *
     * The option value is derived from the entry itself and NOT from its position, so a stored
     * selection survives a command being inserted above it.
     *
     * The label is the description prefixed with its roman numeral (I. II. III. ...). The numbering
     * is based on the options that are actually built, so a skipped (empty) entry never leaves a gap
     * in it, and it is NOT part of the value - a stored selection survives a renumbering.
     *
     * The description is all a row shows. The command is handed over as the
     * ALIAS: virtual-select reads the alias in its search filter only and never renders it, so the
     * command is searchable without cluttering the dropbox with it.
     *
     * @param commandList the command_list of a useful command, may be absent
     * @returns {Array} the options, empty when there is no usable command_list
     */
    static buildCommandListOptions(commandList) {
        if (!Array.isArray(commandList)) {
            return [];
        }

        const options = [];
        const usedValues = new Set();

        commandList.forEach((commandListEntry, entryIndex) => {
            if (!commandListEntry || !commandListEntry.command) {
                return;
            }

            const command = commandListEntry.command;
            const description = commandListEntry.description || command;

            // two entries may legitimately hold the same command and description, so the position is
            // only mixed in when it is actually needed to keep the value unique
            let value = `command-option-${Hashing.hashMD5(`${description}|${command}`)}`;
            if (usedValues.has(value)) {
                value = `${value}-${entryIndex}`;
            }
            usedValues.add(value);

            options.push({
                label: `${toRomanNumeral(options.length + 1)}. ${description}`,
                value: value,
                alias: command,
                // the alias is lowercased by virtual-select, so the command is carried here as well
                // to have the original back when it is rendered into the code element
                customData: {
                    command: command
                }
            });
        });

        return options;
    }

    /**
     * commandListSelectId()
     *
     * Single source of the picker id, so the builder and the event listeners cannot drift apart.
     *
     * @param hashedChapter the hashed chapter the command belongs to
     * @param index the position of the command within that chapter
     * @returns {string}
     */
    static commandListSelectId(hashedChapter, index) {
        return `useful-command-select-${hashedChapter}-${index}`;
    }

    /**
     * #buildCommandListModalBody()
     *
     * Builds the modal body for a command that has a command_list: the picker on top, the selected
     * command below it.
     *
     * @param usefulChapterCommand the useful command being rendered
     * @param hashedChapter the hashed chapter the command belongs to
     * @param index the position of the command within that chapter
     * @param commandListOptions the options built from its command_list
     * @returns {HTMLElement}
     */
    #buildCommandListModalBody(usefulChapterCommand, hashedChapter, index, commandListOptions) {
        const selectId = UsefulCommandList.commandListSelectId(hashedChapter, index);

        let modalBody = createElement("div", ["d-flex", "flex-column"]);
        modalBody.style.cssText = "height: 100%;";

        let selectContainer = createElement("div", ["mb-2", "w-100", "border-vscode-blue", "rounded"]);
        selectContainer.setAttribute("id", selectId);

        // The code element is replaced on every selection, so the sizing lives on this wrapper
        // instead of on the code element itself - a rebuild would drop it otherwise.
        let codeElementWrapper = createElement("div", ["flex-grow-1"]);
        codeElementWrapper.style.cssText = "min-height: 0; overflow: auto;";
        codeElementWrapper.appendChild(this.#buildCommandListCodeElement(
            usefulChapterCommand,
            hashedChapter,
            index,
            this.#resolveCommandListSelection(selectId, commandListOptions).customData.command
        ));

        modalBody.appendChild(selectContainer);
        modalBody.appendChild(codeElementWrapper);

        return modalBody;
    }

    /**
     * #initCommandListSelect()
     *
     * Initialises the picker and keeps the code element in sync with it. Must run after the modal
     * has been appended to the document.
     *
     * @param usefulChapterCommand the useful command being rendered
     * @param hashedChapter the hashed chapter the command belongs to
     * @param index the position of the command within that chapter
     * @param commandListOptions the options built from its command_list
     */
    #initCommandListSelect(usefulChapterCommand, hashedChapter, index, commandListOptions) {
        const selectId = UsefulCommandList.commandListSelectId(hashedChapter, index);
        const selectElement = document.getElementById(selectId);

        if (!selectElement) {
            return;
        }

        VirtualSelect.init({
            ele: `#${selectId}`,
            options: commandListOptions,
            search: true,
            additionalClasses: 'rounded',
            // no labelRenderer on purpose: the rows render the plain description, and the command
            // reaches the search through the alias only - virtual-select reads the alias in its
            // search filter and never writes it into the markup
            placeholder: `Search through ${commandListOptions.length} commands...`,
            selectedValue: this.#resolveCommandListSelection(selectId, commandListOptions).value
        });

        selectElement.addEventListener("change", () => {
            const selectedOption = this.#findCommandListOption(commandListOptions, selectElement.value);

            this.#renderCommandListCodeElement(usefulChapterCommand, hashedChapter, index, selectedOption.customData.command);

            // the picker owns this key, so it is written here instead of through the generic element
            // persistence - and only while the user has persistence switched on
            if (isPersistDataEnabled()) {
                localStorage.setItem(selectId, selectedOption.value);
            }
        });

        // Re-render the selected command whenever the pentest parameters are applied.
        // CodeElement.applyCustomEventListener() cannot be used for this: it rebuilds the element
        // from the command it was constructed with, which is not the one currently selected.
        const applyButton = document.getElementById(pentestParameterUpdateButtonId);
        if (applyButton) {
            applyButton.addEventListener("click", () => {
                dispatchChangeEvent(selectElement);
            });
        }
    }

    /**
     * #resolveCommandListSelection()
     *
     * Resolves which command_list entry the picker starts on: the stored one when it still exists,
     * the first one otherwise.
     *
     * @param selectId the id of the picker
     * @param commandListOptions the options built from the command_list
     * @returns {Object} the selected option
     */
    #resolveCommandListSelection(selectId, commandListOptions) {
        const storedValue = isPersistDataEnabled() ? localStorage.getItem(selectId) : null;

        return this.#findCommandListOption(commandListOptions, storedValue);
    }

    /**
     * #findCommandListOption()
     *
     * Looks an option up by value and falls back to the first one, so a value that no longer exists
     * - a renamed or removed command_list entry - can never leave the modal without a command.
     *
     * @param commandListOptions the options built from the command_list
     * @param value the value to look up
     * @returns {Object} the matching option, or the first one
     */
    #findCommandListOption(commandListOptions, value) {
        return commandListOptions.find(option => option.value === value) || commandListOptions[0];
    }

    /**
     * #buildCommandListCodeElement()
     *
     * Builds the code element that shows the selected command. Reuses the id the plain
     * command_variation block would have had, so both variations of the modal look identical.
     *
     * @param usefulChapterCommand the useful command being rendered
     * @param hashedChapter the hashed chapter the command belongs to
     * @param index the position of the command within that chapter
     * @param command the command to show
     * @returns {HTMLElement}
     */
    #buildCommandListCodeElement(usefulChapterCommand, hashedChapter, index, command) {
        return new CodeElement(
            `large-code-element-${hashedChapter}-${index}`,
            usefulChapterCommand.language,
            command
        ).buildCodeElement(false);
    }

    /**
     * #renderCommandListCodeElement()
     *
     * Replaces the code element in the modal with one holding the given command.
     *
     * @param usefulChapterCommand the useful command being rendered
     * @param hashedChapter the hashed chapter the command belongs to
     * @param index the position of the command within that chapter
     * @param command the command to show
     */
    #renderCommandListCodeElement(usefulChapterCommand, hashedChapter, index, command) {
        const codeElementContainer = document.getElementById(`large-code-element-${hashedChapter}-${index}-container`);

        if (!codeElementContainer) {
            return;
        }

        codeElementContainer.replaceWith(this.#buildCommandListCodeElement(usefulChapterCommand, hashedChapter, index, command));
    }

    // variation 2
    #buildUsefulCommandElementLinuxVsWindows(usefulChapterCommand, hashedChapter, index) {

        // Create the list item element
        let li = createElement("li", ["p-0", "m-0"]);
        li.style.cssText = "width: 100%;";

        let commandContainer = createElement("div", ["d-flex", "justify-content-between"])

        // Create containers for Linux and Windows commands
        let linuxCommandContainer = createElement("div", ["pb-1"]);
        let windowsCommandContainer = createElement("div", ["pb-1"]);
        linuxCommandContainer.style.cssText = "width: 50%;"
        windowsCommandContainer.style.cssText = "width: 50%;"

        // Build the Linux code element
        let codeElementLinux = new CodeElement(
            `linux-code-element-${hashedChapter}-${index}`,
            usefulChapterCommand.linux_command_language,
            usefulChapterCommand.linux_basic_command,
            false
        ).buildCodeElement();

        codeElementLinux.querySelector("code").style.cssText = "overflow-x: scroll; overflow-y: scroll;";

        // Build the Windows code element
        let codeElementWindows = new CodeElement(
            `windows-code-element-${hashedChapter}-${index}`,
            usefulChapterCommand.windows_command_language,
            usefulChapterCommand.windows_basic_command,
            false
        ).buildCodeElement();

        codeElementWindows.querySelector("code").style.cssText = "overflow-x: scroll; overflow-y: scroll;";

        // Build the large Linux code element (if needed)
        let codeClassLinuxLarge = new CodeElement(
            `linux-large-code-element-${hashedChapter}-${index}`,
            usefulChapterCommand.linux_command_language,
            usefulChapterCommand.linux_variations_command
        )
        let codeElementLinuxLarge = codeClassLinuxLarge.buildCodeElement(false);
        codeClassLinuxLarge.applyCustomEventListener()

        let codeElementLinuxModal = new Modal(`useful-command-modal-${hashedChapter}-${index}-linux`, 'assets/icons/navbar/tab-5-checklist-assistant/general/code.png', 'assets/icons/navbar/tab-5-checklist-assistant/general/code-hover.png', 25, 25, `${usefulChapterCommand.linux_basic_command} - ${usefulChapterCommand.title}`).buildModal(codeElementLinuxLarge);
        codeElementLinuxModal.classList.add("me-1")
        codeElementLinuxModal.classList.add("mt-1")

        // Build the large Windows code element (if needed)
        let codeClassWindowsLarge = new CodeElement(
            `windows-large-code-element-${hashedChapter}-${index}`,
            usefulChapterCommand.windows_command_language,
            usefulChapterCommand.windows_variations_command
        )
        let codeElementWindowsLarge = codeClassWindowsLarge.buildCodeElement(false);
        codeClassWindowsLarge.applyCustomEventListener()

        let codeElementWindowsModal = new Modal(`useful-command-modal-${hashedChapter}-${index}-windows`, 'assets/icons/navbar/tab-5-checklist-assistant/general/code.png', 'assets/icons/navbar/tab-5-checklist-assistant/general/code-hover.png', 25, 25, `${usefulChapterCommand.windows_basic_command} - ${usefulChapterCommand.title}`).buildModal(codeElementWindowsLarge);
        codeElementWindowsModal.classList.add("me-1")
        codeElementWindowsModal.classList.add("mt-1")

        // add linux + windows basic command + modalId to the search array
        this.appendTousefullCommandsSearchList({
            "command": usefulChapterCommand.linux_basic_command,
            "modalId": `useful-command-modal-${hashedChapter}-${index}-linux`,
            "type": "linux"
        })
        this.appendTousefullCommandsSearchList({
            "command": usefulChapterCommand.windows_basic_command,
            "modalId": `useful-command-modal-${hashedChapter}-${index}-windows`,
            "type": "windows"
        })

        // Append code elements to their respective containers
        linuxCommandContainer.appendChild(codeElementLinux);
        codeElementLinux.appendChild(codeElementLinuxModal)

        windowsCommandContainer.appendChild(codeElementWindows);
        codeElementWindows.appendChild(codeElementWindowsModal);

        commandContainer.appendChild(linuxCommandContainer)
        commandContainer.appendChild(windowsCommandContainer)

        // Append the command containers to the list item
        li.appendChild(commandContainer);

        // Return the list item element
        return li;
    }

    /**
     * appendTousefullCommandsSearchList()
     *
     * append a command object to the usefullCommandsSearchList array, this consist out of the folluwing structure:
     *
     * { "command": "<command>", "modalId": "<modalId>" }
     *
     * @param commandObject
     */
    appendTousefullCommandsSearchList(commandObject) {
        usefullCommandsSearchList.push(commandObject)
    }
}
