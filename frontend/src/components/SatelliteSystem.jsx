import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Trail } from '@react-three/drei';

function Satellite({ color, radius, speed, yOffset }) {
    const ref = useRef();
    const randomOffset = useMemo(() => Math.random() * Math.PI * 2, []);

    useFrame((state) => {
        // Math logic to orbit the sphere
        const t = state.clock.elapsedTime * speed + randomOffset;
        if (ref.current) {
            ref.current.position.x = Math.cos(t) * radius;
            ref.current.position.z = Math.sin(t) * radius;
            ref.current.position.y = Math.sin(t * 0.5) * yOffset; // Wobble effect
        }
    });

    return (
        <Trail width={0.3} color={color} length={8} decay={1} local={false}>
            <mesh ref={ref}>
                <sphereGeometry args={[0.03, 8, 8]} />
                <meshBasicMaterial color={color} toneMapped={false} />
            </mesh>
        </Trail>
    );
}

export function SatelliteSystem() {
    const satellites = useMemo(() => Array.from({ length: 6 }).map(() => ({
        color: ['#00e5ff', '#ff00aa', '#ffffff', '#4b6bfb'][Math.floor(Math.random() * 4)],
        speed: Math.random() * 0.4 + 0.1,
        radius: Math.random() * 1.5 + 2.4,
        yOffset: (Math.random() - 0.5) * 4,
    })), []);

    return (
        <group>
            {satellites.map((sat, i) => (
                <Satellite key={i} {...sat} />
            ))}
        </group>
    );
}
