/* global AFRAME, THREE */

/**
 * Floating 3D info panel. Always faces the camera.
 * Public API:
 *   const panel = sceneEl.querySelector('#info-panel').components['info-panel'];
 *   panel.show(itemEntity, { title, description });
 *   panel.hide();
 */
AFRAME.registerComponent("info-panel", {
  init() {
    this._target = null;
    this._tmp = new THREE.Vector3();
    this._tmp2 = new THREE.Vector3();

    this.cameraEl = this.el.sceneEl.querySelector("#head");

    const closeEl = this.el.querySelector("#info-close");
    if (closeEl) {
      closeEl.addEventListener("click", (e) => {
        e.stopPropagation?.();
        this.hide();
      });
    }
  },

  show(targetEntity, info) {
    this._target = targetEntity;
    const titleEl = this.el.querySelector("#info-title");
    const descEl = this.el.querySelector("#info-desc");
    if (titleEl)
      titleEl.setAttribute("text", "value", info?.title || "(tanpa judul)");
    if (descEl)
      descEl.setAttribute(
        "text",
        "value",
        info?.description || "(belum ada deskripsi)"
      );

    this.el.setAttribute("visible", true);
    this._reposition(true);
  },

  hide() {
    this._target = null;
    this.el.setAttribute("visible", false);
  },

  _reposition(immediate) {
    if (!this._target || !this.cameraEl) return;
    const targetObj = this._target.object3D;
    const camObj = this.cameraEl.object3D;

    targetObj.getWorldPosition(this._tmp);
    camObj.getWorldPosition(this._tmp2);

    const dir = new THREE.Vector3().subVectors(this._tmp2, this._tmp);
    dir.y = 0;
    if (dir.lengthSq() < 0.0001) dir.set(0, 0, 1);
    dir.normalize();

    const offset = 0.9;
    const pos = new THREE.Vector3()
      .copy(this._tmp)
      .add(dir.multiplyScalar(offset));
    pos.y = Math.max(this._tmp.y + 0.6, camObj.position.y);

    if (immediate) {
      this.el.object3D.position.copy(pos);
    } else {
      this.el.object3D.position.lerp(pos, 0.18);
    }

    this.el.object3D.lookAt(this._tmp2);
  },

  tick() {
    if (!this.el.getAttribute("visible")) return;
    this._reposition(false);
  }
});
