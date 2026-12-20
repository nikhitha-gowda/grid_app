import { useEffect, useRef } from "react";
import * as THREE from "three";

const positions = [
  new THREE.Vector3(0, 0.9, 0),
  new THREE.Vector3(-1.85, -0.75, 0),
  new THREE.Vector3(0, -1.25, 0),
  new THREE.Vector3(1.85, -0.75, 0),
];

export default function GridScene({ status }) {
  const mountRef = useRef(null);
  const statusRef = useRef(status);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.25, 7.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0x9ec9e8, 2.2));
    const keyLight = new THREE.PointLight(0x61dfd0, 32, 18);
    keyLight.position.set(-2, 4, 5);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x377bff, 22, 14);
    rimLight.position.set(4, -2, 3);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(8, 28, 0x246177, 0x15344a);
    grid.rotation.x = Math.PI / 2;
    grid.position.z = -1.15;
    grid.material.transparent = true;
    grid.material.opacity = 0.3;
    scene.add(grid);

    const hub = new THREE.Group();
    scene.add(hub);
    const nodeGeometry = new THREE.IcosahedronGeometry(0.35, 2);
    const coreGeometry = new THREE.SphereGeometry(0.13, 24, 24);
    const nodeMaterials = positions.map((_, index) =>
      new THREE.MeshStandardMaterial({
        color: index === 0 ? 0x43d7c6 : 0x3574ad,
        emissive: index === 0 ? 0x0b594f : 0x102e4c,
        metalness: 0.48,
        roughness: 0.27,
        flatShading: true,
      }),
    );
    const nodes = positions.map((position, index) => {
      const group = new THREE.Group();
      group.position.copy(position);
      const shell = new THREE.Mesh(nodeGeometry, nodeMaterials[index]);
      const core = new THREE.Mesh(
        coreGeometry,
        new THREE.MeshBasicMaterial({ color: 0xe7ffff }),
      );
      group.add(shell, core);
      hub.add(group);
      return group;
    });

    const wireMaterial = new THREE.MeshStandardMaterial({
      color: 0x38cdbd,
      emissive: 0x137a71,
      metalness: 0.6,
      roughness: 0.3,
    });
    const wires = [];
    for (let index = 1; index < positions.length; index += 1) {
      const start = positions[0];
      const end = positions[index];
      const direction = new THREE.Vector3().subVectors(end, start);
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, direction.length(), 8),
        wireMaterial,
      );
      wire.position.copy(start).add(end).multiplyScalar(0.5);
      wire.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        direction.normalize(),
      );
      hub.add(wire);
      wires.push(wire);
    }

    const flowGeometry = new THREE.SphereGeometry(0.055, 12, 12);
    const flows = positions.slice(1).map((_, index) => {
      const flow = new THREE.Mesh(
        flowGeometry,
        new THREE.MeshBasicMaterial({ color: 0xb5fff2 }),
      );
      hub.add(flow);
      return { mesh: flow, end: positions[index + 1], offset: index / 3 };
    });

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.53, 0.012, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x51e0ce, transparent: true, opacity: 0.7 }),
    );
    halo.position.copy(positions[0]);
    hub.add(halo);

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = width < 500 ? 9 : 7.5;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    const clock = new THREE.Clock();
    let frameId;
    const animate = () => {
      const elapsed = clock.getElapsedTime();
      const isUnstable = statusRef.current === "unstable";
      hub.rotation.y = Math.sin(elapsed * 0.25) * 0.1;
      hub.rotation.x = Math.sin(elapsed * 0.2) * 0.035;
      nodes.forEach((node, index) => {
        node.rotation.y = elapsed * (index === 0 ? 0.45 : 0.25);
        node.position.z = positions[index].z + Math.sin(elapsed * 1.4 + index) * 0.035;
      });
      halo.rotation.z = elapsed * 0.25;
      halo.material.color.set(isUnstable ? 0xff6176 : 0x51e0ce);
      wires.forEach((wire) => {
        wire.material.color.set(isUnstable ? 0xff6176 : 0x38cdbd);
        wire.material.emissive.set(isUnstable ? 0x7d1d34 : 0x137a71);
      });
      flows.forEach(({ mesh, end, offset }) => {
        const progress = (elapsed * (isUnstable ? 0.72 : 0.42) + offset) % 1;
        mesh.position.lerpVectors(positions[0], end, progress);
        mesh.material.color.set(isUnstable ? 0xffa0ad : 0xc3fff3);
      });
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      className={`three-scene ${status}`}
      ref={mountRef}
      role="img"
      aria-label={`Three-dimensional power grid visualization, status ${status}`}
    />
  );
}
