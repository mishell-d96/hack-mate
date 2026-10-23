class ResourceList {
    constructor(jsonResourceList, containerId) {
        this.jsonResourceList = jsonResourceList;
        this.containerId = containerId;
        this.build();
    }

    /**
     * build()
     *
     * one table row per resource: its number, its description and its links
     */
    build() {
        const container = document.getElementById(this.containerId);
        if (!container) {
            console.error(`Container with ID ${this.containerId} not found.`);
            return;
        }

        this.jsonResourceList.forEach((resource, index) => {
            const tdIndex = createElement("td", []);
            tdIndex.textContent = index + 1;

            const tdDescription = createElement("td", ["w-50"]);
            tdDescription.textContent = resource.description;

            const linkList = createElement("ul", ["m-0", "p-0", "list-unstyled"]);
            resource["remote_links"].forEach(remoteLink => {
                const link = createElement("a", []);
                link.setAttribute("data-bs-toggle", "tooltip");
                link.setAttribute("data-bs-title", remoteLink.tooltip);
                link.textContent = remoteLink.name;
                link.href = remoteLink.url;

                const li = createElement("li", []);
                li.appendChild(link);
                linkList.appendChild(li);
            });

            const tdLinks = createElement("td", []);
            tdLinks.appendChild(linkList);

            const tr = createElement("tr", []);
            tr.append(tdIndex, tdDescription, tdLinks);
            container.appendChild(tr);
        });
    }
}