class Modal {
    constructor(modalId, imgSrc, imgSrcHover, width, height, hoverText, modalHeaderText = null) {
        this.modalId = modalId;
        this.imgSrc = imgSrc;
        this.imgSrcHover = imgSrcHover;
        this.width = width;
        this.height = height;
        this.hoverText = hoverText;
        this.modalHeaderText = modalHeaderText
    }

    /**
     * #buildModalButton()
     *
     * the image button that opens the modal, with a hover image and an optional tooltip
     */
    #buildModalButton() {
        let a = createElement("a", [])
        a.setAttribute("href", `#${this.modalId}`)
        a.style.cssText = `height: ${this.height}px !important; width: ${this.width}px !important;`

        let img = createElement("img", [])
        img.setAttribute("src", this.imgSrc)
        img.style.cssText = `width: ${this.width}px !important; height: ${this.height}px !important;`

        if (this.hoverText) {
            img.setAttribute("data-bs-toggle", "tooltip")
            img.setAttribute("data-bs-placement", "right")
            img.setAttribute("title", this.hoverText)
        }

        img.addEventListener("mouseover", () => {
            img.src = this.imgSrcHover
        })
        img.addEventListener("mouseout", () => {
            img.src = this.imgSrc
        })

        a.appendChild(img)

        return a;
    }

    /**
     * #opensModal()
     *
     * makes the element open the modal through the bootstrap data api, which passes the element on
     * as the relatedTarget of the show event
     */
    #opensModal(element) {
        element.setAttribute("data-bs-target", `#${this.modalId}`)
        element.setAttribute("data-bs-toggle", "modal")
        return element
    }

    /**
     * buildModal()
     *
     * build a modal using bootstrap modal structure, and return what opens it: the image button, or
     * the given trigger instead (e.g. a menu item), for which the image settings are not needed
     */
    buildModal(modalBodyContent, trigger = null) {
        let divContainer = createElement("div", ["modal", "fade"])
        let modalDialog = createElement("div", ["modal-dialog", "modal-dialog-centered"])
        let modalContent = createElement("div", ["modal-content"])
        let modalHeader = createElement("div", ["modal-header"])
        let modalBody = createElement("div", ["modal-body", "p-1"])
        let headerText = createElement("h5", ["modal-title"])
        let modalCloseBtn = createElement("button", ["btn-close", "btn-close-white"])

        divContainer.setAttribute("id", this.modalId)
        divContainer.setAttribute("tabindex", "-1")
        divContainer.setAttribute("aria-labelledby", `${this.modalId}-label`)
        divContainer.setAttribute("aria-hidden", "true")

        headerText.setAttribute("id", `${this.modalId}-label`)
        headerText.innerText = this.modalHeaderText == null ? this.hoverText : this.modalHeaderText;

        modalCloseBtn.setAttribute("type", "button")
        modalCloseBtn.setAttribute("data-bs-dismiss", "modal")
        modalCloseBtn.setAttribute("aria-label", "Close")

        // Set fullscreen styles (keeping rounded borders)
        // the body is zoomed (see --popup-scale in main.css), so convert viewport px to unzoomed px
        const zoom = getPopupZoom()
        modalDialog.style.maxWidth = "none"
        modalDialog.style.margin = "0"
        modalDialog.style.width = `${window.innerWidth / zoom}px`
        modalDialog.style.height = `${window.innerHeight / zoom}px`

        modalContent.style.cssText = "height: 100%; width: 100%;"
        modalBody.style.cssText = "height: calc(100% - 60px); overflow-y: auto;"

        modalBody.appendChild(modalBodyContent)
        modalHeader.appendChild(headerText)
        modalHeader.appendChild(modalCloseBtn)

        modalContent.appendChild(modalHeader)
        modalContent.appendChild(modalBody)

        modalDialog.appendChild(modalContent)
        divContainer.appendChild(modalDialog)

        // the open modal is stored, so it can be reopened with the popup
        divContainer.addEventListener('shown.bs.modal', () => localStorage.setItem('activeModal', this.modalId));
        divContainer.addEventListener('hidden.bs.modal', () => localStorage.setItem('activeModal', ""));

        document.getElementById("modal-container").appendChild(divContainer)

        return this.#opensModal(trigger ?? this.#buildModalButton())
    }

}