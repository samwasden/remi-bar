import type { RoundBottleProp, SquareBottleProp } from './barDecorData';

export function RoundBottleMeshes(props: { bottles: RoundBottleProp[] }) {
  return (
    <>
      {props.bottles.map((prop) => {
        let bodyTopScale = 0.82;
        let bodyBottomScale = 1;
        let neckRadiusScale = 0.3;
        let neckHeightScale = 0.28;
        let shoulderHeightScale = 0;

        if (prop.profile === 'longneck') {
          bodyTopScale = 0.74;
          bodyBottomScale = 0.94;
          neckRadiusScale = 0.24;
          neckHeightScale = 0.36;
        } else if (prop.profile === 'stubby') {
          bodyTopScale = 0.9;
          bodyBottomScale = 1.04;
          neckRadiusScale = 0.34;
          neckHeightScale = 0.2;
        } else if (prop.profile === 'decanter') {
          bodyTopScale = 0.68;
          bodyBottomScale = 0.96;
          neckRadiusScale = 0.2;
          neckHeightScale = 0.24;
          shoulderHeightScale = 0.12;
        }

        const bodyHeight = prop.height * (1 - neckHeightScale);
        const neckHeight = prop.height * neckHeightScale;
        const shoulderHeight = prop.height * shoulderHeightScale;
        const bodyTopRadius = prop.radius * bodyTopScale;
        const bodyBottomRadius = prop.radius * bodyBottomScale;
        const neckRadius = prop.radius * neckRadiusScale;
        const liquidHeight = Math.max(0.06, bodyHeight * prop.fill);
        const liquidOffsetY = -bodyHeight * 0.5 + liquidHeight * 0.5 + 0.008;
        const liquidTopRadius = bodyTopRadius * 0.76;
        const liquidBottomRadius = bodyBottomRadius * 0.74;

        return (
          <group key={prop.key} position={[prop.x, prop.y, prop.z]}>
            <mesh castShadow>
              <cylinderGeometry args={[bodyTopRadius, bodyBottomRadius, bodyHeight, 18]} />
              <meshStandardMaterial color="#d7e4eb" transparent opacity={0.3} roughness={0.1} metalness={0.3} />
            </mesh>
            <mesh position={[0, liquidOffsetY, 0]} castShadow>
              <cylinderGeometry args={[liquidTopRadius, liquidBottomRadius, liquidHeight, 16]} />
              <meshStandardMaterial color={prop.liquidColor} transparent opacity={0.75} roughness={0.38} metalness={0.08} />
            </mesh>
            {shoulderHeight > 0 ? (
              <mesh position={[0, bodyHeight * 0.5 + shoulderHeight * 0.5 - 0.004, 0]} castShadow>
                <cylinderGeometry args={[neckRadius * 1.45, bodyTopRadius * 0.78, shoulderHeight, 14]} />
                <meshStandardMaterial color="#d7e4eb" transparent opacity={0.28} roughness={0.1} metalness={0.28} />
              </mesh>
            ) : null}
            <mesh position={[0, bodyHeight * 0.5 + shoulderHeight + neckHeight * 0.5 - 0.004, 0]} castShadow>
              <cylinderGeometry args={[neckRadius * 0.88, neckRadius, neckHeight, 12]} />
              <meshStandardMaterial color="#d7e4eb" transparent opacity={0.28} roughness={0.1} metalness={0.28} />
            </mesh>
            {prop.fill > 0.66 ? (
              <mesh position={[0, bodyHeight * 0.5 + shoulderHeight + neckHeight * 0.26 - 0.004, 0]} castShadow>
                <cylinderGeometry args={[neckRadius * 0.72, neckRadius * 0.76, neckHeight * 0.45, 12]} />
                <meshStandardMaterial color={prop.liquidColor} transparent opacity={0.7} roughness={0.4} metalness={0.06} />
              </mesh>
            ) : null}
            <mesh position={[0, bodyHeight * 0.5 + shoulderHeight + neckHeight + 0.004, 0]} castShadow>
              <cylinderGeometry args={[neckRadius * 1.04, neckRadius * 1.04, 0.012, 10]} />
              <meshStandardMaterial color="#9f815b" roughness={0.68} metalness={0.06} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

export function SquareBottleMeshes(props: { bottles: SquareBottleProp[] }) {
  return (
    <>
      {props.bottles.map((prop, index) => {
        const shoulderHeight = 0.025 + (index % 2) * 0.01;
        const neckRadius = Math.min(prop.width, prop.depth) * (0.2 + (index % 3) * 0.04);
        const liquidHeight = Math.max(0.06, prop.height * prop.fill);
        const liquidY = -prop.height * 0.5 + liquidHeight * 0.5 + 0.009;

        return (
          <group key={prop.key} position={[prop.x, prop.y, prop.z]}>
            <mesh castShadow>
              <boxGeometry args={[prop.width, prop.height, prop.depth]} />
              <meshStandardMaterial color="#d5e0e8" transparent opacity={0.28} roughness={0.12} metalness={0.28} />
            </mesh>
            <mesh position={[0, liquidY, 0]} castShadow>
              <boxGeometry args={[prop.width * 0.74, liquidHeight, prop.depth * 0.74]} />
              <meshStandardMaterial color={prop.liquidColor} transparent opacity={0.74} roughness={0.42} metalness={0.06} />
            </mesh>
            <mesh position={[0, prop.height * 0.5 + shoulderHeight * 0.5 - 0.004, 0]} castShadow>
              <boxGeometry args={[prop.width * 0.52, shoulderHeight, prop.depth * 0.52]} />
              <meshStandardMaterial color="#d5e0e8" transparent opacity={0.28} roughness={0.12} metalness={0.28} />
            </mesh>
            <mesh position={[0, prop.height * 0.5 + shoulderHeight + prop.neckHeight * 0.5 - 0.004, 0]} castShadow>
              <cylinderGeometry args={[neckRadius * 0.9, neckRadius, prop.neckHeight, 12]} />
              <meshStandardMaterial color="#d5e0e8" transparent opacity={0.28} roughness={0.12} metalness={0.28} />
            </mesh>
            <mesh position={[0, prop.height * 0.5 + shoulderHeight + prop.neckHeight + 0.005, 0]} castShadow>
              <cylinderGeometry args={[neckRadius * 1.02, neckRadius * 1.02, 0.01, 10]} />
              <meshStandardMaterial color="#977b58" roughness={0.7} metalness={0.06} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}
