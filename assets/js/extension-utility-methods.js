const noCodeAvailable = "# no code available"
const noCodeAvailableLanguage = "language-bash"

const bash = "language-bash"
const markdown = "language-markdown"
const powershell = "language-powershell"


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
    for (let index = 0; index < classes.length; index++) {
        e.classList.add(classes[index]);
    }
    return e;
}


/**
 * generateDynamicId()
 *
 * Generates a unique dynamic ID string.
 *
 * This function creates a random ID by combining:
 * - Random numbers between 1 and 1,000,000
 * - Random alphanumeric strings
 *
 * The resulting ID is highly unlikely to duplicate,
 * making it suitable for use as a unique identifier.
 *
 * @returns {string} A unique dynamically generated ID
 */
function generateDynamicId() {
    return `${Math.floor((Math.random() * 999999) + 1)}${Math.random().toString(36)}${Math.floor((Math.random() * 999999) + 1)}${Math.random().toString(36)}${Math.floor((Math.random() * 999999) + 1)}`
}


/**
 * searchTable()
 *
 * Searches for a specific value in a table. The number of columns or rows does not matter.
 *
 * This function adds a 'keyup' event listener to the input field with the specified ID.
 * When the user enters text, the value is compared to the text in each row of the table.
 * Rows containing the entered value are displayed, while others are hidden.
 *
 * @param {string} inputFieldId - The ID of the input field (without a hashtag).
 * @param {string} tableId - The ID of the table (without a hashtag).
 */
function searchTable(inputFieldId, tableId) {
    $(document).ready(function () {
        $(`#${inputFieldId}`).on("keyup", function () {
            var value = $(this).val().toLowerCase();
            $(`#${tableId} tbody tr`).filter(function () {
                $(this).toggle($(this).text().toLowerCase().indexOf(value) > -1)
            });
        });
    });
}

/**
 * searchList : searches for a value specific in a list.
 *
 * @param {*} inputFieldId id of the input field (no hashtag)
 * @param {*} listId id of the list (no hashtag)
 */
function searchList(inputFieldId, listId) {
    $(document).ready(function () {
        $(`#${inputFieldId}`).on("keyup", function () {
            var value = $(this).val().toLowerCase();
            $(`#${listId} li`).filter(function () {
                $(this).toggle($(this).text().toLowerCase().indexOf(value) > -1)
            });
        });
    });
}

/**
 * initTableSortable()
 *
 * adds the possibility to sort ascending or descending based on a table column
 */
function initTableSortable() {
    let currentSortColumn = null;
    let sortDirection = 1; // 1 for ascending, -1 for descending

    // Function to sort the table
    function sortTable(table, columnIndex) {
        const rows = Array.from(table.tBodies[0].rows);

        if (currentSortColumn === columnIndex) {
            sortDirection *= -1; // Reverse sort direction
        } else {
            sortDirection = 1; // Default to ascending
        }

        currentSortColumn = columnIndex;

        rows.sort((rowA, rowB) => {
            const cellA = rowA.cells[columnIndex].innerText;
            const cellB = rowB.cells[columnIndex].innerText;

            if (!isNaN(cellA) && !isNaN(cellB)) {
                return (cellA - cellB) * sortDirection;
            }

            return cellA.localeCompare(cellB) * sortDirection;
        });

        // Update the table with sorted rows
        const tbody = table.tBodies[0];
        while (tbody.firstChild) {
            tbody.removeChild(tbody.firstChild);
        }

        tbody.append(...rows);

        // Update sort icons
        updateSortIcons(table, columnIndex);
    }

    // Function to update sort icons
    function updateSortIcons(table, columnIndex) {
        const headers = table.querySelectorAll("th .sort-icon");
        headers.forEach((icon, index) => {
            if (index === columnIndex) {
                icon.innerHTML = sortDirection === 1 ? "&#9650;" : "&#9660;";
            } else {
                icon.innerHTML = "&#9650;"; // Default to ascending icon
            }
        });
    }

    // Initialize the sorting functionality on all tables
    document.querySelectorAll("table").forEach(table => {
        table.querySelectorAll("th").forEach((header, index) => {
            // Add a span for the sort icon if not already present
            if (!header.querySelector(".sort-icon")) {
                const sortIcon = document.createElement("span");
                sortIcon.className = "sort-icon";
                sortIcon.innerHTML = "&#9650;"; // Default to ascending icon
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
    return str.replace(/&/g, "&amp;")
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
};

/**
 * dispatchInputEvent()
 *
 * Dispatches an input event on the specified element.
 */
function dispatchInputEvent(element) {
    element.dispatchEvent(new Event("input", {bubbles: true, cancelable: true}));
}

/**
 * dispatchChangeEvent()
 *
 * Dispatches an input event on the specified element.
 */
function dispatchChangeEvent(element) {
    const event = new Event("change", {bubbles: true, cancelable: true});
    element.dispatchEvent(event);
}

/**
 * dispatchChangeEvent()
 *
 * Dispatches an input event on the specified element.
 */
function dispatchClickEvent(element) {
    const event = new Event("click", {bubbles: true, cancelable: true});
    element.dispatchEvent(event);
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
    let tabsVsSorted = getTabsVsSorted()

    // initialize the virtual select element
    VirtualSelect.init({
        ele: '#cm-search-tab-general',
        options: tabsVsSorted["options"],
        search: true,
        labelRenderer: imageRendererTabs,
        selectedLabelRenderer: imageRendererTabs,
        placeholder: 'Select a tab to navigate...',
    });

    document.getElementById("cm-search-tab-general").addEventListener("change", function () {
        let selectedValue = this.value;

        // lookup the corresponding tab structure
        const tabStructure = lookupTabById(selectedValue)

        // Open the tabs from the outside in. activateTab() reports a missing nav-link instead of
        // throwing - the previous synthetic click chain called dispatchClickEvent(null) whenever an
        // entry in the tab map had no matching nav-link - and shown.bs.tab records the position.
        [tabStructure["layer_1"], tabStructure["layer_2"], tabStructure["layer_3"]]
            .filter(Boolean)
            .forEach(activateTab);
    })

}

function imageRendererTabs(data) {
    let prefix = '';

    const img_path = data.customData?.img_path?.toLowerCase();
    const label = data.customData?.label?.toLowerCase();

    // Create a temporary container to parse the HTML string
    const tempContainer = document.createElement('div');
    tempContainer.innerHTML = `
                    <div> 
                        <img src="${img_path}" style="width:20px;height:20px;margin-right:8px;vertical-align:middle;"> 
                        <span>${label}</span>
                    </div>
                `;

    // Get the complete prefix (now with highlighted code)
    prefix = tempContainer.innerHTML;

    return `${prefix}${data.label}`;
}

/**
 * initToolTip()
 *
 * initializes the bootstrap tooltip
 */
function initTooltip() {
    var tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    var tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl, {
            delay: {"show": 50, "hide": 50}
        });
    });

    document.addEventListener('show.bs.tooltip', function () {
        var activeTooltips = document.querySelectorAll('.tooltip.show');
        activeTooltips.forEach(function (tooltip) {
            tooltip.tooltip('hide');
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
        // Add event listener to each element
        element.addEventListener("click", function () {
            let controlRefreshState = element.getAttribute("data-control-refresh-active");
            let controlRefreshTbody = document.getElementById(element.value)

            if (controlRefreshState === "true") {
                element.classList.remove("btn-outline-danger")
                element.classList.add("btn-outline-primary")
                element.innerText = "Start refresh"
                element.setAttribute("data-control-refresh-active", "false");
                controlRefreshTbody.setAttribute("data-control-update", "false")

            } else if (controlRefreshState === "false") {
                element.classList.remove("btn-outline-primary")
                element.classList.add("btn-outline-danger")
                element.innerText = "Stop refresh"
                element.setAttribute("data-control-refresh-active", "true");
                controlRefreshTbody.setAttribute("data-control-update", "true")

            }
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
    // add onmouseenter (hover image)
    document.getElementById(elementId).addEventListener("mouseenter", function () {
        document.getElementById(elementId).src = `${prefix}${replaceImage}`
    })

    // add onmouseleave (standard image)
    document.getElementById(elementId).addEventListener("mouseleave", function () {
        document.getElementById(elementId).src = `${prefix}${image}`
    })
}

function replaceHoverByClass(className, prefix, image, replaceImage) {
    document.querySelectorAll(`.${className}`).forEach(element => {
        // add onmouseenter (hover image)
        element.addEventListener("mouseenter", function () {
            element.src = `${prefix}${replaceImage}`
            // update the pointer to indicate that it is clickable
            element.style.cursor = "pointer";
        })

        // add onmouseleave (standard image)
        element.addEventListener("mouseleave", function () {
            element.src = `${prefix}${image}`
            // reset the pointer to default
            element.style.cursor = "default";
        })
    })
}

/**
 * copyContentByClass()
 *
 * Copy content from elements using the 'copy-icon' and 'copy-icon-code' classes
 *
 */
function initCopyContentByClass() {
    document.addEventListener('click', function (event) {
            if (event.target.classList.contains('copy-icon') || event.target.classList.contains('copy-icon-code')) {
                if (activeCopyIcon) {
                    activeCopyIcon.src = "assets/icons/general/copy.png";
                }

                let img = event.target;
                activeCopyIcon = img;

                // Maintain the current position and other styles
                img.style.pointerEvents = "none";

                let container = event.target.closest('div');
                if (container) {
                    if (img.classList.contains('copy-icon')) {
                        let textarea = container.querySelector('textarea');
                        if (textarea) {
                            let textAreaText = textarea.value;
                            if (textAreaText.length === 0) {
                                createToast('Failed to copy - empty content', 3000, "error");
                            } else {
                                navigator.clipboard.writeText(textAreaText).then(() => {
                                    console.log('[*] Code copied to clipboard');
                                    createToast('Content has been copied successfully!', 3000);
                                }).catch(err => {
                                    console.error('[*] Could not copy code:', err);
                                });
                            }
                        }
                    } else if (img.classList.contains('copy-icon-code')) {
                        let preElement = container.querySelector('pre');
                        if (preElement) {
                            let codeElement = preElement.querySelector('code');
                            if (codeElement) {
                                // Check if line numbers are present (hljs-ln-code elements)
                                let codeLines = codeElement.querySelectorAll('.hljs-ln-code');
                                let codeText;

                                if (codeLines.length > 0) {
                                    // Extract text only from code lines, excluding line numbers
                                    codeText = Array.from(codeLines)
                                        .map(line => line.textContent)
                                        .join('\n');
                                } else {
                                    // Fallback to innerText if no line numbers present
                                    codeText = codeElement.innerText;
                                }

                                if (codeText.length === 0) {
                                    createToast('Failed to copy - empty content', 3000, "error");
                                    return;
                                } else {
                                    navigator.clipboard.writeText(codeText).then(() => {
                                        console.log('[*] Code copied to clipboard');
                                        createToast('Content has been copied successfully!', 3000);
                                    }).catch(err => {
                                        console.error('[*] Could not copy code:', err);
                                    });
                                }
                            }
                        }

                    }

                    img.src = "assets/icons/general/copy-success.png";
                    setTimeout(function () {
                        if (activeCopyIcon === img) {
                            img.src = "assets/icons/general/copy.png";
                            img.style.pointerEvents = "";
                            activeCopyIcon = null;
                        }
                    }, 2000);
                }
            }
        }
    )
    ;
}

let activeCopyIcon = null;

/**
 * initApplyPentestParameters()
 *
 * Initializes the "Apply Changes" button for pentest parameters.
 */
function initApplyPentestParameters() {
    // save the button as a local variable
    let button = document.getElementById(pentestParameterUpdateButtonId);

    // Add an event listener to the apply changes button
    button.addEventListener("click", function () {

        // save the original content of the button
        let originalContent = button.innerHTML;

        // change the content of the button to indicate that it is updating
        button.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>'
        button.setAttribute("disabled", "true");

        // wait 1.5 seconds before updating the button content
        setTimeout(() => {
            button.innerHTML = "Updated!";
            // wait another second before resetting the button content and removing the disabled attribute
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
 * replaces the pentest parameters in the given text with the values from localStorage
 * @param text
 * @returns {*}
 */
function replacePentestParameters(text) {
    // loop over pentest parameters
    Object.entries(pentestParameters).forEach(([id, placeholder]) => {
        text = text.replaceAll(placeholder, (localStorage.getItem(id) === "" ? placeholder : localStorage.getItem(id)));
    });
    return text
}

/**
 * Creates and displays a Bootstrap toast with the given message and options.
 *
 * @param {string} message - The message to be displayed inside the toast.
 * @param {number} [delay=3000] - The optional delay before the toast disappears (in milliseconds).
 */
function createToast(message, delay = 3000, icon = "success") {
    // Ensure there's a container for toasts at the bottom-right of the page
    let toastContainer = document.getElementById('toast-container');

    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toast-container';
        toastContainer.style.position = 'absolute';
        toastContainer.style.top = '20px';
        toastContainer.style.width = 'fit-content'; // Set width to fit content
        toastContainer.style.zIndex = '1050';
        toastContainer.style.left = '50%'; // Center horizontally
        toastContainer.style.transform = 'translateX(-50%)'; // Adjust for centering

        document.body.appendChild(toastContainer);
    }

    // Create a unique ID for the toast
    const toastId = `toast-${Date.now()}`;
    let usedIcon = icon === "success" ? "assets/icons/general/coloured/success-toast-icon.png" : "assets/icons/general/coloured/error-toast-icon.png";

    // Build the toast via DOM API so any caller-supplied message is treated as text, not HTML.
    const toastElement = document.createElement('div');
    toastElement.id = toastId;
    toastElement.className = 'toast';
    toastElement.setAttribute('role', 'alert');
    toastElement.setAttribute('aria-live', 'assertive');
    toastElement.setAttribute('aria-atomic', 'true');
    toastElement.setAttribute('data-bs-delay', String(delay));
    toastElement.style.borderRadius = '4px';

    const toastHeader = document.createElement('div');
    toastHeader.className = 'toast-header background-toast-header w-100';

    const messageWrap = document.createElement('div');
    messageWrap.style.wordWrap = 'break-word';
    messageWrap.style.overflowWrap = 'break-word';

    const iconImg = document.createElement('img');
    iconImg.src = usedIcon;
    iconImg.alt = 'icon';
    iconImg.style.cssText = 'width:20px;height:20px; margin-right:8px; vertical-align:middle;';

    messageWrap.appendChild(iconImg);
    messageWrap.appendChild(document.createTextNode(String(message)));
    toastHeader.appendChild(messageWrap);
    toastElement.appendChild(toastHeader);

    toastContainer.appendChild(toastElement);

    // Initialize the toast
    const toast = new bootstrap.Toast(toastElement);

    // Show the toast
    toast.show();

    // Automatically remove the toast after it disappears
    setTimeout(() => {
        toastElement.remove();
    }, delay);
}
