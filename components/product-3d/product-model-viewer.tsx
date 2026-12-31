'use client';

import * as React from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Box,
  ChevronDown,
  ChevronUp,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PublicProductModel3DDTO } from '@/lib/api/schemas';
import { validateModel3dUrl } from '@/lib/media/validate-model3d-url';
import { useLocale } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ProductModelViewerProps {
  model3d: PublicProductModel3DDTO;
  productName: string;
  className?: string;
}

type ViewerStatus = 'loading' | 'ready' | 'error' | 'unsupported' | 'context_lost';

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  if (typeof window === 'undefined') {
    return { supported: false, isSoftwareGl: false };
  }
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      return { supported: false, isSoftwareGl: false };
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? '')
      : '';
    const isSoftwareGl =
      /swiftshader|llvmpipe|softpipe|mesa offscreen|microsoft basic render/i.test(
        renderer
      );
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

function detectIosQuickLook(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  const anchor = document.createElement('a');
  if (anchor.relList && typeof anchor.relList.supports === 'function') {
    if (anchor.relList.supports('ar')) return true;
  }
  const ua = window.navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua);
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.geometry?.dispose();
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];
    for (const mat of materials) {
      if (!mat) continue;
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture) {
          value.dispose();
        }
      }
      mat.dispose();
    }
  });
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.48
    );
    gradient.addColorStop(0, 'rgba(15, 23, 42, 0.24)');
    gradient.addColorStop(0.55, 'rgba(15, 23, 42, 0.09)');
    gradient.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const subscribeNoop = () => () => {};

export function ProductModelViewer({
  model3d,
  productName,
  className,
}: ProductModelViewerProps) {
  const { locale } = useLocale();
  const isEn = locale === 'en';

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasHostRef = React.useRef<HTMLDivElement | null>(null);
  const viewerActionsRef = React.useRef<{
    resetView: () => void;
    zoomBy: (factor: number) => void;
    rotateStep: (azimuthDelta: number, polarDelta: number) => void;
    setAutoRotate: (enabled: boolean) => void;
  } | null>(null);

  const safeGltfUrl = React.useMemo(
    () => validateModel3dUrl(model3d.url, 'gltf'),
    [model3d.url]
  );
  const safeUsdzUrl = React.useMemo(
    () => validateModel3dUrl(model3d.usdzUrl, 'usdz'),
    [model3d.usdzUrl]
  );

  const reducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const canUseQuickLook = React.useSyncExternalStore(
    subscribeNoop,
    detectIosQuickLook,
    () => false
  );
  const webglProbe = React.useMemo(() => detectSoftwareWebGL(), []);

  const [status, setStatus] = React.useState<ViewerStatus>(() => {
    if (!safeGltfUrl) return 'error';
    if (!webglProbe.supported) return 'unsupported';
    return 'loading';
  });
  const [loadProgress, setLoadProgress] = React.useState<number>(0);
  const [autoRotateEnabled, setAutoRotateEnabled] = React.useState<boolean>(
    () => Boolean(model3d.autoRotate) && !reducedMotion
  );
  const [dockCollapsed, setDockCollapsed] = React.useState(false);
  const [isExpanded, setIsExpanded] = React.useState(false);

  // Sync native fullscreen exit (e.g. pressing Esc) back to expanded state
  React.useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsExpanded(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  // Lock body scroll when using viewport-expanded fallback mode
  React.useEffect(() => {
    if (!isExpanded || document.fullscreenElement) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isExpanded]);

  // Sync reduced-motion changes to active OrbitControls without calling setState
  React.useEffect(() => {
    if (reducedMotion) {
      viewerActionsRef.current?.setAutoRotate(false);
    }
  }, [reducedMotion]);

  React.useEffect(() => {
    const host = canvasHostRef.current;
    if (!host || !safeGltfUrl || !webglProbe.supported) return;

    const { isSoftwareGl } = webglProbe;

    let disposed = false;
    let rafId = 0;
    let dirty = false;
    let frameInFlight = false;
    let softwareTimerId: number | null = null;
    let activeSync: WebGLSync | null = null;

    const width = Math.max(host.clientWidth, 320);
    const height = Math.max(host.clientHeight, 240);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'block h-full w-full outline-none';
    renderer.domElement.setAttribute(
      'aria-label',
      isEn
        ? `Interactive 3D view of ${productName}`
        : `Trình xem 3D tương tác của ${productName}`
    );

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4f5f7');

    // Neutral studio environment lighting via RoomEnvironment + PMREMGenerator
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnvironment = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.88;
    roomEnvironment.dispose();
    pmremGenerator.dispose();

    // Warm key light + cool ambient hemisphere + gentle rim fill
    const hemiLight = new THREE.HemisphereLight('#eaf2ff', '#d6cfc7', 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff5e8', 1.75);
    keyLight.position.set(3.5, 5.2, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.bias = -0.0005;
      const d = 2.6;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#dbeafe', 0.55);
    fillLight.position.set(-4.0, 2.4, -3.2);
    scene.add(fillLight);

    // Gentle upward bounce light so the product underside stays clearly legible
    const bottomFillLight = new THREE.DirectionalLight('#eef2ff', 0.5);
    bottomFillLight.position.set(1.5, -3.6, 2.0);
    scene.add(bottomFillLight);

    // Grounding shadow plane + subtle radial contact shadow disc (FrontSide so hidden from below)
    const shadowMaterial = new THREE.ShadowMaterial({
      opacity: 0.14,
      side: THREE.FrontSide,
    });
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 8),
      shadowMaterial
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.002;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const contactTexture = createContactShadowTexture();
    const contactMaterial = new THREE.MeshBasicMaterial({
      map: contactTexture,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      contactMaterial
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = -0.001;
    scene.add(contactPlane);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 100);
    camera.position.set(2.4, 1.55, 2.9);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = model3d.cameraControls !== false;
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.0;
    controls.maxDistance = 8.0;
    controls.minPolarAngle = 0.05;
    controls.maxPolarAngle = Math.PI - 0.05;
    controls.target.set(0, 0.75, 0);

    const prefersReduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const initialAutoRotate =
      Boolean(model3d.autoRotate) && !prefersReduce && !isSoftwareGl;
    controls.autoRotate = initialAutoRotate;
    controls.autoRotateSpeed = 1.2;

    const defaultCamPos = camera.position.clone();
    const defaultTarget = controls.target.clone();

    let loadedModel: THREE.Object3D | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    const clock = new THREE.Clock();

    const glCtx = renderer.getContext();
    const isWebGL2 =
      typeof WebGL2RenderingContext !== 'undefined' &&
      glCtx instanceof WebGL2RenderingContext;

    const afterDraw = () => {
      if (disposed) return;
      if (activeSync && isWebGL2) {
        (glCtx as WebGL2RenderingContext).deleteSync(activeSync);
        activeSync = null;
      }
      frameInFlight = false;
      if (dirty || controls.autoRotate || mixer) {
        requestRender();
      }
    };

    const renderFrame = () => {
      rafId = 0;
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.05);
      if (mixer && !prefersReduce) {
        mixer.update(delta);
      }

      const moved = controls.update();
      // Gently fade ground shadow/contact disc when orbiting below the floor plane
      const groundVisibility = THREE.MathUtils.clamp(
        camera.position.y / 0.25,
        0,
        1
      );
      contactMaterial.opacity = groundVisibility;
      contactPlane.visible = groundVisibility > 0.01;
      shadowMaterial.opacity = 0.14 * groundVisibility;
      shadowPlane.visible = groundVisibility > 0.01;
      renderer.render(scene, camera);
      dirty = false;

      if (isSoftwareGl) {
        frameInFlight = true;
        if (isWebGL2) {
          const gl2 = glCtx as WebGL2RenderingContext;
          activeSync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl2.flush();
        }
        softwareTimerId = window.setTimeout(afterDraw, 120);
        return;
      }

      if (moved || controls.autoRotate || (mixer && !prefersReduce)) {
        requestRender();
      }
    };

    const requestRender = () => {
      if (disposed) return;
      dirty = true;
      if (frameInFlight || rafId !== 0) return;
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const handleControlChange = () => requestRender();
    controls.addEventListener('change', handleControlChange);

    // Context loss & restore handlers
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (!disposed) {
        setStatus('context_lost');
      }
    };
    const handleContextRestored = () => {
      if (!disposed) {
        setStatus('ready');
        requestRender();
      }
    };
    renderer.domElement.addEventListener(
      'webglcontextlost',
      handleContextLost,
      false
    );
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored,
      false
    );

    // ResizeObserver keeps aspect ratio and viewport crisp
    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !host) return;
      const w = Math.max(host.clientWidth, 160);
      const h = Math.max(host.clientHeight, 160);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    resizeObserver.observe(host);

    // Expose imperative actions for accessible controls & keyboard shortcuts
    viewerActionsRef.current = {
      resetView: () => {
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        controls.update();
        requestRender();
      },
      zoomBy: (factor: number) => {
        const offset = camera.position.clone().sub(controls.target);
        const nextLen = THREE.MathUtils.clamp(
          offset.length() * factor,
          controls.minDistance,
          controls.maxDistance
        );
        offset.setLength(nextLen);
        camera.position.copy(controls.target).add(offset);
        controls.update();
        requestRender();
      },
      rotateStep: (azimuthDelta: number, polarDelta: number) => {
        const offset = camera.position.clone().sub(controls.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        spherical.theta += azimuthDelta;
        spherical.phi = THREE.MathUtils.clamp(
          spherical.phi + polarDelta,
          controls.minPolarAngle,
          controls.maxPolarAngle
        );
        offset.setFromSpherical(spherical);
        camera.position.copy(controls.target).add(offset);
        controls.update();
        requestRender();
      },
      setAutoRotate: (enabled: boolean) => {
        controls.autoRotate = enabled && !prefersReduce && !isSoftwareGl;
        requestRender();
      },
    };

    // Load GLB/GLTF via GLTFLoader + DRACOLoader (never USDZ!)
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
    );
    const loader = new GLTFLoader();
    loader.setCrossOrigin('anonymous');
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      safeGltfUrl,
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }

        const model = gltf.scene;
        loadedModel = model;

        // Compute raw bounding box & normalize to a consistent ~1.8m studio hero span
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
        const targetSpan = 1.85;
        const scale = targetSpan / maxDim;
        model.scale.setScalar(scale);

        // Recompute bounds after scaling and place base cleanly on y = 0
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= box.min.y;

        model.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = !isSoftwareGl;
            child.receiveShadow = !isSoftwareGl;
          }
        });

        // Scale contact shadow disc gently to model footprint
        const footprint = Math.max(size.x, size.z, 0.8) * 1.45;
        contactPlane.scale.set(footprint / 2.6, footprint / 2.6, 1);

        scene.add(model);

        // Fit camera cleanly at an architectural 3/4 view angle
        const sphere = new THREE.Sphere();
        new THREE.Box3().setFromObject(model).getBoundingSphere(sphere);
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const fitDist = Math.max(
          (sphere.radius / Math.sin(fovRad / 2)) * 1.18,
          1.4
        );

        controls.target.set(0, sphere.center.y, 0);
        camera.position.set(
          fitDist * 0.62,
          sphere.center.y + fitDist * 0.38,
          fitDist * 0.72
        );
        controls.minDistance = Math.max(sphere.radius * 1.15, 0.6);
        controls.maxDistance = Math.max(fitDist * 2.8, 5.0);
        controls.update();

        defaultCamPos.copy(camera.position);
        defaultTarget.copy(controls.target);

        // Optional animation playback when explicitly opted in
        if (
          model3d.autoPlayAnimation &&
          !prefersReduce &&
          Array.isArray(gltf.animations) &&
          gltf.animations.length > 0
        ) {
          mixer = new THREE.AnimationMixer(model);
          const action = mixer.clipAction(gltf.animations[0]);
          action.play();
        }

        setLoadProgress(100);
        setStatus('ready');
        requestRender();
      },
      (progressEvent) => {
        if (disposed) return;
        if (progressEvent.lengthComputable && progressEvent.total > 0) {
          const pct = Math.min(
            99,
            Math.round((progressEvent.loaded / progressEvent.total) * 100)
          );
          setLoadProgress(pct);
        }
      },
      () => {
        if (!disposed) {
          setStatus('error');
        }
      }
    );

    // Initial blank studio render
    requestRender();

    return () => {
      disposed = true;
      viewerActionsRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (softwareTimerId !== null) window.clearTimeout(softwareTimerId);
      if (activeSync && isWebGL2) {
        (glCtx as WebGL2RenderingContext).deleteSync(activeSync);
      }
      resizeObserver.disconnect();
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      if (mixer) {
        mixer.stopAllAction();
      }
      if (loadedModel) {
        disposeObject3D(loadedModel);
        scene.remove(loadedModel);
      }
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      contactPlane.geometry.dispose();
      (contactPlane.material as THREE.Material).dispose();
      contactTexture.dispose();
      envTarget.dispose();
      dracoLoader.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [
    safeGltfUrl,
    webglProbe,
    model3d.autoRotate,
    model3d.cameraControls,
    model3d.autoPlayAnimation,
    productName,
    isEn,
  ]);

  function handleToggleAutoRotate() {
    if (reducedMotion) return;
    setAutoRotateEnabled((prev) => {
      const next = !prev;
      viewerActionsRef.current?.setAutoRotate(next);
      return next;
    });
  }

  async function handleToggleFullscreen() {
    const el = containerRef.current;
    if (!el) return;
    if (isExpanded) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      setIsExpanded(false);
      return;
    }

    if (typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen();
        setIsExpanded(true);
        return;
      } catch {
        // Sandboxed iframe fallback: expand cleanly to fixed viewport overlay
      }
    }
    setIsExpanded(true);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && isExpanded) {
      event.preventDefault();
      void handleToggleFullscreen();
      return;
    }
    if (status !== 'ready') return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      viewerActionsRef.current?.rotateStep(-0.22, 0);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      viewerActionsRef.current?.rotateStep(0.22, 0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      viewerActionsRef.current?.rotateStep(0, -0.14);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      viewerActionsRef.current?.rotateStep(0, 0.14);
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      viewerActionsRef.current?.zoomBy(0.86);
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      viewerActionsRef.current?.zoomBy(1.16);
    } else if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      viewerActionsRef.current?.resetView();
    } else if (event.key === 'f' || event.key === 'F') {
      event.preventDefault();
      void handleToggleFullscreen();
    }
  }

  const showFallback =
    status === 'error' ||
    status === 'unsupported' ||
    status === 'context_lost';

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label={
        isEn
          ? `3D product viewer for ${productName}. Use arrow keys to rotate, plus and minus to zoom, R to reset, F for fullscreen.`
          : `Trình xem 3D cho ${productName}. Dùng phím mũi tên để xoay, cộng/trừ để thu phóng, phím R đặt lại góc nhìn, phím F toàn màn hình.`
      }
      className={cn(
        'overflow-hidden border border-border bg-[#f4f5f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        isExpanded
          ? 'fixed inset-0 z-50 h-screen w-screen rounded-none'
          : 'relative aspect-[4/3] w-full rounded-lg',
        className
      )}
    >
      {/* Isolated WebGL canvas mount node */}
      <div ref={canvasHostRef} className="h-full w-full" />

      {/* Loading overlay (shows posterUrl fallback until GLTF finishes loading) */}
      {status === 'loading' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden bg-subtle/95 p-6 text-center">
          {model3d.posterUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={model3d.posterUrl}
              alt={productName}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-contain p-4 opacity-50"
            />
          )}
          <div className="relative z-10 flex size-11 items-center justify-center rounded-lg border border-border bg-elevated/95 text-primary shadow-sm">
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          </div>
          <div className="relative z-10 space-y-1 rounded-md bg-elevated/85 px-3 py-1">
            <p className="text-sm font-medium text-foreground">
              {isEn ? 'Loading 3D model...' : 'Đang tải mô hình 3D...'}
            </p>
            <p className="text-xs font-mono text-text-muted">
              {loadProgress > 0
                ? `${loadProgress}%`
                : model3d.format.toUpperCase()}
            </p>
          </div>
        </div>
      )}

      {/* Graceful Fallback (Poster + Helpful Message) */}
      {showFallback && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface/95 p-6 text-center">
          {model3d.posterUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={model3d.posterUrl}
              alt={productName}
              referrerPolicy="no-referrer"
              className="max-h-40 rounded-md object-contain opacity-80"
            />
          )}
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <AlertTriangle
              className="size-4 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <span>
              {status === 'unsupported'
                ? isEn
                  ? 'WebGL 3D is not supported on this browser.'
                  : 'Trình duyệt hiện tại không hỗ trợ WebGL 3D.'
                : status === 'context_lost'
                  ? isEn
                    ? 'Graphics context was interrupted.'
                    : 'Kết nối đồ họa 3D tạm thời bị gián đoạn.'
                  : isEn
                    ? 'Unable to load the 3D model right now.'
                    : 'Không thể tải mô hình 3D vào lúc này.'}
            </span>
          </div>
          <p className="max-w-xs text-xs text-text-muted">
            {isEn
              ? 'You can continue inspecting the high-resolution product photo gallery.'
              : 'Bạn có thể chuyển sang xem bộ ảnh sản phẩm độ phân giải cao.'}
          </p>
        </div>
      )}

      {/* Compact Collapsible Bottom Control Dock (no backdrop-blur over WebGL) */}
      {status === 'ready' && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
          <div className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-border bg-surface/95 p-1 shadow-sm">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setDockCollapsed((c) => !c)}
              aria-expanded={!dockCollapsed}
              aria-label={
                dockCollapsed
                  ? isEn
                    ? 'Expand 3D controls'
                    : 'Mở điều khiển 3D'
                  : isEn
                    ? 'Collapse 3D controls'
                    : 'Thu gọn điều khiển 3D'
              }
              className="size-7 text-text-secondary hover:text-foreground"
            >
              {dockCollapsed ? (
                <ChevronUp className="size-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="size-3.5" aria-hidden="true" />
              )}
            </Button>

            {!dockCollapsed && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => viewerActionsRef.current?.zoomBy(0.85)}
                  aria-label={isEn ? 'Zoom in' : 'Phóng to'}
                  className="size-7 text-text-secondary hover:text-foreground"
                >
                  <ZoomIn className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => viewerActionsRef.current?.zoomBy(1.18)}
                  aria-label={isEn ? 'Zoom out' : 'Thu nhỏ'}
                  className="size-7 text-text-secondary hover:text-foreground"
                >
                  <ZoomOut className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => viewerActionsRef.current?.resetView()}
                  aria-label={isEn ? 'Reset camera view' : 'Đặt lại góc nhìn'}
                  className="size-7 text-text-secondary hover:text-foreground"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                </Button>
                {!reducedMotion && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={handleToggleAutoRotate}
                    aria-pressed={autoRotateEnabled}
                    aria-label={
                      autoRotateEnabled
                        ? isEn
                          ? 'Pause auto-rotate'
                          : 'Tạm dừng tự xoay'
                        : isEn
                          ? 'Enable auto-rotate'
                          : 'Tự động xoay'
                    }
                    className={cn(
                      'size-7',
                      autoRotateEnabled
                        ? 'bg-primary/10 text-primary'
                        : 'text-text-secondary hover:text-foreground'
                    )}
                  >
                    {autoRotateEnabled ? (
                      <Pause className="size-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="size-3.5" aria-hidden="true" />
                    )}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => void handleToggleFullscreen()}
                  aria-pressed={isExpanded}
                  aria-label={
                    isExpanded
                      ? isEn
                        ? 'Exit fullscreen 3D'
                        : 'Thoát toàn màn hình 3D'
                      : isEn
                        ? 'View 3D fullscreen'
                        : 'Xem 3D toàn màn hình'
                  }
                  className="size-7 text-text-secondary hover:text-foreground"
                >
                  {isExpanded ? (
                    <Minimize2 className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="size-3.5" aria-hidden="true" />
                  )}
                </Button>
              </>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {safeUsdzUrl && canUseQuickLook && (
              <a
                rel="ar"
                href={safeUsdzUrl}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface/95 px-2.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:border-primary/45 hover:text-primary"
              >
                <Smartphone className="size-3.5" aria-hidden="true" />
                <span>{isEn ? 'View in AR' : 'Xem AR'}</span>
              </a>
            )}
            <span className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface/95 px-2.5 text-[11px] font-medium text-text-secondary shadow-sm">
              <Box className="size-3.5 text-primary" aria-hidden="true" />
              <span>{isEn ? 'Drag to orbit' : 'Kéo để xoay 360°'}</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
