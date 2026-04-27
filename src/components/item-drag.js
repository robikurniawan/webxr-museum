/* global AFRAME, THREE */

/**
 * Desktop drag-to-move for placed gallery items.
 *
 * Attached to <a-scene>. Active only while the gallery is in "edit" mode and
 * not in immersive VR (in VR the controller-grabber handles manipulation).
 *
 * Behaviour:
 *  - Mouse-down on an item arms a potential drag.
 *  - Once the cursor moves past `threshold` pixels, drag begins; the item's
 *    position follows the cursor's intersection with the room mesh in real time.
 *  - Mouse-up commits the new position via the gallery API and suppresses the
 *    synthetic click that would otherwise re-open the editor.
 *  - If the cursor never moves past the threshold, the press is treated as a
 *    plain click and the regular click handlers fire normally.
 */
AFRAME.registerComponent("item-drag-manager", {
  schema: {
    threshold: { type: "number", default: 5 },
    cameraEl: { type: "selector", default: "#head" },
    roomEl: { type: "selector", default: "#room-entity" },
    itemsEl: { type: "selector", default: "#items-root" }
  },

  init() {
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();

    this._pressedItem = null;
    this._pressStart = null;
    this._dragging = false;
    this._inVR = false;

    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onEnterVR = () => {
      this._inVR = true;
      this._cancelDrag();
    };
    this._onExitVR = () => {
      this._inVR = false;
    };

    window.addEventListener("mousedown", this._onMouseDown);
    window.addEventListener("mousemove", this._onMouseMove);
    window.addEventListener("mouseup", this._onMouseUp);
    this.el.addEventListener("enter-vr", this._onEnterVR);
    this.el.addEventListener("exit-vr", this._onExitVR);
  },

  remove() {
    window.removeEventListener("mousedown", this._onMouseDown);
    window.removeEventListener("mousemove", this._onMouseMove);
    window.removeEventListener("mouseup", this._onMouseUp);
    this.el.removeEventListener("enter-vr", this._onEnterVR);
    this.el.removeEventListener("exit-vr", this._onExitVR);
  },

  _isEditMode() {
    return window.__galleryAPI?.getMode() === "edit";
  },

  _setNDCFromEvent(e) {
    this._ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
    this._ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  },

  _getCamera() {
    return this.data.cameraEl?.getObject3D("camera");
  },

  _intersectItems(camera) {
    const items = this.data.itemsEl?.children;
    if (!items || items.length === 0) return null;
    this._raycaster.setFromCamera(this._ndc, camera);
    const meshes = [];
    for (const itemEl of items) {
      itemEl.object3D.traverse((n) => {
        if (n.isMesh) {
          n.userData._itemEl = itemEl;
          meshes.push(n);
        }
      });
    }
    const hits = this._raycaster.intersectObjects(meshes, false);
    if (!hits.length) return null;
    return hits[0].object?.userData?._itemEl || null;
  },

  _intersectRoom(camera) {
    const root = this.data.roomEl?.object3D;
    if (!root) return null;
    this._raycaster.setFromCamera(this._ndc, camera);
    const meshes = [];
    root.traverse((n) => {
      if (n.isMesh) meshes.push(n);
    });
    if (!meshes.length) return null;
    const hits = this._raycaster.intersectObjects(meshes, false);
    return hits.length ? hits[0].point : null;
  },

  _onMouseDown(e) {
    if (this._inVR) return;
    if (!this._isEditMode()) return;
    if (e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest("#hud")) return;

    const camera = this._getCamera();
    if (!camera) return;

    this._setNDCFromEvent(e);
    const itemEl = this._intersectItems(camera);
    if (!itemEl) return;

    this._pressedItem = itemEl;
    this._pressStart = { x: e.clientX, y: e.clientY };
    this._dragging = false;
  },

  _onMouseMove(e) {
    if (!this._pressedItem) return;
    const dx = e.clientX - this._pressStart.x;
    const dy = e.clientY - this._pressStart.y;
    if (!this._dragging) {
      if (Math.hypot(dx, dy) < this.data.threshold) return;
      this._beginDrag();
    }
    this._updateDragTo(e);
  },

  _onMouseUp() {
    const wasDragging = this._dragging;
    if (wasDragging) this._endDrag();
    this._pressedItem = null;
    this._pressStart = null;
    this._dragging = false;
  },

  _beginDrag() {
    this._dragging = true;
    document.body.classList.add("item-dragging");
    if (window.__galleryAPI) window.__galleryAPI.setItemDragging(true);
  },

  _updateDragTo(e) {
    const camera = this._getCamera();
    if (!camera) return;
    this._setNDCFromEvent(e);
    const point = this._intersectRoom(camera);
    if (!point) return;
    this._pressedItem.object3D.position.set(point.x, point.y, point.z);
  },

  _endDrag() {
    document.body.classList.remove("item-dragging");
    if (window.__galleryAPI) {
      window.__galleryAPI.persistFromScene();
      // Keep flag true briefly so the trailing click event from this mouseup
      // does not re-open the editor or spawn a new item via room click-to-place.
      window.__galleryAPI.setItemDragging(true);
      setTimeout(() => window.__galleryAPI.setItemDragging(false), 50);
    }
  },

  _cancelDrag() {
    if (this._dragging) {
      document.body.classList.remove("item-dragging");
      if (window.__galleryAPI) window.__galleryAPI.setItemDragging(false);
    }
    this._pressedItem = null;
    this._pressStart = null;
    this._dragging = false;
  }
});
