// ColorMerge.js - build a whole prop as ONE vertex-coloured geometry, so it
// costs a single draw call however many parts it has.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export class ColorParts {
  constructor() { this.parts = []; }

  // Adds geo (consumed) in the given colour at x,y,z, optionally rotated (Euler XYZ).
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    geo.translate(x, y, z);
    const g = geo.index ? geo.toNonIndexed() : geo;
    const c = new THREE.Color(color), n = g.attributes.position.count, colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.deleteAttribute('uv');
    this.parts.push(g);
    return this;
  }
  box(w, h, d, color, x, y, z, ...rot) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, ...rot); }
  cyl(rTop, rBottom, h, color, x, y, z, sides = 12, ...rot) { return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, sides), color, x, y, z, ...rot); }

  get empty() { return this.parts.length === 0; }
  geometry() { return mergeGeometries(this.parts); }
  mesh(material) { return new THREE.Mesh(this.geometry(), material); }
}
