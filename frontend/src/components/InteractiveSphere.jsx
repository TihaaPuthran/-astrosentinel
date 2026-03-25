import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export function InteractiveSphere({ isHovering }) {
    const meshRef = useRef();

    // Dense geometry for that wireframe net look
    const geometry = useMemo(() => new THREE.SphereGeometry(2.2, 32, 32), []);

    useFrame((state, delta) => {
        if (meshRef.current) {
            meshRef.current.rotation.y += delta * 0.05;
            meshRef.current.rotation.x += delta * 0.02;
        }
    });

    return (
        <mesh ref={meshRef} geometry={geometry}>
            <meshBasicMaterial
                color="#2844de" // deep vibrant blue 
                wireframe={true}
                transparent={true}
                opacity={0.35}
            />
        </mesh>
    );
}
