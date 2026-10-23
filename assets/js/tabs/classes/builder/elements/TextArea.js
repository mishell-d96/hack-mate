class TextArea {
    constructor(id, rowCount) {
        this.id = id;
        this.rowCount = rowCount;
    }

    /**
     * buildTextArea()
     *
     * builds a textarea with a copy icon in its bottom-right corner
     * @returns {HTMLElement}
     */
    buildTextArea() {
        const textArea = createElement('textarea', ['form-control']);
        textArea.id = this.id;
        textArea.rows = this.rowCount;
        textArea.style.cssText = 'width: 100%; padding-right:40px;';

        const wrapper = createElement('div', ["position-relative", "d-flex"]);
        wrapper.appendChild(textArea);
        wrapper.appendChild(this.#buildCopyIcon());

        const divContainer = createElement('div', ['form-group']);
        divContainer.appendChild(wrapper);
        return divContainer;
    }

    #buildCopyIcon() {
        const a = createElement("a", []);
        const img = createElement("img", ["copy-icon"]);

        img.src = 'assets/icons/general/copy.png';
        img.style.cssText = 'position: absolute; bottom: 5px; right: 5px;height: 25px; width: 25px;';
        img.setAttribute("alt", "Copy");

        a.appendChild(img);
        return a
    }
}