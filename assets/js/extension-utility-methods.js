const noCodeAvailable = "# no code available"
const noCodeAvailableLanguage = "language-bash"

const bash = "language-bash"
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
 * applySeeMoreToTableCells()
 *
 * updates the table cells in the given table body to have a max length of 300, if longer, the "see-more" will be shown
 *
 * @param {HTMLElement} tableBody - The table body element to apply the "see more" functionality to.
 */
function applySeeMoreToTableCells(tableBody) {
    const maxLength = 150;

    // Function to create "see more" and "see less" elements
    function createSeeMoreElement(fullText) {
        const shortText = fullText.slice(0, maxLength);

        const spanShort = document.createElement('span');
        spanShort.className = 'see-more-short';
        spanShort.textContent = shortText;

        const spanFull = document.createElement('span');
        spanFull.className = 'see-more-content';
        spanFull.textContent = fullText;

        const linkToggle = document.createElement('span');
        linkToggle.className = 'see-more';
        linkToggle.textContent = ' ...see more';

        linkToggle.addEventListener('click', () => {
            if (spanFull.style.display === 'none') {
                spanFull.style.display = 'inline';
                spanShort.style.display = 'none';
                linkToggle.textContent = ' see less';
            } else {
                spanFull.style.display = 'none';
                spanShort.style.display = 'inline';
                linkToggle.textContent = ' ...see more';
            }
        });

        const container = document.createElement('div');
        container.appendChild(spanShort);
        container.appendChild(spanFull);
        container.appendChild(linkToggle);

        // Initially show only the short text
        spanFull.style.display = 'none';

        return container;
    }

    // Apply the "see more" functionality to all table cells in the given table body
    tableBody.querySelectorAll('tr td').forEach(cell => {
        if (!cell.querySelector('.see-more')) {  // Check if "see more" has already been applied
            const cellText = cell.textContent.trim();
            if (cellText.length > maxLength) {
                const seeMoreElement = createSeeMoreElement(cellText);
                cell.innerHTML = ''; // Clear the cell content
                cell.appendChild(seeMoreElement);
            }
        }
    });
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
 * captureAndCopyCodeElementToClipboard()
 *
 * screenshot an code element with html2canvas
 */
function captureAndCopyCodeElementToClipboard(element, language) {
    // Create a deep clone of the original element
    const clone = buildCodeElement(element, language);
    clone.classList.remove("p-2")
    clone.classList.add("p-0")

    // Apply styles to the clone to ensure all content is visible
    clone.style.position += 'fixed';
    clone.style.top += '0';
    clone.style.left += '0';
    clone.style.overflow += 'visible'; // Ensure no content is hidden
    clone.style.zIndex += '-9999'; // Make sure the clone doesn't interfere with the layout
    clone.style.whiteSpace = 'pre-wrap'; // Preserve whitespace and wrap long lines

    // Append the clone to the body (off-screen)
    document.body.appendChild(clone);

    // Use html2canvas to capture the clone
    html2canvas(clone, {
        height: clone.scrollHeight
    }).then(function (canvas) {
        // Convert the canvas to a Blob
        canvas.toBlob(function (blob) {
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
 * build a table based of a object with the following structure:
 * if includehierarchy is
 *
 * @param dataArray array of objects : [{k:v, k2:v2}, {k:v, k2:v2}, {k:v, k2:v2}]
 * @param tableBodyId id of the tbody element
 * @param countId the count id of the object
 * @param includeHierarchy Hierarchy that is based off the
 */
function buildTableBodyFromObject(dataArray, tableBodyId, countId, includeHierarchy = false) {
    // Update the count element
    document.getElementById(countId).innerText = dataArray.length;

    // Get the table body element and its update attribute
    let tbody = document.getElementById(tableBodyId);
    let tbodyUpdate = tbody.getAttribute("data-control-update");

    if (tbodyUpdate === "true") {
        tbody.innerHTML = ""; // Clear the table body if update is true

        const removeQuotes = str => {
            return str.replace(/^"|"$/g, '');
        };

        if (includeHierarchy) {
            // Remove the first record and save it
            let firstRecord = dataArray.splice(0, 1)[0];

            // Sort the remaining items based on the first key's value in descending order
            let sortedItems = dataArray.sort((a, b) => {
                let keyA = removeQuotes(JSON.stringify(Object.values(a)[0])); // Convert to string and remove quotes
                let keyB = removeQuotes(JSON.stringify(Object.values(b)[0])); // Convert to string and remove quotes
                return keyB.localeCompare(keyA); // Descending order
            });

            // Reverse the order for DESCENDING insert (from latest to oldest)
            sortedItems.reverse();

            // Reinsert the first record at the beginning
            sortedItems.unshift(firstRecord);

            // Group items by the first key's value
            let groupedItems = {};
            sortedItems.forEach(item => {
                let key = removeQuotes(JSON.stringify(Object.values(item)[0])); // Convert to string and remove quotes
                if (!groupedItems[key]) {
                    groupedItems[key] = [];
                }
                groupedItems[key].unshift(item);
            });

            // Create rows and accordion structure
            Object.keys(groupedItems).forEach(key => {
                let group = groupedItems[key];

                // Create a row for the clickable element
                let mainRow = createElement("tr", []);
                let mainCell = createElement("td", ["btn-link"]);
                mainCell.style.cssText = "overflow-wrap: break-word; max-width: 200px; cursor: pointer;";
                mainCell.colSpan = Object.keys(group[0]).length; // Span across all columns
                mainCell.innerText = key; // key is already processed to remove quotes

                // Store the group in a data attribute for later retrieval
                mainCell.dataset.group = JSON.stringify(group);
                mainRow.appendChild(mainCell);
                tbody.appendChild(mainRow);

                // Add click event to toggle visibility of hidden rows and display table headers
                mainCell.addEventListener("click", () => {
                    let isExpanded = mainCell.dataset.expanded === "true";

                    // Toggle stripe classes to maintain the striped appearance
                    let toggleStripeClass = () => {
                        let rows = tbody.querySelectorAll("tr");
                        rows.forEach((row, index) => {
                            row.classList.toggle("striped", index % 2 === 0);
                        });
                    };

                    if (isExpanded) {
                        // If expanded, remove the additional rows
                        let nextRow = mainRow.nextElementSibling;
                        while (nextRow && nextRow.classList.contains("additional-row")) {
                            tbody.removeChild(nextRow);
                            nextRow = mainRow.nextElementSibling;
                        }

                        mainCell.dataset.expanded = "false";
                    } else {
                        let groupData = JSON.parse(mainCell.dataset.group);

                        // Add the table header (keys) first
                        let headerRow = createElement("tr", ["header-row", "additional-row"]);
                        Object.keys(groupData[0]).forEach(key => {
                            let headerCell = createElement("th", []);
                            headerCell.style.cssText = "overflow-wrap: break-word; max-width: 200px;";
                            headerCell.innerText = key;
                            headerRow.appendChild(headerCell);
                        });

                        // Insert the header row directly after the clicked row (mainRow)
                        tbody.insertBefore(headerRow, mainRow.nextSibling);

                        // Add the table content for each item
                        groupData.forEach(item => {
                            let additionalRow = createElement("tr", ["additional-row"]);
                            Object.entries(item).forEach(([key, value]) => {
                                let cell = createElement("td", []);
                                cell.style.cssText = "overflow-wrap: break-word; max-width: 200px;";
                                cell.innerText = removeQuotes(JSON.stringify(value)); // Convert value to string and remove quotes
                                additionalRow.appendChild(cell);
                            });

                            // Insert the additional row after the header row
                            tbody.insertBefore(additionalRow, headerRow.nextSibling);
                            headerRow = additionalRow; // Update headerRow to insert the next row after the current row
                        });

                        // Apply "see more" functionality to the newly added rows
                        applySeeMoreToTableCells(tbody);

                        mainCell.dataset.expanded = "true";
                    }

                    // Apply the striping again
                    toggleStripeClass();
                });
            });
        } else {
            // If includeHierarchy is false, simply add the rows without grouping
            dataArray.reverse();
            dataArray.forEach(item => {
                let row = createElement("tr", []);

                Object.entries(item).forEach(([key, value]) => {
                    let cell = createElement("td", []);
                    cell.style.cssText = "overflow-wrap: break-word; max-width: 200px;";
                    cell.innerText = removeQuotes(JSON.stringify(value)); // Convert value to string and remove quotes
                    row.appendChild(cell);
                });

                tbody.appendChild(row);
            });

            // Apply "see more" functionality
            applySeeMoreToTableCells(tbody);
        }
    }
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
        let tabstructure = lookupTabById(selectedValue)

        // open the bootstrap modal 1-by-1
        if (tabstructure["layer_1"] !== "") {
            let buttonL1 = document.querySelector("a[data-bs-toggle='tab'][href='#" + tabstructure["layer_1"].substring(1) + "']")
            dispatchClickEvent(buttonL1);

            if (tabstructure["layer_2"] !== "") {
                let buttonL2 = document.querySelector("a[data-bs-toggle='tab'][href='#" + tabstructure["layer_2"].substring(1) + "']")
                dispatchClickEvent(buttonL2);

                if (tabstructure["layer_3"] !== "") {
                    let buttonL3 = document.querySelector("a[data-bs-toggle='tab'][href='#" + tabstructure["layer_3"].substring(1) + "']")
                    dispatchClickEvent(buttonL3);
                }
            }
        }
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
 * initCopyContentByClass
 *
 * reset the content given in by class
 */
function initResetContentByClass() {
    document.querySelectorAll(".reset-button").forEach(element => {

        // retrieve the img element inside the 'element'
        let imgElement = element.querySelector('img');
        if (!imgElement) return; // Ensure img element exists before continuing

        // add an event listener for when it is clicked
        element.addEventListener("click", function () {
            browser.runtime.sendMessage({command: imgElement.getAttribute("data-reset-command")});

            if (imgElement.hasAttribute("data-reset-target")) {
                document.getElementById(imgElement.getAttribute("data-reset-target")).innerHTML = "";
            }

            if (imgElement.hasAttribute("data-reset-count-target")) {
                document.getElementById(imgElement.getAttribute("data-reset-count-target")).innerHTML = 0;
            }
        });

        // replace the image when a user enters
        element.addEventListener("mouseenter", function () {
            imgElement.src = "assets/icons/general/reset-hover.png";
        });

        // replace the image when a user leaves
        element.addEventListener("mouseout", function () {
            imgElement.src = "assets/icons/general/reset.png";
        });
    });
}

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

    // Toast HTML structure
    const toastHTML = `
    <div id="${toastId}" 
         class="toast" 
         role="alert" 
         aria-live="assertive" 
         aria-atomic="true" 
         data-bs-delay="${delay}" 
         style="border-radius: 4px;">
        <div class="toast-header background-toast-header w-100">
            <div style="word-wrap: break-word; overflow-wrap: break-word;">
                <img src="${usedIcon}" alt="icon" style="width:20px;height:20px; margin-right:8px; vertical-align:middle;">
                ${message}
            </div>
        </div>
    </div>
`;

    // Append the toast to the container
    toastContainer.insertAdjacentHTML('beforeend', toastHTML);

    // Initialize the toast
    const toastElement = document.getElementById(toastId);
    const toast = new bootstrap.Toast(toastElement);

    // Show the toast
    toast.show();

    // Automatically remove the toast after it disappears
    setTimeout(() => {
        toastElement.remove();
    }, delay);
}
