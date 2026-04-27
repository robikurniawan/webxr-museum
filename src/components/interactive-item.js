/* global AFRAME, THREE */

/**
 * Marks an entity as a gallery item.
 * - Loads its glTF model and adds 'clickable' to descendants for raycasting.
 * - Click in VIEW mode -> open info panel.
 * - Click in EDIT mode -> open item editor.
 * - On VR controller grab -> attach to controller; while attached, joystick rotates / scales.
 */
AFRAME.registerComponent("interactive-item", {
  schema: {
    itemId: { type: "string", default: "" },
    title: { type: "string", default: "" },
    description: { type: "string", default: "" }
  },

  init() {
    this.el.classList.add("clickable");
    this.el.classList.add("vr-item");

    this._onModelLoaded = () => {
      const mesh = this.el.getObject3D("mesh");
      if (!mesh) return;
      mesh.traverse((node) => {
        if (node.isMesh) {
          node.userData.itemId = this.data.itemId;
          if (!node.el) node.el = this.el;
        }
      });
    };
    this.el.addEventListener("model-loaded", this._onModelLoaded);

    this._onClick = (evt) => {
      if (!evt.detail) return;
      const editor = window.__galleryAPI;
      if (!editor) return;
      if (editor.isItemDragging?.()) return;
      evt.stopPropagation?.();
      if (editor.getMode() === "edit") {
        editor.openItemEditor(this.el);
      } else {
        editor.openInfoPanel(this.el);
      }
    };
    this.el.addEventListener("click", this._onClick);
  },

  update(oldData) {
    if (oldData.title !== this.data.title || oldData.description !== this.data.description) {
      const editor = window.__galleryAPI;
      if (editor) editor.refreshInfoPanelIfShowing(this.el);
    }
  },

  remove() {
    this.el.removeEventListener("model-loaded", this._onModelLoaded);
    this.el.removeEventListener("click", this._onClick);
  }
});
