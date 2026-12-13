/**
 * ChecklistMindmap
 *
 * A mindmap of one checklist, in a modal that covers the whole popup. It shows one level at a time,
 * left to right: the node the map is on, with its children branching off it.
 *
 *     checklist  ->  chapters  ->  checks  ->  commands
 *
 * Clicking a chapter or a check deepens into it, a check can be ticked off right in the map, and a
 * check or one of its commands opens in the checklist itself. The 'Mindmap' item of the checklist's
 * options menu comes back to the spot of the selected check, the breadcrumb goes up, and back/forward
 * step through the spots that were visited, like a browser.
 *
 * The mindmap owns no checklist state. The 'done' flags, the selected check and opening a check all go
 * through the public API of its CheckList, so the map and the checkbox in the plugin work on the very
 * same state and can never disagree.
 */
class ChecklistMindmap {
    // the 'code' icon of the useful commands: here as well it opens the code - of a check, in the checklist
    static OPEN_ICON = "assets/icons/navbar/tab-5-checklist-assistant/general/code.png";

    // the spot the map is on, stored per checklist: a popup that is reopened with the modal still open
    // (modalPersistence.js) comes back to that spot instead of jumping to the selected check
    static FOCUS_KEY_PREFIX = "mindmap-focus:";

    // svg elements only work when created in the svg namespace
    static SVG_NAMESPACE = "http://www.w3.org/2000/svg";

    // Escaped rather than typed, so the glyphs do not depend on the charset the script is decoded with:
    // without one declared, Firefox decodes it as windows-1252 and a literal arrow turns into mojibake.
    static ARROW_BACK = "\u2190";
    static ARROW_FORWARD = "\u2192";
    static CHEVRON = "\u203A";

    #checkList;
    #modalId;
    #focusKey;
    #modalElement = null;

    // node id -> node, for every node of the tree
    #nodes = new Map();
    #root;

    // the node the map is on, and the spots visited before and after it
    #focusId;
    #backHistory = [];
    #forwardHistory = [];

    // built once by #buildContent(), filled by #render()
    #content;
    #backButton;
    #forwardButton;
    #breadcrumb;
    #canvas;
    #stage;
    #connectors;

    // the nodes of the current render that the connectors run between
    #focusElement = null;
    #branchElements = [];

    /**
     * @param checkList the CheckList to draw the mindmap of
     */
    constructor(checkList) {
        this.#checkList = checkList;
        this.#modalId = `${checkList.containerId}-mindmap-modal`;
        this.#focusKey = ChecklistMindmap.FOCUS_KEY_PREFIX + checkList.containerId;

        this.#root = this.#buildTree();
        this.#focusId = this.#storedFocusId();
    }

    /**
     * buildModal()
     *
     * Builds the mindmap modal, opened by the given element: the 'Mindmap' item of the checklist's
     * options menu.
     * @param trigger the element that opens the mindmap
     */
    buildModal(trigger) {
        // no image button of its own - so no image, size or hover text - the trigger opens it
        new Modal(this.#modalId, null, null, null, null, null, `Mindmap - ${this.#root.label}`)
            .buildModal(this.#buildContent(), trigger);

        this.#modalElement = document.getElementById(this.#modalId);

        // Opened from the menu, the map goes to the selected check. Reopened together with the popup
        // (modalPersistence.js) there is no relatedTarget, and the map stays where it was left.
        this.#modalElement.addEventListener("show.bs.modal", (event) => {
            if (event.relatedTarget) {
                this.#revealSelectedCheck();
            } else {
                this.#render();
            }
        });
        this.#modalElement.addEventListener("shown.bs.modal", () => this.#scrollToSelectedCheck());
    }

    // --- TREE --- //

    /**
     * #buildTree()
     *
     * Builds the tree once: checklist -> chapters -> checks -> commands. The nodes hold no state: the
     * 'done' flags are read from the CheckList on every render.
     *
     * The commands of a check are its command_list, labelled and numbered exactly as in its picker. A
     * check without one gets a single 'Code' node, so every check has a deepest level that opens what
     * the check holds.
     * @returns {Object} the root node
     */
    #buildTree() {
        const root = this.#addNode(null, {id: "root", kind: "checklist", label: this.#checkList.exportId || "Checklist"});

        this.#checkList.jsonChecklist.forEach(chapter => {
            const chapterNode = this.#addNode(root, {
                id: "chapter-" + Hashing.hashMD5(chapter.chapter),
                kind: "chapter",
                label: chapter.chapter
            });

            chapter.checks.forEach(check => {
                const checkValue = this.#checkList.checkValue(check);
                const commandOptions = this.#checkList.commandListOptions(check);

                // a check is keyed on its picker value, so the selected check resolves to its node directly
                const checkNode = this.#addNode(chapterNode, {
                    id: checkValue,
                    kind: "check",
                    label: check.title,
                    description: check.description,
                    commandCount: commandOptions.length,
                    checkValue
                });

                commandOptions.forEach(option => this.#addNode(checkNode, {
                    id: `${checkValue}|${option.value}`,
                    kind: "command",
                    label: option.label,
                    checkValue,
                    commandValue: option.value
                }));

                if (commandOptions.length === 0 && check.code) {
                    this.#addNode(checkNode, {id: `${checkValue}|code`, kind: "command", label: "Code", checkValue});
                }
            });
        });

        return root;
    }

    /**
     * #addNode()
     *
     * Adds a node to the tree under its parent. The ids are derived from the titles, like the storage
     * keys of the checklist, so a stored spot survives a content update. A title that occurs twice gets
     * a number appended, so it can never take the place of the other node.
     * @param parent the parent node, null for the root
     * @param node the node without parent and children
     * @returns {Object} the added node
     */
    #addNode(parent, node) {
        let id = node.id;
        for (let number = 2; this.#nodes.has(id); number++) {
            id = `${node.id}-${number}`;
        }

        const added = {...node, id, parent, children: []};
        this.#nodes.set(id, added);
        parent?.children.push(added);

        return added;
    }

    /**
     * #progress()
     *
     * @param node any node
     * @returns {{done: number, total: number}} the checks under the node (or the check itself), and
     * how many of them are done
     */
    #progress(node) {
        if (node.kind === "check") {
            return {done: this.#checkList.isDone(node.checkValue) ? 1 : 0, total: 1};
        }

        // a command is not ticked off itself, the check it belongs to is
        if (node.kind === "command") {
            return {done: 0, total: 0};
        }

        return node.children.map(child => this.#progress(child)).reduce(
            (sum, progress) => ({done: sum.done + progress.done, total: sum.total + progress.total}),
            {done: 0, total: 0}
        );
    }

    /**
     * #isComplete()
     *
     * @param node any node
     * @returns {boolean} whether the node has checks under it and all of them are done
     */
    #isComplete(node) {
        const {done, total} = this.#progress(node);
        return total > 0 && done === total;
    }

    /**
     * #selectedPath()
     *
     * @returns {Set<string>} the ids of the check that is selected in the checklist and its ancestors
     */
    #selectedPath() {
        const path = new Set();

        for (let node = this.#nodes.get(this.#checkList.selectedCheckValue()); node; node = node.parent) {
            path.add(node.id);
        }

        return path;
    }

    // --- NAVIGATION --- //

    /**
     * #storedFocusId()
     *
     * @returns {string} the stored spot of the map, or the root when there is none or it no longer exists
     */
    #storedFocusId() {
        const node = this.#nodes.get(localStorage.getItem(this.#focusKey));

        // a command is a leaf, the map is never on one
        return node && node.kind !== "command" ? node.id : this.#root.id;
    }

    /**
     * #navigate()
     *
     * Goes to a node, like following a link: the spot that is left is added to the back history and
     * the forward history is dropped.
     * @param nodeId the node to go to
     */
    #navigate(nodeId) {
        if (nodeId === this.#focusId) {
            return;
        }

        this.#backHistory.push(this.#focusId);
        this.#forwardHistory = [];
        this.#setFocus(nodeId);
    }

    /**
     * #stepHistory()
     *
     * One step back or forward: the spot that is left moves onto the opposite history.
     * @param fromHistory the history the step is taken from (back or forward)
     * @param toHistory the opposite history
     */
    #stepHistory(fromHistory, toHistory) {
        if (fromHistory.length === 0) {
            return;
        }

        toHistory.push(this.#focusId);
        this.#setFocus(fromHistory.pop());
    }

    /**
     * #setFocus()
     *
     * Puts the map on a node, remembers it and renders it from the top.
     * @param nodeId the node to put the map on
     */
    #setFocus(nodeId) {
        this.#focusId = nodeId;

        // the switch is the user's privacy control, so the spot is only remembered while it is on
        if (isPersistDataEnabled()) {
            writeToLocalStorage(this.#focusKey, nodeId);
        }

        this.#canvas.scrollTop = 0;
        this.#render();
    }

    /**
     * #revealSelectedCheck()
     *
     * The way back from the checklist: shows the selected check in its chapter. When the map is already
     * on that check or on its chapter it stays there, so a round trip through the checklist lands
     * exactly where it left.
     */
    #revealSelectedCheck() {
        const check = this.#nodes.get(this.#checkList.selectedCheckValue());

        if (check && this.#focusId !== check.id && this.#focusId !== check.parent.id) {
            this.#navigate(check.parent.id);
        } else {
            this.#render();
        }
    }

    /**
     * #scrollToSelectedCheck()
     *
     * Scrolls the selected check (or its chapter) into view, for a long chapter. Can only be done once
     * the modal is shown.
     */
    #scrollToSelectedCheck() {
        this.#stage.querySelector(".mindmap-branch.is-current")?.scrollIntoView({block: "nearest"});
    }

    /**
     * #openInChecklist()
     *
     * The way to the checklist: closes the modal and opens the check - on the given command when the
     * node is a command.
     * @param node a check or command node
     */
    #openInChecklist(node) {
        bootstrap.Modal.getInstance(this.#modalElement)?.hide();
        this.#checkList.openCheck(node.checkValue, node.commandValue);
    }

    // --- RENDER --- //

    /**
     * #buildContent()
     *
     * Builds the parts of the modal body that stay: the toolbar with back, forward and the breadcrumb,
     * and the canvas that #render() fills.
     * @returns {HTMLElement}
     */
    #buildContent() {
        this.#backButton = this.#buildHistoryButton(ChecklistMindmap.ARROW_BACK, "Back",
            () => this.#stepHistory(this.#backHistory, this.#forwardHistory));
        this.#forwardButton = this.#buildHistoryButton(ChecklistMindmap.ARROW_FORWARD, "Forward",
            () => this.#stepHistory(this.#forwardHistory, this.#backHistory));

        this.#breadcrumb = createElement("nav", ["mindmap-breadcrumb"]);
        this.#breadcrumb.setAttribute("aria-label", "Mindmap location");

        const toolbar = createElement("div", ["mindmap-toolbar"]);
        toolbar.append(this.#backButton, this.#forwardButton, this.#breadcrumb);

        // focusable from script only: keeps the keyboard focus in the map when the node that had it is
        // gone after navigating
        this.#stage = createElement("div", ["mindmap-stage"]);
        this.#stage.setAttribute("tabindex", "-1");

        this.#connectors = document.createElementNS(ChecklistMindmap.SVG_NAMESPACE, "svg");
        this.#connectors.classList.add("mindmap-connectors");
        this.#connectors.setAttribute("preserveAspectRatio", "none");
        this.#connectors.setAttribute("aria-hidden", "true");

        // the thin scrollbar of the plugin: without it a chapter taller than the modal gives no sign
        // that more checks follow below
        this.#canvas = createElement("div", ["mindmap-canvas", "scrollbar-visible"]);
        this.#canvas.appendChild(this.#stage);

        this.#content = createElement("div", ["mindmap"]);
        this.#content.append(toolbar, this.#canvas);

        // The connectors are measured from the laid out nodes, which have no size while the modal is
        // hidden. Observing the stage catches the moment it gets one - the modal opening - and every
        // reflow after that.
        new ResizeObserver(() => this.#drawConnectors()).observe(this.#stage);

        return this.#content;
    }

    /**
     * #render()
     *
     * (Re)builds the current level: the toolbar, the node the map is on, its children and the
     * connectors between them. The one path from state to screen: navigating and ticking a check off
     * both simply render again.
     */
    #render() {
        const focus = this.#nodes.get(this.#focusId);
        const selectedPath = this.#selectedPath();
        const keyboardFocus = this.#keyboardFocus();

        this.#renderToolbar(focus);

        this.#focusElement = this.#buildFocusNode(focus, selectedPath);
        this.#branchElements = focus.children.map(child => this.#buildBranchNode(child, selectedPath));

        const branches = createElement("div", ["mindmap-branches"]);
        branches.append(...this.#branchElements);

        this.#stage.replaceChildren(this.#connectors, this.#focusElement, branches);
        this.#drawConnectors();
        this.#restoreKeyboardFocus(keyboardFocus);
    }

    /**
     * #renderToolbar()
     *
     * Enables back/forward when there is history in that direction, and builds the breadcrumb from the
     * root to the node the map is on. Every crumb but the last goes to its node.
     * @param focus the node the map is on
     */
    #renderToolbar(focus) {
        this.#backButton.disabled = this.#backHistory.length === 0;
        this.#forwardButton.disabled = this.#forwardHistory.length === 0;

        const path = [];
        for (let node = focus; node; node = node.parent) {
            path.unshift(node);
        }

        const crumbs = path.flatMap((node, index) => {
            const isLast = index === path.length - 1;
            const crumb = this.#buildText(isLast ? "span" : "button", ["mindmap-crumb"], node.label);
            crumb.title = node.label;

            if (isLast) {
                crumb.setAttribute("aria-current", "location");
            } else {
                crumb.type = "button";
                crumb.addEventListener("click", () => this.#navigate(node.id));
            }

            if (index === 0) {
                return [crumb];
            }

            const separator = this.#buildText("span", ["mindmap-crumb-separator"], ChecklistMindmap.CHEVRON);
            separator.setAttribute("aria-hidden", "true");
            return [separator, crumb];
        });

        this.#breadcrumb.replaceChildren(...crumbs);
    }

    /**
     * #buildFocusNode()
     *
     * The node the map is on, on the left. A checklist or chapter shows how many of its checks are
     * done; a check shows its 'done' checkbox, its description and the button that opens it in the
     * checklist.
     * @param node the node the map is on
     * @param selectedPath see #selectedPath()
     * @returns {HTMLElement}
     */
    #buildFocusNode(node, selectedPath) {
        const element = this.#buildNodeElement(node, selectedPath, "mindmap-focus");

        if (node.kind === "check") {
            const titleRow = createElement("div", ["mindmap-node-row"]);
            titleRow.append(this.#buildDoneCheckbox(node), this.#buildText("div", ["mindmap-node-title"], node.label));
            element.appendChild(titleRow);

            if (node.description) {
                element.appendChild(this.#buildText("div", ["mindmap-node-meta"], node.description));
            }

            const openButton = this.#buildControl(node, "open", ["btn", "btn-sm", "btn-outline-custom", "mindmap-open-button"],
                "Open this check in the checklist", () => this.#openInChecklist(node));
            openButton.append(this.#buildOpenIcon(), document.createTextNode("Open in checklist"));
            element.appendChild(openButton);

            return element;
        }

        const {done, total} = this.#progress(node);
        element.append(
            this.#buildText("div", ["mindmap-node-title"], node.label),
            this.#buildText("div", ["mindmap-node-meta"], `${done} / ${total} checks done`),
            this.#buildProgressBar(done, total)
        );

        return element;
    }

    /**
     * #buildBranchNode()
     *
     * A child of the node the map is on, on the right. A chapter or check deepens on click; a check
     * also has its 'done' checkbox and a button that opens it in the checklist. A command opens in the
     * checklist on click.
     * @param node the child node
     * @param selectedPath see #selectedPath()
     * @returns {HTMLElement}
     */
    #buildBranchNode(node, selectedPath) {
        const element = this.#buildNodeElement(node, selectedPath, "mindmap-branch");

        if (node.kind === "command") {
            const openButton = this.#buildControl(node, "open", ["mindmap-node-label"],
                "Open this command in the checklist", () => this.#openInChecklist(node));
            openButton.append(this.#buildText("span", ["mindmap-node-title"], node.label), this.#buildOpenIcon());
            element.appendChild(openButton);

            return element;
        }

        const deepenButton = this.#buildControl(node, "deepen", ["mindmap-node-label"],
            node.description || node.label, () => this.#navigate(node.id));
        deepenButton.appendChild(this.#buildText("span", ["mindmap-node-title"], node.label));

        const meta = this.#branchMeta(node);
        if (meta) {
            deepenButton.appendChild(this.#buildText("span", ["mindmap-node-meta"], meta));
        }

        const chevron = this.#buildText("span", ["mindmap-chevron"], ChecklistMindmap.CHEVRON);
        chevron.setAttribute("aria-hidden", "true");
        deepenButton.appendChild(chevron);

        if (node.kind === "chapter") {
            const {done, total} = this.#progress(node);
            element.append(deepenButton, this.#buildProgressBar(done, total));

            return element;
        }

        const openButton = this.#buildControl(node, "open", ["mindmap-open"],
            "Open this check in the checklist", () => this.#openInChecklist(node));
        openButton.appendChild(this.#buildOpenIcon());

        element.append(this.#buildDoneCheckbox(node), deepenButton, openButton);

        return element;
    }

    /**
     * #branchMeta()
     *
     * @param node a chapter or check node
     * @returns {string} 'done/total' for a chapter, the number of commands for a check that has a
     * command_list, empty otherwise
     */
    #branchMeta(node) {
        if (node.kind === "chapter") {
            const {done, total} = this.#progress(node);
            return `${done}/${total}`;
        }

        return node.commandCount > 0 ? `${node.commandCount} command${node.commandCount === 1 ? "" : "s"}` : "";
    }

    /**
     * #buildNodeElement()
     *
     * The box of a node, marked 'is-done' when everything under it is done and 'is-current' when the
     * check that is selected in the checklist is (under) it.
     * @param node the node
     * @param selectedPath see #selectedPath()
     * @param role "mindmap-focus" or "mindmap-branch"
     * @returns {HTMLElement}
     */
    #buildNodeElement(node, selectedPath, role) {
        const element = createElement("div", ["mindmap-node", `mindmap-node-${node.kind}`, role]);
        element.classList.toggle("is-done", this.#isComplete(node));
        element.classList.toggle("is-current", (node.kind === "chapter" || node.kind === "check") && selectedPath.has(node.id));

        return element;
    }

    /**
     * #buildControl()
     *
     * A button of a node. data-mindmap-control names it the same in every render, which is how the
     * keyboard focus finds its way back to it after a render.
     * @param node the node the button belongs to
     * @param action what the button does: "deepen" or "open"
     * @param classes the classes of the button
     * @param title the tooltip
     * @param onClick the click handler
     * @returns {HTMLButtonElement}
     */
    #buildControl(node, action, classes, title, onClick) {
        const button = createElement("button", classes);
        button.type = "button";
        button.title = title;
        button.dataset.mindmapControl = `${node.id}:${action}`;
        button.addEventListener("click", onClick);

        return button;
    }

    /**
     * #buildDoneCheckbox()
     *
     * The 'done' checkbox of a check: a view of the 'done' flag of the CheckList, which also updates
     * the checkbox in the plugin.
     * @param node a check node
     * @returns {HTMLInputElement}
     */
    #buildDoneCheckbox(node) {
        const checkbox = createElement("input", ["form-check-input", "mindmap-check"]);
        checkbox.type = "checkbox";
        checkbox.checked = this.#checkList.isDone(node.checkValue);
        checkbox.title = "Done";
        checkbox.setAttribute("aria-label", `Done: ${node.label}`);
        checkbox.dataset.mindmapControl = `${node.id}:done`;

        // the CheckList owns the stored value, the generic element persistence must stay out of it
        checkbox.setAttribute("data-no-persist", "true");

        checkbox.addEventListener("change", () => {
            this.#checkList.setDone(node.checkValue, checkbox.checked);
            this.#render();
        });

        return checkbox;
    }

    /**
     * #buildProgressBar()
     *
     * @param done the number of checks that are done
     * @param total the number of checks
     * @returns {HTMLElement}
     */
    #buildProgressBar(done, total) {
        const fill = createElement("div", ["mindmap-progress-fill"]);
        fill.style.width = `${total > 0 ? (done / total) * 100 : 0}%`;

        const bar = createElement("div", ["mindmap-progress"]);
        bar.appendChild(fill);

        return bar;
    }

    #buildOpenIcon() {
        const icon = createElement("img", ["mindmap-open-icon"]);
        icon.src = ChecklistMindmap.OPEN_ICON;
        icon.alt = "";

        return icon;
    }

    #buildHistoryButton(symbol, label, onClick) {
        const button = this.#buildText("button", ["btn", "btn-sm", "btn-outline-custom", "mindmap-history-button"], symbol);
        button.type = "button";
        button.title = label;
        button.setAttribute("aria-label", label);
        button.addEventListener("click", onClick);

        return button;
    }

    /**
     * #buildText()
     *
     * An element holding the given text. Always as text, never as html: the labels are checklist content.
     * @returns {HTMLElement}
     */
    #buildText(tagName, classes, text) {
        const element = createElement(tagName, classes);
        element.textContent = text;

        return element;
    }

    // --- CONNECTORS --- //

    /**
     * #drawConnectors()
     *
     * Draws a curve from the node the map is on to each of its children, green when everything under
     * that child is done. Skipped while the modal is hidden: the ResizeObserver draws them once it is
     * shown.
     */
    #drawConnectors() {
        const width = this.#stage.offsetWidth;
        const height = this.#stage.offsetHeight;

        if (!width || !height || !this.#focusElement) {
            return;
        }

        // The viewBox is measured in the same offset* units as the nodes, so the curves end on the nodes
        // whatever the popup zoom (--popup-scale in main.css) does to the rendered size.
        this.#connectors.setAttribute("viewBox", `0 0 ${width} ${height}`);

        const from = this.#anchor(this.#focusElement, true);
        const curves = this.#branchElements.map(element => {
            const to = this.#anchor(element, false);
            const bend = (to.x - from.x) / 2;

            const curve = document.createElementNS(ChecklistMindmap.SVG_NAMESPACE, "path");
            curve.setAttribute("d", `M ${from.x} ${from.y} C ${from.x + bend} ${from.y} ${to.x - bend} ${to.y} ${to.x} ${to.y}`);
            curve.classList.add("mindmap-connector");
            curve.classList.toggle("is-done", element.classList.contains("is-done"));

            return curve;
        });

        this.#connectors.replaceChildren(...curves);
    }

    /**
     * #anchor()
     *
     * @param element a node element on the stage
     * @param rightEdge true for the middle of its right edge, false for the middle of its left edge
     * @returns {{x: number, y: number}} the point in the coordinates of the stage
     */
    #anchor(element, rightEdge) {
        let x = 0;
        let y = 0;

        for (let current = element; current && current !== this.#stage; current = current.offsetParent) {
            x += current.offsetLeft;
            y += current.offsetTop;
        }

        return {x: rightEdge ? x + element.offsetWidth : x, y: y + element.offsetHeight / 2};
    }

    // --- KEYBOARD FOCUS --- //

    /**
     * #keyboardFocus()
     *
     * @returns {string|null} null when the keyboard focus is outside the map; otherwise the name of the
     * node control that has it (data-mindmap-control), or "" for any other element of the map
     */
    #keyboardFocus() {
        const active = document.activeElement;

        if (!active || !this.#content.contains(active)) {
            return null;
        }

        return active.dataset.mindmapControl ?? "";
    }

    /**
     * #restoreKeyboardFocus()
     *
     * A render replaces the nodes and the breadcrumb. When the focused element was one of them, the focus
     * would fall back to the body - outside the modal, where escape no longer closes it, since bootstrap
     * listens on the modal. It goes back to the same node control instead (e.g. the checkbox that was
     * just ticked) or, when that is gone after navigating, to the stage, so the next tab starts in the
     * new level.
     * @param name see #keyboardFocus()
     */
    #restoreKeyboardFocus(name) {
        // the focus was not in the map, or its element survived the render (back/forward)
        if (name === null || this.#content.contains(document.activeElement)) {
            return;
        }

        const control = name && Array.from(this.#stage.querySelectorAll("[data-mindmap-control]"))
            .find(element => element.dataset.mindmapControl === name);

        (control || this.#stage).focus({preventScroll: true});
    }
}
