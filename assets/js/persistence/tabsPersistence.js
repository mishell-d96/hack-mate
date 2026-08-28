// A tab position is stored PER NAV GROUP, not per layer. The three global layer slots could only
// remember one layer-2 and one layer-3 tab for the whole popup, so opening a different layer-1 tab
// discarded the position of every other one, and the pentest parameters modal - an independent tab
// group - fought the normal sub tabs over the same slot.
const TAB_POSITION_KEY_PREFIX = "tab-position:";

// group name for the layer-1 navigation, which has no parent tab
const TAB_ROOT_GROUP = "root";

// the pre-rewrite keys, migrated once by migrateLegacyTabPositions()
const LEGACY_TAB_POSITION_KEYS = ["layer_1_tab", "layer_2_tab", "layer_3_tab"];

/**
 * initTabPersistence()
 *
 * Remembers where the user is in the tab hierarchy, so reopening the popup - which rebuilds the
 * whole document - puts them back. Each nav group keeps its own position.
 */
function initTabPersistence() {
    migrateLegacyTabPositions();

    // One delegated listener instead of one per nav-link. Bootstrap fires shown.bs.tab on the <a>
    // AFTER it has switched the pane, so this handler never decides *whether* a tab may open - it
    // only records where the user ended up. A nav-link that is missing from the tab map therefore
    // still works normally instead of silently failing to switch.
    document.addEventListener("shown.bs.tab", handleTabShown);

    restoreTabPositions();
    reportUnregisteredTabs();
}

/**
 * handleTabShown()
 *
 * Records the position of the tab bootstrap has just opened, and moves the highlight within that
 * tab's own nav group.
 * @param event the shown.bs.tab event
 */
function handleTabShown(event) {
    const tabElement = event.target.closest('a[data-bs-toggle="tab"]');
    if (!tabElement) {
        return;
    }

    // the highlight is plain dom bookkeeping, so it has to work for every tab, mapped or not
    highlightTabWithin(tabElement);

    const groupName = tabGroupIndex[tabElement.getAttribute("href")];
    if (!groupName) {
        // reportUnregisteredTabs() already named it once at startup, do not repeat it per click
        return;
    }

    writeToLocalStorage(tabPositionKey(groupName), tabElement.getAttribute("href"));
}

/**
 * restoreTabPositions()
 *
 * Reopens the stored tab of every group. Because the groups are independent, returning to a
 * layer-1 tab now returns to the sub tab that was last used *inside that tab*.
 */
function restoreTabPositions() {
    tabGroupNamesByDepth().forEach(function (groupName) {
        const group = tabGroups[groupName];
        const storedTab = localStorage.getItem(tabPositionKey(groupName));

        if (group.tabs.includes(storedTab)) {
            activateTab(storedTab);
            return;
        }

        // index.html marks a default active pane for every sub group but not for layer 1,
        // so only the root group needs an explicit fallback
        if (groupName === TAB_ROOT_GROUP) {
            activateTab(group.tabs[0]);
        }
    });
}

/**
 * activateTab()
 *
 * Activate a tab by tabId
 * @param tabId
 * @returns {boolean} whether a nav-link for the given tab id exists
 */
function activateTab(tabId) {
    const tabElement = document.querySelector(`a[data-bs-toggle="tab"][href="${tabId}"]`);

    if (!tabElement) {
        console.warn(`No nav-link found for tab '${tabId}'`);
        return false;
    }

    // bootstrap makes Tab.show() a no-op when the element already carries 'active', and index.html
    // marks a handful of nav-links active by hand - so the highlight is applied here too instead of
    // relying on the shown.bs.tab handler, which would not fire for those.
    new bootstrap.Tab(tabElement).show();
    highlightTabWithin(tabElement);
    return true;
}

/**
 * highlightTabWithin()
 *
 * Marks a tab as the selected one inside its OWN nav group and clears the highlight from its
 * siblings. Scoped through the dom, so it needs no knowledge of layers and cannot leak into a
 * nested nav. 'border-vscode-blue' is ours; bootstrap only manages 'active'.
 * @param tabElement the nav-link that is now open
 */
function highlightTabWithin(tabElement) {
    const navContainer = tabElement.closest(".nav");

    if (navContainer) {
        navContainer.querySelectorAll(".nav-link").forEach(function (navLink) {
            // only the tabs that belong to THIS nav group, never one of a nested nav
            if (navLink.closest(".nav") === navContainer) {
                navLink.classList.remove("active", "border-vscode-blue");
            }
        });
    }

    tabElement.classList.add("active", "border-vscode-blue");
}

/**
 * migrateLegacyTabPositions()
 *
 * One-off move from the three global layer slots to the per-group keys, so an update does not throw
 * the user back to the first tab. The legacy keys are dropped afterwards, so this runs at most once.
 */
function migrateLegacyTabPositions() {
    LEGACY_TAB_POSITION_KEYS.forEach(function (legacyKey) {
        const storedTab = localStorage.getItem(legacyKey);
        localStorage.removeItem(legacyKey);

        const groupName = storedTab ? tabGroupIndex[storedTab] : null;
        if (!groupName) {
            return;
        }

        // never overwrite a position the new scheme has already recorded
        const key = tabPositionKey(groupName);
        if (localStorage.getItem(key) === null) {
            writeToLocalStorage(key, storedTab);
        }
    });
}

/**
 * reportUnregisteredTabs()
 *
 * Startup guard. The tab maps are the single source of truth for tab positions, so a nav-link that
 * is missing from them silently loses its position, and a map entry without a nav-link is dead
 * weight that also breaks the tab search. Both are reported once, by id only.
 */
function reportUnregisteredTabs() {
    const tabHrefs = Array.from(document.querySelectorAll('a[data-bs-toggle="tab"][href]'))
        .map(anchor => anchor.getAttribute("href"));

    const unregistered = tabHrefs.filter(href => !tabGroupIndex[href]);
    if (unregistered.length) {
        console.warn("Nav-links missing from the tab map, their position is not remembered:", unregistered);
    }

    const dangling = Object.keys(tabGroupIndex).filter(href => !tabHrefs.includes(href));
    if (dangling.length) {
        console.warn("Tab map entries without a nav-link:", dangling);
    }
}

/**
 * tabGroupName()
 *
 * The name a set of sibling tabs is stored under: the href of their parent tab or container without
 * the leading '#', or TAB_ROOT_GROUP for the layer-1 navigation.
 * @param parentHref href of the parent tab, or null for the layer-1 navigation
 * @returns {string}
 */
function tabGroupName(parentHref) {
    return parentHref ? parentHref.substring(1) : TAB_ROOT_GROUP;
}

/**
 * tabPositionKey()
 *
 * @param groupName the nav group
 * @returns {string} the local storage key holding that group's position
 */
function tabPositionKey(groupName) {
    return TAB_POSITION_KEY_PREFIX + groupName;
}

/**
 * getTabGroups()
 *
 * Derives one group per nav container from the tab maps, so the maps stay the single source of
 * truth and nothing has to be hand-maintained per layer.
 * @returns {Object<string, {parent: string|null, tabs: string[]}>}
 */
function getTabGroups() {
    const groups = {};

    function collect(node, parentHref) {
        const groupName = tabGroupName(parentHref);

        Object.keys(node).forEach(function (href) {
            // skip the "name"/"img_path" metadata that sits next to the child tabs
            if (!href.startsWith("#")) {
                return;
            }

            if (!groups[groupName]) {
                groups[groupName] = {parent: parentHref, tabs: []};
            }

            groups[groupName].tabs.push(href);
            collect(node[href], href);
        });
    }

    // the top level of tabsSorted IS the layer-1 navigation
    collect(tabsSorted, null);

    // the top level of tabsDetached is a container rather than a clickable tab, so each of its
    // entries opens its own group
    Object.keys(tabsDetached).forEach(function (containerHref) {
        collect(tabsDetached[containerHref], containerHref);
    });

    return groups;
}

/**
 * getTabGroupIndex()
 *
 * tab href -> group name, so a tab that was opened resolves to its one slot directly.
 * @returns {Object<string, string>}
 */
function getTabGroupIndex() {
    const index = {};

    Object.keys(tabGroups).forEach(function (groupName) {
        tabGroups[groupName].tabs.forEach(function (href) {
            index[href] = groupName;
        });
    });

    return index;
}

/**
 * tabGroupDepth()
 *
 * How deeply a group is nested, used to restore a parent group before the groups inside it.
 * @param groupName the nav group
 * @returns {number}
 */
function tabGroupDepth(groupName) {
    let depth = 0;
    let parentHref = tabGroups[groupName].parent;

    while (parentHref && tabGroupIndex[parentHref]) {
        depth += 1;
        parentHref = tabGroups[tabGroupIndex[parentHref]].parent;
    }

    return depth;
}

/**
 * tabGroupNamesByDepth()
 *
 * @returns {string[]} every group name, parents before the groups nested inside them
 */
function tabGroupNamesByDepth() {
    return Object.keys(tabGroups).sort(function (a, b) {
        return tabGroupDepth(a) - tabGroupDepth(b);
    });
}

/**
 * getTabsVsSorted()
 *
 * Get all tabs sorted for VirtualSelect
 * @returns {{options: *[]}}
 */
function getTabsVsSorted() {
    let tabs = {
        options: [],
    }

    Object.keys(tabsSorted).forEach(function (key) {

        // layer 2
        Object.keys(tabsSorted[key]).forEach(function (subkey) {
            if (subkey.startsWith("#")) {
                let l2_object = {
                    // label: tabsSorted[key][subkey]["name"],
                    value: subkey,
                    alias: tabsSorted[key][subkey]["name"],
                    customData: {     // ← store your extra data here
                        label: tabsSorted[key][subkey]["name"],
                        img_path: tabsSorted[key][subkey]["img_path"]
                    }
                }
                tabs["options"].push(l2_object);

                // layer 3
                Object.keys(tabsSorted[key][subkey]).forEach(function (subsubkey) {
                    if (subsubkey.startsWith("#")) {
                        let l3_object = {
                            // label: tabsSorted[key][subkey][subsubkey]["name"],
                            value: subsubkey,
                            alias: tabsSorted[key][subkey][subsubkey]["name"],
                            customData: {     // ← store your extra data here
                                label: tabsSorted[key][subkey][subsubkey]["name"],
                                img_path: tabsSorted[key][subkey][subsubkey]["img_path"],

                            }
                        }

                        // add the L3 object
                        tabs["options"].push(l3_object);

                        // filter out the L2 object, since this will instantly activate the first l3 element
                        tabs["options"] = tabs["options"].filter(item => item.value !== subkey);
                    }
                });
            }
        });
    });
    return tabs;
}

/**
 * lookupTabById()
 *
 * Lookup the tab structure by tab id
 * @param selectedTab
 * @returns {{layer_3: string, layer_2: string, layer_1: string}}
 */
function lookupTabById(selectedTab) {
    let selectedTabStructure = {
        layer_1: "",
        layer_2: "",
        layer_3: ""
    }

    // lookup the tab structure based on the layer
    Object.keys(tabsSorted).forEach(function (key) {
        Object.keys(tabsSorted[key]).forEach(function (subkey) {
            // "name" and "img_path" sit next to the child tabs; without this guard the loop below
            // iterated the character indices of those strings
            if (!subkey.startsWith("#")) {
                return;
            }

            if (subkey === selectedTab) {
                selectedTabStructure.layer_1 = key
                selectedTabStructure.layer_2 = subkey
            }

            Object.keys(tabsSorted[key][subkey]).forEach(function (subsubkey) {
                if (subsubkey === selectedTab) {
                    selectedTabStructure.layer_1 = key
                    selectedTabStructure.layer_2 = subkey
                    selectedTabStructure.layer_3 = subsubkey
                }
            })
        })
    })

    return selectedTabStructure
}

// Define the tabs for each layer
const tabsSorted = {
    "#tab1": {
        "name": "General Tooling",
        // subtabs

        "#encode_decode": {
            "name": "Encode / Decode",
            "img_path": "assets/icons/navbar/tab-1-gen-tooling/encode_decode.png"
        },
        "#hashing": {
            "name": "Hashing",
            "img_path": "assets/icons/navbar/tab-1-gen-tooling/hashing.png"
        },
        "#formatter": {
            "name": "Code formatter",
            "img_path": "assets/icons/navbar/tab-1-gen-tooling/formatter.png"
        },
        "#general-tooling-code-highlighter-content": {
            "name": "Code highlighter",
            "img_path": "assets/icons/navbar/tab-1-gen-tooling/code-highlighting.png"
        },
        "#general-tooling-code-obfuscation-content": {
            "name": "Code obfuscation",
            "img_path": "assets/icons/navbar/tab-1-gen-tooling/code-obfuscation.png"
        }
    },
    "#tab2": {
        "name": "Enumeration Tooling",
        // subtabs

        "#enum-tooling-spider": {
            "name": "Website spider",
            "img_path": "assets/icons/navbar/tab-2-enum-tooling/spider.png"
        },
        "#enum-tooling-toolbox": {
            "name": "Website enumeration toolbox",
            "img_path": "assets/icons/navbar/tab-2-enum-tooling/toolbox.png"
        },
        "#enum-tooling-iframe-checker": {
            "name": "iFrame Checker",
            "img_path": "assets/icons/navbar/tab-2-enum-tooling/frame.png"
        },
        "#enum-tooling-google-dork-content": {
            "name": "Google Dorking",
            "img_path": "assets/icons/navbar/tab-2-enum-tooling/google-dork.png"
        },
        "#enum-tooling-monitor": {
            "name": "Website monitoring",
            "img_path": "assets/icons/navbar/tab-2-enum-tooling/monitoring/monitor.png",

            "#enum-tooling-cookie-monitor-tab": {
                "name": "Cookie Monitor",
                "img_path": "assets/icons/navbar/tab-2-enum-tooling/subtab-5-monitor/cookie-monitor.png"
            },
            "#enum-tooling-postmessage-monitor-tab": {
                "name": "PostMessage Monitor",
                "img_path": "assets/icons/navbar/tab-2-enum-tooling/subtab-5-monitor/postmessage-monitor.png"
            },
        },

    },
    "#tab3": {
        "name": "Exploit Assistant",
        // subtabs
        "#exploit-assistant-sql-injection": {
            "name": "SQL Injection",
            "img_path": "assets/icons/navbar/tab-3-exploit-assistant/sql-injection.png",

            "#exploit-assistant-sqli-payloads-tab": {
                "name": "SQLi Payloads",
                "img_path": "assets/icons/navbar/tab-3-exploit-assistant/payload.png"
            },
            "#exploit-assistant-sqli-cheat-sheet-tab": {
                "name": "SQLi Cheat Sheet",
                "img_path": "assets/icons/navbar/tab-3-exploit-assistant/cheat-sheet.png"
            },

        },
        "#exploit-assistant-xss": {
            "name": "Cross-Site Scripting (XSS)",
            "img_path": "assets/icons/navbar/tab-3-exploit-assistant/xss.png",

            "#exploit-assistant-xss-cheat-sheet-tab": {
                "name": "XSS Cheat Sheet",
                "img_path": "assets/icons/navbar/tab-3-exploit-assistant/cheat-sheet.png"
            },
            "#exploit-assistant-xss-payloads-tab": {
                "name": "XSS Payloads",
                "img_path": "assets/icons/navbar/tab-3-exploit-assistant/payload.png"
            },
        },
        "#exploit-assistant-command-injection-fi": {
            "name": "Command Injection",
            "img_path": "assets/icons/navbar/tab-3-exploit-assistant/command-injection-fi.png",

            "#exploit-assistant-command-injection-fi-cheat-sheet-tab": {
                "name": "Command Injection Cheat Sheet",
                "img_path": "assets/icons/navbar/tab-3-exploit-assistant/cheat-sheet.png"
            },

        },
        "#exploit-assistant-forgery-checker": {
            "name": "Forgery assistant",
            "img_path": "assets/icons/navbar/tab-3-exploit-assistant/forgery.png",

            "#exploit-assistant-forgery-checker-ssrf-cheat-sheet-tab": {
                "name": "SSRF Cheat Sheet",
                "img_path": "assets/icons/navbar/tab-3-exploit-assistant/cheat-sheet.png"

            },

        },
        "#exploit-assistant-file-upload": {
            "name": "File Upload",
            "img_path": "assets/icons/navbar/tab-3-exploit-assistant/file-upload.png",

            "#exploit-assistant-file-upload-cheat-sheet-tab": {
                "name": "File Upload Cheat Sheet",
                "img_path": "assets/icons/navbar/tab-3-exploit-assistant/cheat-sheet.png"
            },
        },
    },
    "#tab4": {
        "name": "Shell Assistant",
        // subtabs
        "#shell-assistant-reverse-shells": {
            "name": "Reverse Shells",
            "img_path": "assets/icons/navbar/tab-4-shell-assistant/reverse-shell.png"
        },
        "#shell-assistant-bind-shells": {
            "name": "Bind Shells",
            "img_path": "assets/icons/navbar/tab-4-shell-assistant/bind-shell.png"
        },
        "#shell-assistant-transfer-methods": {
            "name": "File Transfer Methods",
            "img_path": "assets/icons/navbar/tab-4-shell-assistant/transfer-methods.png"
        }


    },
    "#tab5": {
        "name": "Checklist Assistant",
        // subtabs
        "#checklist-assistant-web-checklist": {
            "name": "Web Application Checklist",
            "img_path": "assets/icons/navbar/tab-5-checklist-assistant/general/protocols-general.png",

            "#checklist-assistant-protocol-general-check-content": {
                "name": "Checklist by Protocol",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/protocols/protocols-checklist.png"
            },

            "#checklist-assistant-web-api-check-content": {
                "name": "API Checklist",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/protocols/web-pentest-api.png"
            },
            "#checklist-assistant-web-general-check-content": {
                "name": "Web general Checklist",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/protocols/web-pentest-general.png"
            },
        },
        "#checklist-assistant-linux-os-checklist": {
            "name": "Linux OS Checklist",
            "img_path": "assets/icons/navbar/tab-5-checklist-assistant/linux.png",

            "#checklist-assistant-linux-privesc-content": {
                "name": "Linux Privilege Escalation",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/privesc.png"
            },
        },
        "#checklist-assistant-windows-os-checklist": {
            "name": "Windows OS Checklist",
            "img_path": "assets/icons/navbar/tab-5-checklist-assistant/windows.png",

            "#checklist-assistant-windows-privesc-content": {
                "name": "Windows privilege escalation checklist",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/privesc.png"
            },

            "#checklist-assistant-windows-ad-content": {
                "name": "Windows Active Directory checklist",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/windows/AD.png"
            },

            "#checklist-assistant-windows-post-exploitation-content": {
                "name": "Windows post-exploitation checklist",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/windows/windows-post-exploitation.png"
            },
        },
        "#checklist-assistant-osint-checklist": {
            "name": "OSINT Checklist",
            "img_path": "assets/icons/navbar/tab-5-checklist-assistant/osint.png",

            "#checklist-assistant-osint-check-content": {
                "name": "OSINT General Checklist",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/osint/web.png"
            },
            "#checklist-assistant-osint-dark-web-check-content": {
                "name": "Dark Web Checklist",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/osint/dark-web.png"
            }
        },
        "#checklist-assistant-stuck-checklist": {
            "name": "I'm stuck Checklist",
            "img_path": "assets/icons/navbar/tab-5-checklist-assistant/stuck.png",

            "#checklist-assistant-stuck-content": {
                "name": "general 'I'm stuck' checklist",
                "img_path": "assets/icons/navbar/tab-5-checklist-assistant/stuck.png"
            },
        }
    },
    "#tab6":
        {
            "name":
                "Useful Commands & Tools",
            // subtabs

            "#useful-commands-linux-vs-windows-content":
                {
                    "name":
                        "Linux vs Windows Commands",
                    "img_path":
                        "assets/icons/navbar/tab-6-useful-commands/linux-vs-windows.png"
                }
            ,

            "#useful-commands-adds-techniques-content":
                {
                    "name":
                        "ADDS Techniques",
                    "img_path":
                        "assets/icons/navbar/tab-6-useful-commands/AD-techniques.png"
                }
            ,
            "#useful-commands-cloud-techniques-content":
                {
                    "name":
                        "Cloud Techniques",
                    "img_path":
                        "assets/icons/navbar/tab-6-useful-commands/cloud-techniques.png"
                }
            ,

            "#useful-commands-web-techniques-content":
                {
                    "name":
                        "Web techniques",
                    "img_path":
                        "assets/icons/navbar/tab-6-useful-commands/web-techniques.png"
                }
            ,

            "#useful-commands-wireless-techniques-content":
                {
                    "name":
                        "Wireless techniques",
                    "img_path":
                        "assets/icons/navbar/tab-6-useful-commands/wireless-techniques.png"
                }
            ,

            "#useful-tools-pentesting-content":
                {
                    "name":
                        "Pentesting Tools",
                    "img_path":
                        "assets/icons/navbar/tab-6-useful-commands/pentest-tools.png"
                }
            ,

            "#useful-commands-command-converter-content":
                {
                    "name":
                        "Command Converter",
                    "img_path":
                        "assets/icons/navbar/tab-6-useful-commands/command-converter.png"
                }


        }
    ,
    "#tab7":
        {
            "name": "Resources",
            // subtabs
            "#resources-table-overview-content-1":
                {
                    "name": "Resources Overview",
                    "img_path": "assets/icons/navbar/tab-7-resources/tab-7-resources.png"

                }
        }
    ,
}
// Tab groups that live outside the main navigation. Same nesting shape as tabsSorted, but the top
// level is the *container* rather than a clickable tab. Kept separate from tabsSorted because
// getTabsVsSorted() turns that map into the tab search options, and these panes are not navigable
// from there - they only exist while their modal is open.
const tabsDetached = {
    "#pentest-parameters-modal": {
        "name": "Pentest parameters",

        "#pentest-parameters-general-content": {
            "name": "General parameters"
        },
        "#pentest-parameters-AD-content": {
            "name": "Active Directory parameters"
        },
        "#pentest-parameters-wifi-content": {
            "name": "Wi-Fi parameters"
        }
    }
};

const tabGroups = getTabGroups();
const tabGroupIndex = getTabGroupIndex();