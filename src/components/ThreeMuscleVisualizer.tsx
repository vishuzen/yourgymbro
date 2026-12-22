import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Sparkles } from "lucide-react";

interface ThreeMuscleVisualizerProps {
  muscleDataMap: { [id: string]: { name: string; category: string; sets: number } };
  onSelectMuscle?: (muscleId: string) => void;
  selectedMuscleId?: string | null;
}

export const ThreeMuscleVisualizer: React.FC<ThreeMuscleVisualizerProps> = ({
  muscleDataMap,
  onSelectMuscle,
  selectedMuscleId
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredMuscle, setHoveredMuscle] = useState<{ id: string; name: string; sets: number } | null>(null);
  const [cameraView, setCameraView] = useState<"front" | "back">("front");

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const getHeatColor = (sets: number, isSelected: boolean, isHovered: boolean): THREE.Color => {
    if (isSelected) return new THREE.Color("#38bdf8"); // Glowing Cyan
    if (isHovered) return new THREE.Color("#60a5fa"); // Light Blue Highlight

    if (sets === 0) return new THREE.Color("#334155"); // Sleek Slate-700
    if (sets <= 3) return new THREE.Color("#3b82f6"); // Blue-500
    if (sets <= 7) return new THREE.Color("#06b6d4"); // Cyan-500
    if (sets <= 12) return new THREE.Color("#f59e0b"); // Amber-500
    return new THREE.Color("#ef4444"); // Red-500
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight || 450;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0f172a"); // Dark slate background
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 1.2, 4.2);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 1.8;
    controls.minPolarAngle = Math.PI / 6;
    controls.minDistance = 2.5;
    controls.maxDistance = 6;
    controls.target.set(0, 1.0, 0);
    controlsRef.current = controls;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0x38bdf8, 1.2);
    dirLight1.position.set(3, 4, 3);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xa855f7, 0.8);
    dirLight2.position.set(-3, -2, -3);
    scene.add(dirLight2);

    // --- Build 3D Human Body Anatomy Mesh Group ---
    const bodyGroup = new THREE.Group();
    scene.add(bodyGroup);

    const createMuscleMesh = (
      id: string,
      geo: THREE.BufferGeometry,
      pos: [number, number, number],
      rot: [number, number, number] = [0, 0, 0],
      scale: [number, number, number] = [1, 1, 1]
    ): THREE.Mesh => {
      const sets = muscleDataMap[id]?.sets || 0;
      const isSelected = selectedMuscleId === id;

      const mat = new THREE.MeshStandardMaterial({
        color: getHeatColor(sets, isSelected, false),
        metalness: 0.3,
        roughness: 0.4,
        emissive: isSelected ? new THREE.Color("#0284c7") : new THREE.Color("#000000"),
        emissiveIntensity: isSelected ? 0.4 : 0
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      mesh.scale.set(...scale);
      mesh.userData = { id, name: muscleDataMap[id]?.name || id, sets };

      bodyGroup.add(mesh);
      return mesh;
    };

    // --- Head / Neck ---
    const headGeo = new THREE.SphereGeometry(0.24, 24, 24);
    const headMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.position.set(0, 2.1, 0);
    bodyGroup.add(headMesh);

    // --- Pectoralis (Chest Left & Right) ---
    const chestGeo = new THREE.BoxGeometry(0.3, 0.22, 0.12);
    createMuscleMesh("chest", chestGeo, [-0.18, 1.6, 0.12], [0, 0, -0.1]);
    createMuscleMesh("chest", chestGeo, [0.18, 1.6, 0.12], [0, 0, 0.1]);

    // --- Abs (Six Pack Grid) ---
    const abBlockGeo = new THREE.BoxGeometry(0.12, 0.08, 0.08);
    for (let row = 0; row < 3; row++) {
      createMuscleMesh("abs", abBlockGeo, [-0.08, 1.38 - row * 0.1, 0.13]);
      createMuscleMesh("abs", abBlockGeo, [0.08, 1.38 - row * 0.1, 0.13]);
    }

    // --- Obliques ---
    const obliqueGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.3, 16);
    createMuscleMesh("obliques", obliqueGeo, [-0.26, 1.28, 0.08], [0, 0, 0.2]);
    createMuscleMesh("obliques", obliqueGeo, [0.26, 1.28, 0.08], [0, 0, -0.2]);

    // --- Shoulders ---
    const deltGeo = new THREE.SphereGeometry(0.14, 16, 16);
    createMuscleMesh("front_delts", deltGeo, [-0.4, 1.68, 0.06], [0, 0, 0], [1.1, 1, 0.9]);
    createMuscleMesh("front_delts", deltGeo, [0.4, 1.68, 0.06], [0, 0, 0], [1.1, 1, 0.9]);

    createMuscleMesh("side_delts", deltGeo, [-0.44, 1.68, -0.02], [0, 0, 0], [0.9, 1.1, 0.9]);
    createMuscleMesh("side_delts", deltGeo, [0.44, 1.68, -0.02], [0, 0, 0], [0.9, 1.1, 0.9]);

    createMuscleMesh("rear_delts", deltGeo, [-0.38, 1.68, -0.1], [0, 0, 0], [1, 1, 0.9]);
    createMuscleMesh("rear_delts", deltGeo, [0.38, 1.68, -0.1], [0, 0, 0], [1, 1, 0.9]);

    // --- Biceps & Triceps ---
    const armMuscleGeo = new THREE.CylinderGeometry(0.09, 0.07, 0.32, 16);
    createMuscleMesh("biceps", armMuscleGeo, [-0.42, 1.42, 0.04], [0, 0, 0.1]);
    createMuscleMesh("biceps", armMuscleGeo, [0.42, 1.42, 0.04], [0, 0, -0.1]);

    createMuscleMesh("triceps", armMuscleGeo, [-0.42, 1.42, -0.08], [0, 0, 0.1]);
    createMuscleMesh("triceps", armMuscleGeo, [0.42, 1.42, -0.08], [0, 0, -0.1]);

    // --- Forearms ---
    const forearmGeo = new THREE.CylinderGeometry(0.07, 0.05, 0.32, 16);
    createMuscleMesh("forearms", forearmGeo, [-0.46, 1.08, 0.02], [0, 0, 0.05]);
    createMuscleMesh("forearms", forearmGeo, [0.46, 1.08, 0.02], [0, 0, -0.05]);

    // --- Back ---
    const trapsGeo = new THREE.ConeGeometry(0.3, 0.28, 4);
    createMuscleMesh("traps", trapsGeo, [0, 1.82, -0.08], [0, 0, Math.PI]);

    const upperBackGeo = new THREE.BoxGeometry(0.34, 0.22, 0.1);
    createMuscleMesh("upper_back", upperBackGeo, [0, 1.58, -0.12]);

    const latGeo = new THREE.CylinderGeometry(0.2, 0.1, 0.38, 16);
    createMuscleMesh("lats", latGeo, [-0.22, 1.44, -0.1], [0, 0, -0.3]);
    createMuscleMesh("lats", latGeo, [0.22, 1.44, -0.1], [0, 0, 0.3]);

    const lowerBackGeo = new THREE.BoxGeometry(0.26, 0.22, 0.1);
    createMuscleMesh("lower_back", lowerBackGeo, [0, 1.16, -0.11]);

    // --- Legs ---
    const quadGeo = new THREE.CylinderGeometry(0.14, 0.1, 0.48, 16);
    createMuscleMesh("quads", quadGeo, [-0.18, 0.72, 0.06], [0.1, 0, 0]);
    createMuscleMesh("quads", quadGeo, [0.18, 0.72, 0.06], [0.1, 0, 0]);

    const gluteGeo = new THREE.SphereGeometry(0.18, 16, 16);
    createMuscleMesh("glutes", gluteGeo, [-0.16, 0.88, -0.12], [0, 0, 0], [1, 1.1, 1]);
    createMuscleMesh("glutes", gluteGeo, [0.16, 0.88, -0.12], [0, 0, 0], [1, 1.1, 1]);

    const hamGeo = new THREE.CylinderGeometry(0.13, 0.09, 0.44, 16);
    createMuscleMesh("hamstrings", hamGeo, [-0.18, 0.68, -0.08], [-0.1, 0, 0]);
    createMuscleMesh("hamstrings", hamGeo, [0.18, 0.68, -0.08], [-0.1, 0, 0]);

    const calfGeo = new THREE.CylinderGeometry(0.11, 0.06, 0.42, 16);
    createMuscleMesh("calves", calfGeo, [-0.18, 0.22, -0.02]);
    createMuscleMesh("calves", calfGeo, [0.18, 0.22, -0.02]);

    // --- Raycasting / Hover & Click Handling ---
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handlePointerMove = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(bodyGroup.children);

      if (intersects.length > 0) {
        const hit = intersects[0].object as THREE.Mesh;
        if (hit.userData && hit.userData.id) {
          setHoveredMuscle({
            id: hit.userData.id,
            name: hit.userData.name,
            sets: hit.userData.sets
          });
          container.style.cursor = "pointer";
          return;
        }
      }
      setHoveredMuscle(null);
      container.style.cursor = "default";
    };

    const handleClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(bodyGroup.children);

      if (intersects.length > 0) {
        const hit = intersects[0].object as THREE.Mesh;
        if (hit.userData && hit.userData.id && onSelectMuscle) {
          onSelectMuscle(hit.userData.id);
        }
      }
    };

    const domElement = renderer.domElement;
    domElement.addEventListener("mousemove", handlePointerMove);
    domElement.addEventListener("click", handleClick);

    // --- Animation Loop ---
    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();

      const time = Date.now() * 0.0015;
      bodyGroup.position.y = Math.sin(time) * 0.015;

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight || 450;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      domElement.removeEventListener("mousemove", handlePointerMove);
      domElement.removeEventListener("click", handleClick);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [muscleDataMap, selectedMuscleId, onSelectMuscle]);

  const rotateToView = (view: "front" | "back") => {
    setCameraView(view);
    if (!cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const targetZ = view === "front" ? 4.2 : -4.2;
    cam.position.set(0, 1.2, targetZ);
    controlsRef.current.target.set(0, 1.0, 0);
    controlsRef.current.update();
  };

  return (
    <div className="relative w-full h-[450px] bg-slate-950 rounded-2xl overflow-hidden shadow-xl border border-slate-800">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Floating Header Badge */}
      <div className="absolute top-4 left-4 flex items-center space-x-2 bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-700/60 shadow-lg text-white">
        <Sparkles className="h-4 w-4 text-cyan-400 animate-pulse" />
        <span className="text-xs font-bold tracking-wide">Interactive 3D Muscle Heatmap</span>
      </div>

      {/* View Switcher Controls */}
      <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-slate-900/80 backdrop-blur-md p-1.5 rounded-xl border border-slate-700/60 shadow-lg text-white">
        <button
          onClick={() => rotateToView("front")}
          className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
            cameraView === "front" ? "bg-cyan-500 text-slate-950 shadow-md" : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          Front
        </button>
        <button
          onClick={() => rotateToView("back")}
          className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
            cameraView === "back" ? "bg-cyan-500 text-slate-950 shadow-md" : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          Back
        </button>
      </div>

      {/* Hovered Tooltip */}
      {hoveredMuscle && (
        <div className="absolute bottom-4 left-4 bg-slate-900/90 backdrop-blur-md p-3 rounded-xl border border-cyan-500/40 shadow-xl text-white pointer-events-none">
          <p className="text-xs font-extrabold text-cyan-400 uppercase tracking-wider">{hoveredMuscle.name}</p>
          <p className="text-sm font-semibold text-slate-200 mt-0.5">
            Volume Loaded: <span className="text-amber-400 font-bold">{hoveredMuscle.sets} sets</span>
          </p>
        </div>
      )}

      {/* Legend Scale */}
      <div className="absolute bottom-4 right-4 bg-slate-900/80 backdrop-blur-md px-3 py-2 rounded-xl border border-slate-700/60 shadow-lg text-slate-300 text-[10px] font-semibold flex items-center space-x-2 flex-wrap gap-y-1">
        <div className="flex items-center space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-600 inline-block" />
          <span>Resting (0)</span>
        </div>
        <div className="flex items-center space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
          <span>Moderate (1-3)</span>
        </div>
        <div className="flex items-center space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 inline-block" />
          <span>Active (4-7)</span>
        </div>
        <div className="flex items-center space-x-1">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
          <span>High (8+)</span>
        </div>
      </div>
    </div>
  );
};
