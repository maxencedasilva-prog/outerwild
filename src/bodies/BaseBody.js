import * as THREE from 'three';

export class BaseBody {
  constructor(scene, name, description, radius) {
    this.scene = scene;
    this.name = name;
    this.description = description;
    this.radius = radius;

    this.group = new THREE.Group();
    scene.add(this.group);

    this.clickMesh = null;
    this.clickMeshes = [];
  }

  getWorldPosition() {
    const v = new THREE.Vector3();
    this.group.getWorldPosition(v);
    return v;
  }

  update(time, delta) {}
}
