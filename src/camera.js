import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class CameraController {
  constructor(camera, renderer, clickables) {
    this.camera     = camera;
    this.clickables = clickables;

    this.controls = new OrbitControls(camera, renderer.domElement);
    this.controls.enableDamping  = true;
    this.controls.dampingFactor  = 0.055;
    this.controls.minDistance    = 1.5;
    this.controls.maxDistance    = 550;
    this.controls.zoomSpeed      = 1.1;
    this.controls.rotateSpeed    = 0.7;
    this.controls.panSpeed       = 0.6;

    this.focused     = null;   // { mesh, radius }
    this._transitioning  = false;
    this._transProgress  = 0;
    this._fromCamPos     = new THREE.Vector3();
    this._fromTarget     = new THREE.Vector3();
    this._toCamPos       = new THREE.Vector3();
    this._toTarget       = new THREE.Vector3();

    this.raycaster   = new THREE.Raycaster();
    this._mouse      = new THREE.Vector2();
    this._mouseDown  = new THREE.Vector2();

    renderer.domElement.addEventListener('mousedown', e => {
      this._mouseDown.set(e.clientX, e.clientY);
    });

    renderer.domElement.addEventListener('click', e => {
      const dx = e.clientX - this._mouseDown.x;
      const dy = e.clientY - this._mouseDown.y;
      if (dx * dx + dy * dy > 25) return; // ignore drags

      this._mouse.x = (e.clientX / window.innerWidth)  *  2 - 1;
      this._mouse.y = (e.clientY / window.innerHeight) * -2 + 1;
      this._handleClick();
    });

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') this.unfocus();
    });

    document.addEventListener('unfocus', () => this.unfocus());
  }

  _handleClick() {
    this.raycaster.setFromCamera(this._mouse, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickables, false);
    if (hits.length > 0) {
      this.focusOn(hits[0].object);
    } else if (this.focused) {
      this.unfocus();
    }
  }

  focusOn(mesh) {
    const radius = mesh.userData.radius || 3;

    this.focused    = { mesh, radius };
    this._transitioning = true;
    this._transProgress = 0;

    // Snapshot current camera state
    this._fromCamPos.copy(this.camera.position);
    this._fromTarget.copy(this.controls.target);

    // Compute desired destination
    const bodyPos = new THREE.Vector3();
    mesh.getWorldPosition(bodyPos);

    const camDist = radius * 4.5;
    const offset  = new THREE.Vector3(camDist, camDist * 0.4, camDist).normalize().multiplyScalar(camDist);
    this._toCamPos.copy(bodyPos).add(offset);
    this._toTarget.copy(bodyPos);

    // Emit focus event so UI panel and sidebar can react
    document.dispatchEvent(new CustomEvent('planet-focus', { detail: mesh.userData }));
  }

  unfocus() {
    if (!this.focused) return;
    this.focused = null;

    this.controls.target.set(0, 0, 0);
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 550;

    document.dispatchEvent(new CustomEvent('planet-unfocus'));
  }

  update(delta) {
    if (this.focused) {
      const bodyPos = new THREE.Vector3();
      this.focused.mesh.getWorldPosition(bodyPos);

      if (this._transitioning) {
        this._transProgress = Math.min(1, this._transProgress + delta * 1.4);
        const t = _easeInOut(this._transProgress);

        // Update destination each frame so it tracks the moving body
        const camDist = this.focused.radius * 4.5;
        const offset  = new THREE.Vector3(camDist, camDist * 0.4, camDist).normalize().multiplyScalar(camDist);
        this._toCamPos.copy(bodyPos).add(offset);
        this._toTarget.copy(bodyPos);

        this.camera.position.lerpVectors(this._fromCamPos, this._toCamPos, t);
        this.controls.target.lerpVectors(this._fromTarget, this._toTarget, t);

        if (this._transProgress >= 1) {
          this._transitioning = false;
          this.controls.minDistance = this.focused.radius * 1.4;
          this.controls.maxDistance = this.focused.radius * 25;
        }
      } else {
        // Track moving body
        this.controls.target.copy(bodyPos);
      }
    }

    if (!this._teleporting && this.clickables) {
      const brittleHollowMesh = this.clickables.find(c => c.userData?.bodyName === 'Cravité');
      const whiteHoleMesh = this.clickables.find(c => c.userData?.bodyName === 'Trou Blanc');
      
      if (brittleHollowMesh && whiteHoleMesh) {
        const bhPos = new THREE.Vector3();
        brittleHollowMesh.getWorldPosition(bhPos);
        const dist = this.camera.position.distanceTo(bhPos);
        
        if (dist < 2.4) {
          this._startTeleport(whiteHoleMesh);
        }
      }
    }

    this.controls.update();
  }

  _startTeleport(whiteHoleMesh) {
    this._teleporting = true;
    const overlay = document.getElementById('teleport-overlay');
    if (overlay) overlay.classList.add('active');

    setTimeout(() => {
      this.focusOn(whiteHoleMesh);

      const whPos = new THREE.Vector3();
      whiteHoleMesh.getWorldPosition(whPos);
      const radius = whiteHoleMesh.userData.radius || 2.0;
      const camDist = radius * 5.5;
      const offset = new THREE.Vector3(camDist, radius * 0.4, camDist);
      
      this.camera.position.copy(whPos).add(offset);
      this.controls.target.copy(whPos);
      this.controls.update();

      const flashEl = document.getElementById('flash');
      if (flashEl) {
        flashEl.classList.remove('fade-out');
        flashEl.classList.add('active');
        setTimeout(() => {
          flashEl.classList.remove('active');
          flashEl.classList.add('fade-out');
        }, 80);
      }

      setTimeout(() => {
        if (overlay) overlay.classList.remove('active');
        this._teleporting = false;
      }, 150);

    }, 400);
  }
}

function _easeInOut(t) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}
