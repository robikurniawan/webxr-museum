/* global AFRAME, THREE */

/**
 * Custom WASD-on-rig locomotion that moves relative to the camera's yaw,
 * so "W" always walks where the user is looking. Disabled while in immersive
 * VR (the rig moves via blink-controls teleport instead).
 */
AFRAME.registerComponent("desktop-locomotion", {
  schema: {
    speed: { type: "number", default: 2.4 },
    cameraEl: { type: "selector", default: "#head" }
  },

  init() {
    this.keys = new Set();
    this._tmpDir = new THREE.Vector3();
    this._tmpVec = new THREE.Vector3();
    this._euler = new THREE.Euler(0, 0, 0, "YXZ");
    this._inVR = false;

    this.onKeyDown = (e) => {
      if (e.target.matches("input, textarea, select, [contenteditable]")) return;
      this.keys.add(e.code);
    };
    this.onKeyUp = (e) => this.keys.delete(e.code);
    this.onEnterVR = () => {
      this._inVR = true;
      this.keys.clear();
    };
    this.onExitVR = () => {
      this._inVR = false;
    };

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.el.sceneEl.addEventListener("enter-vr", this.onEnterVR);
    this.el.sceneEl.addEventListener("exit-vr", this.onExitVR);
  },

  remove() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.el.sceneEl.removeEventListener("enter-vr", this.onEnterVR);
    this.el.sceneEl.removeEventListener("exit-vr", this.onExitVR);
  },

  tick(_time, dtMs) {
    if (this._inVR) return;
    if (this.keys.size === 0) return;

    const dt = dtMs / 1000;
    const cam = this.data.cameraEl?.object3D;
    if (!cam) return;

    let fz = 0;
    let fx = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) fz -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) fz += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) fx -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) fx += 1;
    if (fz === 0 && fx === 0) return;

    this._euler.setFromQuaternion(cam.quaternion, "YXZ");
    const yaw = this._euler.y;

    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const moveX = fx * cos + fz * sin;
    const moveZ = -fx * sin + fz * cos;

    const speed = this.data.speed;
    this.el.object3D.position.x += moveX * speed * dt;
    this.el.object3D.position.z += moveZ * speed * dt;
  }
});
