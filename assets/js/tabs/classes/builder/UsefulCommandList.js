class UsefulCommandList {
    static MODAL_ICON = "assets/icons/navbar/tab-5-checklist-assistant/general/code.png";
    static MODAL_ICON_HOVER = "assets/icons/navbar/tab-5-checklist-assistant/general/code-hover.png";

    constructor(jsonUsefulCommandList, containerId) {
        this.jsonUsefulCommandList = jsonUsefulCommandList;
        this.containerId = containerId;
    }

    /**
     * buildUsefulCommandList()
     *
     * build an entire UsefulCommandList using a bootstrap accordion structure
     *
     * @param linuxVsWindows true to render every command as a linux command with its windows equivalent
     * @param type the type the commands are listed under in the useful commands search
     */
    buildUsefulCommandList(linuxVsWindows = false, type = false) {
        const containerElement = document.getElementById(this.containerId);
        containerElement.classList.add("accordion");

        for (const {chapter, chapter_commands: chapterCommands} of this.jsonUsefulCommandList) {
            // STABLE per-chapter id, derived from the container and the chapter title and
            // deliberately NOT from the chapter CONTENT. These ids end up as the accordion item id,
            // which is what the open-chapter position is stored under - a content hash moved them
            // on every added command and silently orphaned that position. Hashed rather than
            // slugged because chapter titles contain spaces and punctuation that are not safe in
            // an '#id' selector or in data-bs-target.
            const hashedChapter = Hashing.hashMD5(`${this.containerId}|${chapter}`);

            const items = chapterCommands.map((command, i) => linuxVsWindows
                ? this.#buildLinuxVsWindowsItem(command, hashedChapter, i + 1)
                : this.#buildCommandItem(command, hashedChapter, i + 1, type));

            const columnLabels = linuxVsWindows ? ["Linux command", "Windows equivalent"] : ["Command"];

            containerElement.appendChild(this.#buildChapterHeader(hashedChapter, chapter, chapterCommands.length));
            containerElement.appendChild(this.#buildChapterBody(hashedChapter, columnLabels, items));
        }

        return containerElement;
    }

    // --- ACCORDION --- //

    /**
     * #buildChapterHeader()
     *
     * The accordion item of a chapter: its title on the left and the number of commands on the right.
     */
    #buildChapterHeader(hashedChapter, chapter, commandCount) {
        const accordionItem = createElement("div", ["accordion-item", "border-vscode-blue", "rounded"]);
        accordionItem.style.cssText = "margin-top: 1px;";

        const accordionHeader = createElement("h2", ["accordion-header", "rounded"]);
        accordionHeader.setAttribute("id", `heading-${hashedChapter}`);

        const accordionButton = createElement("button", ["accordion-button", "collapsed", "btn-outline-custom", "rounded", "d-flex", "justify-content-between"]);
        accordionButton.setAttribute("type", "button");
        accordionButton.setAttribute("data-bs-toggle", "collapse");
        accordionButton.setAttribute("data-bs-target", `#collapse-${hashedChapter}`);
        accordionButton.setAttribute("aria-expanded", "false");
        accordionButton.setAttribute("aria-controls", `collapse-${hashedChapter}`);
        accordionButton.style.cssText = "max-height: 36.6px; outline: none;";

        const titleSpan = createElement("span", ["w-100"]);
        titleSpan.innerText = chapter;

        const badgeContainer = createElement("div", ["w-50", "d-flex", "justify-content-end", "align-items-center"]);
        badgeContainer.style.cssText = "margin-right: 10px;";
        const badgeNumber = createElement("span", []);
        badgeNumber.innerText = commandCount;
        badgeNumber.style.cssText = "font-weight: bold; font-size: 0.9em; color: rgba(255,255,255,0.5);";
        const badgeText = createElement("span", []);
        badgeText.innerText = "items";
        badgeText.style.cssText = "font-size: 0.8em; color: rgba(255,255,255,0.25); margin-left: 3px;;";
        badgeContainer.appendChild(badgeNumber);
        badgeContainer.appendChild(badgeText);

        accordionButton.appendChild(titleSpan);
        accordionButton.appendChild(badgeContainer);
        accordionHeader.appendChild(accordionButton);
        accordionItem.appendChild(accordionHeader);

        return accordionItem;
    }

    /**
     * #buildChapterBody()
     *
     * The collapsible body of a chapter: a search field, the column labels and the list of commands.
     *
     * @param hashedChapter the hashed chapter
     * @param columnLabels one label per column
     * @param items the <li> elements of the chapter
     */
    #buildChapterBody(hashedChapter, columnLabels, items) {
        const accordionCollapse = createElement("div", ["accordion-collapse", "collapse"]);
        accordionCollapse.setAttribute("id", `collapse-${hashedChapter}`);
        accordionCollapse.setAttribute("aria-labelledby", `heading-${hashedChapter}`);
        accordionCollapse.setAttribute("data-bs-parent", `#${this.containerId}`);

        const accordionBody = createElement("div", ["accordion-body"]);

        const listSearch = createElement("input", ["form-control", "bg-code-4", "border-vscode-blue", "text-white"]);
        listSearch.type = "text";
        listSearch.placeholder = "Search command...";
        listSearch.setAttribute("id", `input-search-${hashedChapter}`);

        const columnWidth = columnLabels.length === 1 ? "w-100" : "w-50";
        const listHeaders = createElement("div", ["d-flex", "justify-content-between", "mt-2", "mb-2"]);
        columnLabels.forEach((label, i) => {
            const listHeader = createElement("span", ["font-weight-bold", columnWidth, i === 0 ? "me-1" : "ms-1"]);
            const strong = createElement("strong", []);
            strong.textContent = label;
            listHeader.appendChild(strong);
            listHeaders.appendChild(listHeader);
        });

        const ul = createElement("ul", ["border"]);
        ul.setAttribute("id", `table-search-${hashedChapter}`);
        ul.style.cssText = "list-style-position: inside; padding-left: 0; margin-left: 0; border: none !important;";
        items.forEach(item => ul.appendChild(item));

        accordionBody.appendChild(listSearch);
        accordionBody.appendChild(listHeaders);
        accordionBody.appendChild(ul);
        accordionCollapse.appendChild(accordionBody);

        searchList(`input-search-${hashedChapter}`, `table-search-${hashedChapter}`);

        return accordionCollapse;
    }

    // --- COMMAND ITEMS --- //

    /**
     * #buildSmallCodeElement()
     *
     * The one-line code element shown in the list. It has no copy button: the modal button takes
     * that spot.
     */
    #buildSmallCodeElement(id, language, command) {
        const codeElement = new CodeElement(id, language, command, false).buildCodeElement();
        codeElement.querySelector("code").style.cssText = "overflow-x: scroll; overflow-y: scroll;";
        return codeElement;
    }

    /**
     * #buildModalButton()
     *
     * Builds the modal around the given body and returns the button that opens it.
     */
    #buildModalButton(modalId, hoverText, headerText, modalBodyContent) {
        const modalButton = new Modal(modalId, UsefulCommandList.MODAL_ICON, UsefulCommandList.MODAL_ICON_HOVER, 25, 25, hoverText, headerText)
            .buildModal(modalBodyContent);
        modalButton.classList.add("me-1", "mt-1");
        return modalButton;
    }

    /**
     * #buildCommandItem()
     *
     * A single command with a modal that shows its command_list, or its command_variation when it
     * has no command_list.
     */
    #buildCommandItem(usefulChapterCommand, hashedChapter, index, type) {
        const modalId = `useful-command-modal-${hashedChapter}-${index}`;

        // A command_list takes priority over command_variation: when one is present the modal shows
        // a searchable picker with the selected command underneath it, otherwise it keeps showing
        // the single command_variation block.
        const commandListOptions = UsefulCommandList.buildCommandListOptions(usefulChapterCommand.command_list);
        let modalBodyContent;

        if (commandListOptions.length > 0) {
            modalBodyContent = this.#buildCommandListModalBody(usefulChapterCommand, hashedChapter, index, commandListOptions);
        } else {
            const codeClassLarge = new CodeElement(
                `large-code-element-${hashedChapter}-${index}`,
                usefulChapterCommand.language,
                usefulChapterCommand.command_variation
            );
            modalBodyContent = codeClassLarge.buildCodeElement();
            codeClassLarge.applyCustomEventListener();
        }

        const modalButton = this.#buildModalButton(modalId, `${usefulChapterCommand.explanation}`, `${usefulChapterCommand.title}`, modalBodyContent);

        // VirtualSelect.init() needs its element to be in the document and buildModal() is what puts
        // the modal body there, so the picker can only be wired up once the modal has been built.
        if (commandListOptions.length > 0) {
            this.#initCommandListSelect(usefulChapterCommand, hashedChapter, index, commandListOptions);
        }

        this.#addToSearchList(usefulChapterCommand.command, modalId, type);

        const codeElement = this.#buildSmallCodeElement(`code-element-${hashedChapter}-${index}`, usefulChapterCommand.language, usefulChapterCommand.command);
        codeElement.appendChild(modalButton);

        const commandContainer = createElement("div", ["pb-1"]);
        commandContainer.style.cssText = "width: 100%; height: 100%;";
        commandContainer.appendChild(codeElement);

        const li = createElement("li", ["p-0", "m-0"]);
        li.style.cssText = "width: 100%;";
        li.appendChild(commandContainer);
        return li;
    }

    /**
     * #buildLinuxVsWindowsItem()
     *
     * A linux command next to its windows equivalent, each with its own modal.
     */
    #buildLinuxVsWindowsItem(usefulChapterCommand, hashedChapter, index) {
        const commandContainer = createElement("div", ["d-flex", "justify-content-between"]);
        commandContainer.appendChild(this.#buildOsCommand("linux", usefulChapterCommand, hashedChapter, index));
        commandContainer.appendChild(this.#buildOsCommand("windows", usefulChapterCommand, hashedChapter, index));

        const li = createElement("li", ["p-0", "m-0"]);
        li.style.cssText = "width: 100%;";
        li.appendChild(commandContainer);
        return li;
    }

    /**
     * #buildOsCommand()
     *
     * One half of a linux vs windows item, read from the <os>_basic_command, <os>_variations_command
     * and <os>_command_language fields.
     *
     * @param os "linux" or "windows"
     */
    #buildOsCommand(os, usefulChapterCommand, hashedChapter, index) {
        const language = usefulChapterCommand[`${os}_command_language`];
        const basicCommand = usefulChapterCommand[`${os}_basic_command`];
        const modalId = `useful-command-modal-${hashedChapter}-${index}-${os}`;

        const codeClassLarge = new CodeElement(
            `${os}-large-code-element-${hashedChapter}-${index}`,
            language,
            usefulChapterCommand[`${os}_variations_command`]
        );
        const modalBodyContent = codeClassLarge.buildCodeElement();
        codeClassLarge.applyCustomEventListener();

        const modalButton = this.#buildModalButton(modalId, `${basicCommand} - ${usefulChapterCommand.title}`, null, modalBodyContent);

        this.#addToSearchList(basicCommand, modalId, os);

        const codeElement = this.#buildSmallCodeElement(`${os}-code-element-${hashedChapter}-${index}`, language, basicCommand);
        codeElement.appendChild(modalButton);

        const osContainer = createElement("div", ["pb-1"]);
        osContainer.style.cssText = "width: 50%;";
        osContainer.appendChild(codeElement);
        return osContainer;
    }

    /**
     * #addToSearchList()
     *
     * Registers a command in the useful commands search, which opens its modal when selected.
     */
    #addToSearchList(command, modalId, type) {
        usefullCommandsSearchList.push({command, modalId, type});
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
        ).buildCodeElement();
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
}
