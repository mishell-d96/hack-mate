const noCodeAvailable = "# no code available"

/**
 * Syntax highlighting languages, as the CSS class highlight.js expects.
 *
 * The synt_ prefix keeps these out of the way of everything else on the page: these are
 * plain globals in a classic script, and the bare language names are exactly the kind of
 * identifier a library or a later script is likely to want for itself (c, html, js).
 *
 * synt_javascript is "language-js" because that is the class the project already shipped;
 * highlight.js treats js and javascript as aliases of the same language.
 */
const synt_bash = "language-bash"
const synt_c = "language-c"
const synt_html = "language-html"
const synt_javascript = "language-js"
const synt_markdown = "language-markdown"
const synt_perl = "language-perl"
const synt_php = "language-php"
const synt_powershell = "language-powershell"
const synt_python = "language-python"
const synt_sql = "language-sql"
const synt_xml = "language-xml"

const noCodeAvailableLanguage = synt_bash


/**
 * createElement()
 *
 * Creates an element with the specified classes.
 *
 * @param {string} elementName - The name of the element to create.
 * @param {string[]} classes - An array of class names to add to the element.
 * @returns {HTMLElement} The created element with the specified classes.
 */
function createElement(elementName, classes) {
    const e = document.createElement(elementName);
    e.classList.add(...classes);
    return e;
}

/**
 * filterOnKeyup()
 *
 * Shows only the items whose text contains the value typed into the input field (case insensitive).
 *
 * @param {string} inputFieldId - The ID of the input field (without a hashtag).
 * @param {string} itemSelector - Selector of the items to filter.
 */
function filterOnKeyup(inputFieldId, itemSelector) {
    $(document).ready(function () {
        $(`#${inputFieldId}`).on("keyup", function () {
            const value = $(this).val().toLowerCase();
            $(itemSelector).each(function () {
                $(this).toggle($(this).text().toLowerCase().includes(value));
            });
        });
    });
}

/**
 * searchTable()
 *
 * Filters the rows of a table on the value typed into the input field. The number of columns or
 * rows does not matter.
 *
 * @param {string} inputFieldId - The ID of the input field (without a hashtag).
 * @param {string} tableId - The ID of the table (without a hashtag).
 */
function searchTable(inputFieldId, tableId) {
    filterOnKeyup(inputFieldId, `#${tableId} tbody tr`);
}

/**
 * searchList()
 *
 * Filters the items of a list on the value typed into the input field.
 *
 * @param {string} inputFieldId - The ID of the input field (without a hashtag).
 * @param {string} listId - The ID of the list (without a hashtag).
 */
function searchList(inputFieldId, listId) {
    filterOnKeyup(inputFieldId, `#${listId} li`);
}

/**
 * initTableSortable()
 *
 * adds the possibility to sort ascending or descending based on a table column
 */
function initTableSortable() {
    let currentSortColumn = null;
    let sortDirection = 1; // 1 for ascending, -1 for descending

    function sortTable(table, columnIndex) {
        sortDirection = currentSortColumn === columnIndex ? sortDirection * -1 : 1;
        currentSortColumn = columnIndex;

        const tbody = table.tBodies[0];
        const rows = Array.from(tbody.rows).sort((rowA, rowB) => {
            const cellA = rowA.cells[columnIndex].innerText;
            const cellB = rowB.cells[columnIndex].innerText;

            if (!isNaN(cellA) && !isNaN(cellB)) {
                return (cellA - cellB) * sortDirection;
            }

            return cellA.localeCompare(cellB) * sortDirection;
        });

        tbody.replaceChildren(...rows);
        updateSortIcons(table, columnIndex);
    }

    function updateSortIcons(table, columnIndex) {
        table.querySelectorAll("th .sort-icon").forEach((icon, index) => {
            // ▲ ascending (also the default), ▼ descending
            icon.textContent = index === columnIndex && sortDirection === -1 ? "▼" : "▲";
        });
    }

    document.querySelectorAll("table").forEach(table => {
        table.querySelectorAll("th").forEach((header, index) => {
            if (!header.querySelector(".sort-icon")) {
                const sortIcon = createElement("span", ["sort-icon"]);
                sortIcon.textContent = "▲";
                header.appendChild(sortIcon);
            }
            header.addEventListener("click", () => sortTable(table, index));
        });
    });
}

/**
 * setHighlightedCode()
 *
 * Writes code into an existing <code> element and syntax highlights it in place.
 *
 * Every path that fills a persisted code block has to go through this, because there are two of
 * them - the live update when new output arrives, and the restore when the popup is reopened - and
 * when only one of them highlighted, the same content rendered as plain text until the next reload.
 *
 * The element is highlighted in place rather than rebuilt, so its id and classes survive: both are
 * what the element persistence keys and matches on.
 *
 * Line numbering is deliberately NOT applied. hljs-ln wraps the code in a <table>, and the
 * textContent of a table concatenates the lines without newlines - which is exactly what mangled
 * the stored value of these blocks before. Highlighting alone only adds <span> elements, so
 * textContent still round-trips losslessly.
 *
 * @param element the <code> element to fill
 * @param code the code to write into it
 */
function setHighlightedCode(element, code) {
    if (!element) {
        return;
    }

    element.textContent = code;

    // highlight.js refuses to highlight the same element twice unless this marker is cleared, so a
    // second update would otherwise leave the new text unhighlighted
    delete element.dataset.highlighted;
    element.classList.remove('hljs');

    hljs.highlightElement(element);
}

/**
 * escapeHTML()
 *
 * Escapes special HTML characters in a string to their corresponding HTML entities.
 *
 * @param {string} str - The string to escape.
 * @returns {string} - The escaped string.
 */
function escapeHTML(str) {
    return String(str).replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;")
}

/**
 * buildDisabledSelectOption()
 *
 * Builds a disabled select option element with the specified text content.
 *
 * @param textContent
 * @returns {HTMLOptionElement}
 */
function buildDisabledSelectOption(textContent) {
    const option = new Option(textContent, "", true, true);
    option.disabled = true;
    return option;
}


/**
 * getPopupZoom()
 *
 * the body is zoomed to fill the popup (see --popup-scale in main.css), returns that zoom factor
 * @returns {number}
 */
function getPopupZoom() {
    return parseFloat(getComputedStyle(document.body).zoom) || 1;
}

/**
 * cropToTextWithEqualRoom()
 *
 * The line height adds empty room above and below the text, so in a capture the text looks further
 * away from the top/bottom than from the sides. Crops the captured canvas to the pixels of the text
 * itself and redraws it on the code background, with exactly the same room on every side.
 *
 * @param canvas the captured canvas
 * @param background the background color of the code element (css color)
 * @param room room in canvas pixels between the border and the text on every side
 * @param radius corner radius in canvas pixels
 * @returns {HTMLCanvasElement} the cropped canvas, or the given canvas when it holds no text
 */
function cropToTextWithEqualRoom(canvas, background, room, radius) {
    const {width, height} = canvas;
    const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;

    // resolve the css color to rgb by letting a canvas parse it
    const colorContext = document.createElement("canvas").getContext("2d");
    colorContext.fillStyle = background;
    colorContext.fillRect(0, 0, 1, 1);
    const [bgR, bgG, bgB] = colorContext.getImageData(0, 0, 1, 1).data;

    // a pixel is text when it is opaque and differs from the background (tolerates anti-aliasing)
    let minX = width, minY = height, maxX = -1, maxY = -1;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            if (pixels[i + 3] < 128) continue;
            if (Math.abs(pixels[i] - bgR) + Math.abs(pixels[i + 1] - bgG) + Math.abs(pixels[i + 2] - bgB) < 48) continue;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
        }
    }

    if (maxX < 0) return canvas;

    const textWidth = maxX - minX + 1;
    const textHeight = maxY - minY + 1;
    const cropped = document.createElement("canvas");
    cropped.width = textWidth + room * 2;
    cropped.height = textHeight + room * 2;

    const context = cropped.getContext("2d");
    context.fillStyle = background;
    context.beginPath();
    context.roundRect(0, 0, cropped.width, cropped.height, radius);
    context.fill();
    context.drawImage(canvas, minX, minY, textWidth, textHeight, room, room, textWidth, textHeight);

    return cropped;
}

/**
 * captureAndCopyCodeElementToClipboard()
 *
 * screenshot an code element with html2canvas
 */
function captureAndCopyCodeElementToClipboard(element, language) {
    // Create a deep clone of the original element
    // keeps the p-2 of buildCodeElement() as room between the code and the edges of the image
    const clone = buildCodeElement(element, language);

    // Apply styles to the clone to ensure all content is visible
    clone.style.position = 'fixed';
    clone.style.top = '0';
    clone.style.left = '0';
    clone.style.overflow = 'visible'; // Ensure no content is hidden
    clone.style.zIndex = '-9999'; // Make sure the clone doesn't interfere with the layout
    clone.style.whiteSpace = 'pre-wrap'; // Preserve whitespace and wrap long lines
    // html2canvas does not support css zoom: it measures the zoomed size but draws unzoomed, which
    // cuts the code off - cancel the popup zoom so measuring and drawing agree
    clone.style.zoom = `${1 / getPopupZoom()}`;

    // Append the clone to the body (off-screen)
    document.body.appendChild(clone);

    // the left padding is the room the text gets on every side of the image
    const scale = window.devicePixelRatio || 1;
    const cloneStyle = getComputedStyle(clone);
    const room = Math.round(parseFloat(cloneStyle.paddingLeft) * scale);
    const radius = parseFloat(cloneStyle.borderTopLeftRadius) * scale;
    const background = cloneStyle.backgroundColor;

    // Use html2canvas to capture the clone
    html2canvas(clone, {
        width: clone.scrollWidth,
        height: clone.scrollHeight,
        scale: scale,
        backgroundColor: null, // transparent instead of white, so the rounded corners have no white edges
        logging: false,
        // html2canvas copies the whole popup document before drawing, which freezes the ui - only copy
        // the clone, its ancestors and the stylesheets
        ignoreElements: (node) => !(node.contains(clone) || clone.contains(node) || node.closest("head"))
    }).then(function (canvas) {
        // Convert the canvas to a Blob
        cropToTextWithEqualRoom(canvas, background, room, radius).toBlob(function (blob) {
            // Use the Clipboard API to write the Blob to the clipboard
            navigator.clipboard.write([
                new ClipboardItem({
                    'image/png': blob
                })
            ]).then(function () {
                createToast('Image has been copied succesfully!', 3000);
                console.log('Image copied to clipboard');
            }).catch(function (error) {
                createToast('Failed to copy image to clipboard!', 3000, "error");
                console.error('Error copying image to clipboard:', error);
            });
        });

        // Remove the clone after capturing
        document.body.removeChild(clone);
    }).catch(function (error) {
        createToast('Failed to copy image to clipboard!', 3000, "error");
        console.error('Error capturing the element:', error);

        // Ensure the clone is removed even in case of an error
        document.body.removeChild(clone);
    });
}

/**
 * dispatchBubblingEvent()
 *
 * Dispatches a bubbling, cancelable event of the given type on the element.
 */
function dispatchBubblingEvent(element, type) {
    element.dispatchEvent(new Event(type, {bubbles: true, cancelable: true}));
}

function dispatchInputEvent(element) {
    dispatchBubblingEvent(element, "input");
}

function dispatchChangeEvent(element) {
    dispatchBubblingEvent(element, "change");
}

function dispatchClickEvent(element) {
    dispatchBubblingEvent(element, "click");
}

/**
 * toRomanNumeral()
 *
 * Converts a positive integer to its roman numeral (1 -> I, 4 -> IV, 14 -> XIV). Anything that is
 * not a positive integer is returned as is, so a caller can never end up with an empty label.
 * @param number the number to convert
 * @returns {string}
 */
function toRomanNumeral(number) {
    if (!Number.isInteger(number) || number < 1) {
        return String(number);
    }

    const numerals = [
        [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
        [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
        [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]
    ];

    let roman = "";
    for (const [value, numeral] of numerals) {
        while (number >= value) {
            roman += numeral;
            number -= value;
        }
    }

    return roman;
}

/**
 * initVirtualSelect()
 *
 * initialize the virtual select element
 */
function initVirtualSelect() {
    VirtualSelect.init({ele: '.virtual-select-google-dork'});
    VirtualSelect.init({ele: '.virtual-select-general'});

    // initialize the tab search
    initVirtualSelectTabSearch();

    // add event listener to all virtual select elements to dispatch a change event on change
    // for the pentest parameters:
    pentestParametersEventListenerMultiple();
}

function initVirtualSelectTabSearch() {
    // use the tabsSorted for lookup in order to open the correct tab
    const tabsVsSorted = getTabsVsSorted();

    VirtualSelect.init({
        ele: '#cm-search-tab-general',
        options: tabsVsSorted["options"],
        search: true,
        labelRenderer: imageRendererTabs,
        selectedLabelRenderer: imageRendererTabs,
        placeholder: 'Select a tab to navigate...',
    });

    document.getElementById("cm-search-tab-general").addEventListener("change", function () {
        const tabStructure = lookupTabById(this.value);

        // Open the tabs from the outside in. activateTab() reports a missing nav-link instead of
        // throwing - the previous synthetic click chain called dispatchClickEvent(null) whenever an
        // entry in the tab map had no matching nav-link - and shown.bs.tab records the position.
        [tabStructure["layer_1"], tabStructure["layer_2"], tabStructure["layer_3"]]
            .filter(Boolean)
            .forEach(activateTab);
    });
}

/**
 * imageRendererTabs()
 *
 * Renders a tab search option as its icon and label. virtual-select inserts the returned string as
 * HTML, so the values are escaped.
 */
function imageRendererTabs(data) {
    const imgPath = escapeHTML(data.customData?.img_path?.toLowerCase() ?? "");
    const label = escapeHTML(data.customData?.label?.toLowerCase() ?? "");

    return `
                    <div>
                        <img src="${imgPath}" style="width:20px;height:20px;margin-right:8px;vertical-align:middle;">
                        <span>${label}</span>
                    </div>
                ${data.label}`;
}

/**
 * initTooltip()
 *
 * initializes the bootstrap tooltips, of which only one is shown at a time
 */
function initTooltip() {
    const tooltips = Array.from(
        document.querySelectorAll('[data-bs-toggle="tooltip"]'),
        element => new bootstrap.Tooltip(element, {delay: {"show": 50, "hide": 50}})
    );

    document.addEventListener('show.bs.tooltip', function (event) {
        const showing = bootstrap.Tooltip.getInstance(event.target);
        tooltips.forEach(tooltip => {
            if (tooltip !== showing) {
                tooltip.hide();
            }
        });
    });
}


/**
 * initRefreshControl()
 *
 * add an event listener to all elements with the class 'refresh-control'
 */
function initRefreshControl() {
    document.querySelectorAll(".refresh-control").forEach(element => {
        element.addEventListener("click", function () {
            const state = element.getAttribute("data-control-refresh-active");
            if (state !== "true" && state !== "false") {
                return;
            }

            const activate = state === "false";
            element.classList.toggle("btn-outline-danger", activate);
            element.classList.toggle("btn-outline-primary", !activate);
            element.innerText = activate ? "Stop refresh" : "Start refresh";
            element.setAttribute("data-control-refresh-active", String(activate));
            document.getElementById(element.value).setAttribute("data-control-update", String(activate));
        });
    });
}

/**
 * initReplaceHover()
 *
 * sets all the nav left menu items to have a hover effect
 */
function initReplaceHoverApp() {
    replaceHover("tab-1-img", "assets/icons/navbar/", "tab-1-gen-tooling.png", "tab-1-gen-tooling-hover.png")
    replaceHover("tab-2-img", "assets/icons/navbar/", "tab-2-enum-tooling.png", "tab-2-enum-tooling-hover.png")
    replaceHover("tab-3-img", "assets/icons/navbar/", "tab-3-exploit-assistant.png", "tab-3-exploit-assistant-hover.png")
    replaceHover("tab-4-img", "assets/icons/navbar/", "tab-4-shell-assistant.png", "tab-4-shell-assistant-hover.png")
    replaceHover("tab-5-img", "assets/icons/navbar/", "tab-5-checklist-assistant.png", "tab-5-checklist-assistant-hover.png")
    replaceHover("tab-6-img", "assets/icons/navbar/", "tab-6-useful-commands.png", "tab-6-useful-commands-hover.png")
    replaceHover("tab-7-img", "assets/icons/navbar/", "tab-7-resources.png", "tab-7-resources-hover.png")

    replaceHoverByClass("info-icon", "assets/icons/general/", "info.png", "info-hover.png")
}

/**
 * replaceHover()
 *
 * @param elementId id of the element that should be replaced (img element)
 * @param prefix prefix for where to find the images
 * @param image image to use
 * @param replaceImage onhover image to use
 */
function replaceHover(elementId, prefix, image, replaceImage) {
    const element = document.getElementById(elementId);
    element.addEventListener("mouseenter", () => element.src = `${prefix}${replaceImage}`);
    element.addEventListener("mouseleave", () => element.src = `${prefix}${image}`);
}

/**
 * replaceHoverByClass()
 *
 * replaceHover() for every element with the given class, which also get a pointer while hovered
 */
function replaceHoverByClass(className, prefix, image, replaceImage) {
    document.querySelectorAll(`.${className}`).forEach(element => {
        element.addEventListener("mouseenter", () => {
            element.src = `${prefix}${replaceImage}`;
            element.style.cursor = "pointer";
        });
        element.addEventListener("mouseleave", () => {
            element.src = `${prefix}${image}`;
            element.style.cursor = "default";
        });
    });
}

// the copy icon that currently shows the success image
let activeCopyIcon = null;

/**
 * getCopyText()
 *
 * The text a copy icon copies: the value of the textarea next to a 'copy-icon', or the code next to
 * a 'copy-icon-code' - without the line numbers when hljs-ln added them.
 *
 * @param icon the clicked copy icon
 * @returns {string|null} the text, or null when there is nothing to copy from
 */
function getCopyText(icon) {
    const container = icon.closest('div');
    if (!container) {
        return null;
    }

    if (icon.classList.contains('copy-icon')) {
        const textarea = container.querySelector('textarea');
        return textarea ? textarea.value : null;
    }

    const codeElement = container.querySelector('pre code');
    if (!codeElement) {
        return null;
    }

    const codeLines = codeElement.querySelectorAll('.hljs-ln-code');
    return codeLines.length > 0
        ? Array.from(codeLines, line => line.textContent).join('\n')
        : codeElement.innerText;
}

/**
 * initCopyContentByClass()
 *
 * Copy content from elements using the 'copy-icon' and 'copy-icon-code' classes
 */
function initCopyContentByClass() {
    document.addEventListener('click', function (event) {
        const icon = event.target;
        if (!icon.classList.contains('copy-icon') && !icon.classList.contains('copy-icon-code')) {
            return;
        }

        const text = getCopyText(icon);
        if (text === null) {
            return;
        }
        if (text.length === 0) {
            createToast('Failed to copy - empty content', 3000, "error");
            return;
        }

        navigator.clipboard.writeText(text).then(() => {
            createToast('Content has been copied successfully!', 3000);
        }).catch(err => {
            console.error('[*] Could not copy code:', err);
            createToast('Failed to copy to the clipboard!', 3000, "error");
        });

        // only one icon shows the success image at a time
        if (activeCopyIcon && activeCopyIcon !== icon) {
            activeCopyIcon.src = "assets/icons/general/copy.png";
            activeCopyIcon.style.pointerEvents = "";
        }
        activeCopyIcon = icon;

        icon.src = "assets/icons/general/copy-success.png";
        icon.style.pointerEvents = "none";
        setTimeout(function () {
            if (activeCopyIcon === icon) {
                icon.src = "assets/icons/general/copy.png";
                icon.style.pointerEvents = "";
                activeCopyIcon = null;
            }
        }, 2000);
    });
}

/**
 * initApplyPentestParameters()
 *
 * Initializes the "Apply Changes" button for pentest parameters: a spinner, then "Updated!", then
 * the original content again.
 */
function initApplyPentestParameters() {
    const button = document.getElementById(pentestParameterUpdateButtonId);

    button.addEventListener("click", function () {
        const originalContent = button.innerHTML;

        button.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>'
        button.setAttribute("disabled", "true");

        setTimeout(() => {
            button.innerHTML = "Updated!";
            setTimeout(() => {
                button.innerHTML = originalContent;
                button.removeAttribute("disabled");
            }, 1000);
        }, 1500);
    })
}

/**
 * replacePentestParameters()
 *
 * Replaces the pentest parameter placeholders in the given text with their values from
 * localStorage. A placeholder without a value is left as is. All placeholders are replaced in a
 * single pass, so a value that happens to contain another placeholder is not replaced again.
 *
 * @param text
 * @returns {*} the text with the values filled in; anything that is not a string is returned as is
 */
function replacePentestParameters(text) {
    if (typeof text !== "string") {
        return text;
    }

    const replacements = {};
    Object.entries(pentestParameters).forEach(([id, placeholder]) => {
        const value = localStorage.getItem(id);
        if (value) {
            replacements[placeholder] = value;
        }
    });

    const placeholders = Object.keys(replacements);
    if (placeholders.length === 0) {
        return text;
    }

    const pattern = new RegExp(placeholders.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
    return text.replace(pattern, match => replacements[match]);
}

/**
 * Creates and displays a Bootstrap toast with the given message and options.
 *
 * @param {string} message - The message to be displayed inside the toast.
 * @param {number} [delay=3000] - The optional delay before the toast disappears (in milliseconds).
 * @param {string} [icon="success"] - "success" or anything else for the error icon.
 */
function createToast(message, delay = 3000, icon = "success") {
    // a single container, centered at the top of the popup
    let toastContainer = document.getElementById('toast-container');

    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toast-container';
        toastContainer.style.cssText = 'position: absolute; top: 20px; left: 50%; transform: translateX(-50%); width: fit-content; z-index: 1050;';
        document.body.appendChild(toastContainer);
    }

    // Build the toast via DOM API so any caller-supplied message is treated as text, not HTML.
    const toastElement = document.createElement('div');
    toastElement.id = `toast-${Date.now()}`;
    toastElement.className = 'toast';
    toastElement.setAttribute('role', 'alert');
    toastElement.setAttribute('aria-live', 'assertive');
    toastElement.setAttribute('aria-atomic', 'true');
    toastElement.setAttribute('data-bs-delay', String(delay));
    toastElement.style.borderRadius = '4px';

    const toastHeader = document.createElement('div');
    toastHeader.className = 'toast-header background-toast-header w-100';

    const messageWrap = document.createElement('div');
    messageWrap.style.cssText = 'word-wrap: break-word; overflow-wrap: break-word;';

    const iconImg = document.createElement('img');
    iconImg.src = icon === "success"
        ? "assets/icons/general/coloured/success-toast-icon.png"
        : "assets/icons/general/coloured/error-toast-icon.png";
    iconImg.alt = 'icon';
    iconImg.style.cssText = 'width:20px;height:20px; margin-right:8px; vertical-align:middle;';

    messageWrap.appendChild(iconImg);
    messageWrap.appendChild(document.createTextNode(String(message)));
    toastHeader.appendChild(messageWrap);
    toastElement.appendChild(toastHeader);
    toastContainer.appendChild(toastElement);

    // removed once bootstrap has finished hiding it, so the fade-out is not cut short
    toastElement.addEventListener('hidden.bs.toast', () => toastElement.remove());
    new bootstrap.Toast(toastElement).show();
}
