import React, { useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA_CONFIG, GRID_RADIUS, HEX_SIZE } from '../constants';

const RTSControls: React.FC = () => {
  const { camera, gl } = useThree();
  
  // Refs to store current input state without triggering re-renders
  const keys = useRef<{ [key: string]: boolean }>({});
  const mouseState = useRef({
    isRightDown: false,
    lastX: 0,
    lastY: 0,
  });

  // Store target yaw (rotation around Y axis) to maintain state
  const yaw = useRef(0);

  useEffect(() => {
    // Initialize Camera Orientation
    // Order 'YXZ' minimizes gimbal lock for RTS style cameras (Yaw then Pitch)
    camera.rotation.order = 'YXZ';
    camera.rotation.x = -Math.PI / 4; // Fixed 45 degrees down
    camera.rotation.z = 0;            // No Roll
    
    // Sync yaw ref with current camera rotation to prevent jumping
    yaw.current = camera.rotation.y;

    const handleKeyDown = (e: KeyboardEvent) => { keys.current[e.code] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keys.current[e.code] = false; };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 2) { // Right click
        mouseState.current.isRightDown = true;
        mouseState.current.lastX = e.clientX;
        mouseState.current.lastY = e.clientY;
        gl.domElement.style.cursor = 'grabbing';
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 2) {
        mouseState.current.isRightDown = false;
        gl.domElement.style.cursor = 'auto';
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (mouseState.current.isRightDown) {
        const deltaX = e.clientX - mouseState.current.lastX;
        // Note: We ignore deltaY to prevent pitch changes
        
        mouseState.current.lastX = e.clientX;
        mouseState.current.lastY = e.clientY;

        // Update Yaw (Global Y axis rotation) - Mouse Drag
        yaw.current -= deltaX * CAMERA_CONFIG.rotateSpeed * 2.0; 
      }
    };

    // Mouse Wheel Zoom
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      
      // Determine zoom direction and speed
      // deltaY > 0 means scrolling down (zoom out), deltaY < 0 means scrolling up (zoom in)
      const zoomDir = Math.sign(e.deltaY); 
      const zoomAmount = zoomDir * CAMERA_CONFIG.zoomSpeed * 2.0; 

      camera.position.y = Math.min(
        Math.max(camera.position.y + zoomAmount, CAMERA_CONFIG.minHeight),
        CAMERA_CONFIG.maxHeight
      );
    };

    const handleContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    gl.domElement.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('mousemove', handleMouseMove);
    // Add passive: false to allow preventDefault on wheel
    gl.domElement.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      gl.domElement.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mousemove', handleMouseMove);
      gl.domElement.removeEventListener('wheel', handleWheel);
      window.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [camera, gl.domElement]);

  useFrame((state, delta) => {
    const moveSpeed = CAMERA_CONFIG.moveSpeed * delta;
    const position = camera.position;

    // 1. Apply Rotation State
    camera.rotation.y = yaw.current;
    camera.rotation.x = -Math.PI / 4; // Enforce fixed 45-degree pitch every frame
    camera.rotation.z = 0;

    // 2. Calculate Movement Direction (Relative to Camera Yaw)
    // Forward is -Z in local space. Apply Y-rotation to get world direction.
    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw.current);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw.current);

    // 3. Handle Keyboard Movement (WASD / Arrows)
    const moveVec = new THREE.Vector3(0, 0, 0);
    if (keys.current['KeyW'] || keys.current['ArrowUp']) moveVec.add(forward);
    if (keys.current['KeyS'] || keys.current['ArrowDown']) moveVec.sub(forward);
    if (keys.current['KeyA'] || keys.current['ArrowLeft']) moveVec.sub(right);
    if (keys.current['KeyD'] || keys.current['ArrowRight']) moveVec.add(right);

    if (moveVec.lengthSq() > 0) {
        moveVec.normalize().multiplyScalar(moveSpeed);
        position.add(moveVec);
    }

    // 4. Handle Keyboard Rotation (Q / E)
    // Using a multiplier for keyboard rotation speed (radians per second)
    const keyRotateSpeed = 2.5 * delta; 

    if (keys.current['KeyQ']) {
      yaw.current += keyRotateSpeed;
    }
    if (keys.current['KeyE']) {
      yaw.current -= keyRotateSpeed;
    }

    // 5. Boundary Check: Clamp Look-At Point
    // We want to ensure the point the camera is looking at on the ground stays within the map.
    
    // Get camera direction vector
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    
    // Raycast to y=0 plane
    // P = Origin + t * Dir
    // 0 = Origin.y + t * Dir.y => t = -Origin.y / Dir.y
    if (dir.y !== 0) {
        const t = -position.y / dir.y;
        const lookAtX = position.x + t * dir.x;
        const lookAtZ = position.z + t * dir.z;

        // Calculate distance from center (0,0)
        const distSq = lookAtX * lookAtX + lookAtZ * lookAtZ;
        const mapRadius = GRID_RADIUS * HEX_SIZE * 1.5; // Approximate playable radius
        
        if (distSq > mapRadius * mapRadius) {
            // The look-at point is out of bounds.
            // Calculate the nearest valid point on the boundary circle.
            const angle = Math.atan2(lookAtZ, lookAtX);
            const clampedX = Math.cos(angle) * mapRadius;
            const clampedZ = Math.sin(angle) * mapRadius;

            // Shift the camera by the same amount we shifted the look-at point
            // This keeps the camera angle consistent but moves it back.
            position.x += (clampedX - lookAtX);
            position.z += (clampedZ - lookAtZ);
        }
    }
  });

  return null;
};

export default RTSControls;