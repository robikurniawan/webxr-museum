/* global AFRAME, THREE */

/**
 * Attach to a VR controller entity. While the user holds the grip:
 *  - The currently raycaster-intersected item gets attached to this controller.
 *  - Joystick X axis rotates the held item around its Y axis.
 *  - Joystick Y axis scales the held item up/down.
 *  - Releasing grip detaches and restores world-space transform.
 *
 * Intersected entities must have class "vr-item" and accept the 'click' raycaster.
 */
AFRAME.registerComponent("controller-grabber", {
  schema: {
    rotateSpeed: { type: "number", default: 1.6 },
    scaleSpeed: { type: "number", default: 0.8 },
    minScale: { type: "number", default: 0.05 },
    maxScale: { type: "number", default: 6 }
  },

  init() {
    this._held = null;
    this._heldOriginalParent = null;
    this._axis = { x: 0, y: 0 };
    this._tmpQuat = new THREE.Quaternion();
    this._tmpVec = new THREE.Vector3();
    this._tmpMat = new THREE.Matrix4();

    this._onGripDown = () => this._tryGrab();
    this._onGripUp = () => this._release();
    this._onAxisMove = (e) => {
      const axes = e.detail?.axis || [0, 0];
      this._axis.x = axes[2] ?? axes[0] ?? 0;
      this._axis.y = axes[3] ?? axes[1] ?? 0;
    };
    this._onThumbstickMove = (e) => {
      this._axis.x = e.detail?.x ?? 0;
      this._axis.y = e.detail?.y ?? 0;
    };

    this.el.addEventListener("gripdown", this._onGripDown);
    this.el.addEventListener("gripup", this._onGripUp);
    this.el.addEventListener("squeezestart", this._onGripDown);
    this.el.addEventListener("squeezeend", this._onGripUp);
    this.el.addEventListener("axismove", this._onAxisMove);
    this.el.addEventListener("thumbstickmoved", this._onThumbstickMove);
  },

  remove() {
    this._release();
    this.el.removeEventListener("gripdown", this._onGripDown);
    this.el.removeEventListener("gripup", this._onGripUp);
    this.el.removeEventListener("squeezestart", this._onGripDown);
    this.el.removeEventListener("squeezeend", this._onGripUp);
    this.el.removeEventListener("axismove", this._onAxisMove);
    this.el.removeEventListener("thumbstickmoved", this._onThumbstickMove);
  },

  _getRaycasterTarget() {
    const ray = this.el.components.raycaster;
    if (!ray) return null;
    const intersections = ray.intersections || [];
    for (const inter of intersections) {
      let el = inter.object?.el || inter.object?.userData?.el;
      while (el && !el.classList?.contains("vr-item")) {
        el = el.parentEl || el.parentElement;
      }
      if (el && el.classList?.contains("vr-item")) return el;
    }
    return null;
  },

  _tryGrab() {
    if (this._held) return;
    const target = this._getRaycasterTarget();
    if (!target) return;

    this._held = target;
    this._heldOriginalParent = target.object3D.parent;

    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();
    target.object3D.matrixWorld.decompose(worldPos, worldQuat, worldScale);

    this.el.object3D.add(target.object3D);

    this.el.object3D.updateMatrixWorld(true);
    const invParent = new THREE.Matrix4().copy(this.el.object3D.matrixWorld).invert();
    const local = new THREE.Matrix4().compose(worldPos, worldQuat, worldScale);
    local.premultiply(invParent);
    local.decompose(target.object3D.position, target.object3D.quaternion, target.object3D.scale);

    target.emit("grabbed", { hand: this.el });
  },

  _release() {
    if (!this._held) return;
    const item = this._held;
    const parent = this._heldOriginalParent;

    item.object3D.updateMatrixWorld(true);
    const wp = new THREE.Vector3();
    const wq = new THREE.Quaternion();
    const ws = new THREE.Vector3();
    item.object3D.matrixWorld.decompose(wp, wq, ws);

    if (parent) parent.add(item.object3D);

    if (parent) {
      parent.updateMatrixWorld(true);
      const invP = new THREE.Matrix4().copy(parent.matrixWorld).invert();
      const local = new THREE.Matrix4().compose(wp, wq, ws);
      local.premultiply(invP);
      local.decompose(item.object3D.position, item.object3D.quaternion, item.object3D.scale);
    }

    item.setAttribute("position", `${item.object3D.position.x} ${item.object3D.position.y} ${item.object3D.position.z}`);
    const e = new THREE.Euler().setFromQuaternion(item.object3D.quaternion, "YXZ");
    item.setAttribute("rotation", `${THREE.MathUtils.radToDeg(e.x)} ${THREE.MathUtils.radToDeg(e.y)} ${THREE.MathUtils.radToDeg(e.z)}`);
    item.setAttribute("scale", `${item.object3D.scale.x} ${item.object3D.scale.y} ${item.object3D.scale.z}`);

    item.emit("released", { hand: this.el });
    if (window.__galleryAPI) window.__galleryAPI.persistFromScene();

    this._held = null;
    this._heldOriginalParent = null;
  },

  tick(_t, dtMs) {
    if (!this._held) return;
    const dt = dtMs / 1000;
    const ax = this._axis.x;
    const ay = this._axis.y;
    const dead = 0.15;

    if (Math.abs(ax) > dead) {
      this._held.object3D.rotation.y -= ax * this.data.rotateSpeed * dt;
    }
    if (Math.abs(ay) > dead) {
      const factor = 1 - ay * this.data.scaleSpeed * dt;
      const s = this._held.object3D.scale;
      const ns = THREE.MathUtils.clamp(s.x * factor, this.data.minScale, this.data.maxScale);
      s.set(ns, ns, ns);
    }
  }
});
