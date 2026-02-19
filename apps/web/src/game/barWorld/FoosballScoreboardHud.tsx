import { SCOREBOARD_DEPTH, SCOREBOARD_DISPLAY_HEIGHT, SCOREBOARD_DISPLAY_WIDTH, SCOREBOARD_HEIGHT, SCOREBOARD_POSITION, SCOREBOARD_WIDTH } from './constants';
import type { SnapshotPayload } from './types';
import { formatScore, toDigitalName } from './utils';

type SegmentName = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g';

const DIGIT_SEGMENTS: Record<string, SegmentName[]> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'g', 'e', 'd'],
  '3': ['a', 'b', 'g', 'c', 'd'],
  '4': ['f', 'g', 'b', 'c'],
  '5': ['a', 'f', 'g', 'c', 'd'],
  '6': ['a', 'f', 'g', 'e', 'c', 'd'],
  '7': ['a', 'b', 'c'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
};

const DIGIT_SEGMENT_LAYOUT: Record<
  SegmentName,
  { position: [number, number, number]; size: [number, number, number] }
> = {
  a: { position: [0, 0.095, 0], size: [0.072, 0.015, 0.012] },
  b: { position: [0.04, 0.048, 0], size: [0.015, 0.07, 0.012] },
  c: { position: [0.04, -0.048, 0], size: [0.015, 0.07, 0.012] },
  d: { position: [0, -0.095, 0], size: [0.072, 0.015, 0.012] },
  e: { position: [-0.04, -0.048, 0], size: [0.015, 0.07, 0.012] },
  f: { position: [-0.04, 0.048, 0], size: [0.015, 0.07, 0.012] },
  g: { position: [0, 0, 0], size: [0.072, 0.015, 0.012] },
};

const DOT_MATRIX_COLUMNS = 5;
const DOT_MATRIX_ROWS = 7;
const DOT_MATRIX_FALLBACK = ['00000', '00000', '00000', '00000', '00000', '00000', '00000'] as const;
const DOT_MATRIX_GLYPHS: Record<string, readonly string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00001', '00001', '00001', '00001', '10001', '10001', '01110'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function glyphFor(character: string): readonly string[] {
  return DOT_MATRIX_GLYPHS[character] ?? DOT_MATRIX_GLYPHS['?'] ?? DOT_MATRIX_FALLBACK;
}

function DotMatrixLabel(props: { text: string; position: [number, number, number] }) {
  const pixelSize = 0.0068;
  const gapUnits = 1;
  const chars = Array.from(props.text);
  const totalUnits = chars.length === 0 ? 0 : chars.length * DOT_MATRIX_COLUMNS + (chars.length - 1) * gapUnits;
  const startX = -((totalUnits - 1) * pixelSize) * 0.5;
  const startY = ((DOT_MATRIX_ROWS - 1) * pixelSize) * 0.5;

  return (
    <group position={props.position}>
      {chars.map((character, characterIndex) => {
        const glyph = glyphFor(character);
        const offset = characterIndex * (DOT_MATRIX_COLUMNS + gapUnits);
        return glyph.map((rowData, row) =>
          rowData.split('').map((cell, column) => {
            if (cell !== '1') {
              return null;
            }
            return (
              <mesh
                key={`name-${characterIndex}-${row}-${column}`}
                position={[startX + (offset + column) * pixelSize, startY - row * pixelSize, 0]}
              >
                <boxGeometry args={[pixelSize * 0.92, pixelSize * 0.92, 0.008]} />
                <meshStandardMaterial color="#b6ff8f" emissive="#86ff54" emissiveIntensity={0.8} roughness={0.3} metalness={0.1} />
              </mesh>
            );
          }),
        );
      })}
    </group>
  );
}

function SevenSegmentDigit(props: { digit: string; position: [number, number, number] }) {
  const activeSegments = new Set(DIGIT_SEGMENTS[props.digit] ?? []);

  return (
    <group position={props.position}>
      {(Object.entries(DIGIT_SEGMENT_LAYOUT) as Array<[SegmentName, (typeof DIGIT_SEGMENT_LAYOUT)[SegmentName]]>).map(
        ([segmentName, layout]) => {
          const enabled = activeSegments.has(segmentName);
          return (
            <mesh key={segmentName} position={layout.position}>
              <boxGeometry args={layout.size} />
              <meshStandardMaterial
                color={enabled ? '#b6ff8f' : '#243428'}
                emissive={enabled ? '#86ff54' : '#121f16'}
                emissiveIntensity={enabled ? 0.9 : 0.18}
                roughness={0.4}
                metalness={0.16}
              />
            </mesh>
          );
        },
      )}
    </group>
  );
}

function DigitalScorePair(props: { score: number; position: [number, number, number] }) {
  const [leftDigit, rightDigit] = formatScore(props.score).split('') as [string, string];
  return (
    <group position={props.position}>
      <SevenSegmentDigit digit={leftDigit} position={[-0.06, 0, 0]} />
      <SevenSegmentDigit digit={rightDigit} position={[0.06, 0, 0]} />
    </group>
  );
}

export function FoosballScoreboardHud(props: {
  snapshot: SnapshotPayload | null;
  matchCameraActive: boolean;
  homePlayerName: string;
  awayPlayerName: string;
}) {
  if (props.snapshot === null || !props.matchCameraActive) {
    return null;
  }

  const homeLabel = toDigitalName(props.homePlayerName, 'HOME');
  const awayLabel = toDigitalName(props.awayPlayerName, 'AWAY');

  return (
    <group position={[SCOREBOARD_POSITION.x, SCOREBOARD_POSITION.y, SCOREBOARD_POSITION.z]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[SCOREBOARD_WIDTH, SCOREBOARD_HEIGHT, SCOREBOARD_DEPTH]} />
        <meshStandardMaterial color="#111111" emissive="#1a1a1a" emissiveIntensity={0.14} metalness={0.28} roughness={0.36} />
      </mesh>
      <mesh position={[0, 0, SCOREBOARD_DEPTH * 0.5 + 0.003]}>
        <boxGeometry args={[SCOREBOARD_DISPLAY_WIDTH, SCOREBOARD_DISPLAY_HEIGHT, 0.012]} />
        <meshStandardMaterial color="#0a120d" emissive="#08140d" emissiveIntensity={0.32} metalness={0.08} roughness={0.5} />
      </mesh>
      {Array.from({ length: 13 }, (_, index) => {
        const t = index / 12;
        const y = SCOREBOARD_DISPLAY_HEIGHT * 0.5 - t * SCOREBOARD_DISPLAY_HEIGHT;
        return (
          <mesh key={`scoreboard-scanline-${index}`} position={[0, y, SCOREBOARD_DEPTH * 0.5 + 0.012]}>
            <boxGeometry args={[SCOREBOARD_DISPLAY_WIDTH * 0.98, 0.0022, 0.003]} />
            <meshStandardMaterial color="#1d2f21" emissive="#1f3524" emissiveIntensity={0.18} roughness={0.9} metalness={0.02} />
          </mesh>
        );
      })}
      <mesh position={[0, SCOREBOARD_HEIGHT * 0.18, SCOREBOARD_DEPTH * 0.5 + 0.018]}>
        <boxGeometry args={[0.18, 0.01, 0.01]} />
        <meshStandardMaterial color="#3b4a3c" emissive="#36543d" emissiveIntensity={0.28} roughness={0.55} />
      </mesh>
      <group position={[0, -0.01, SCOREBOARD_DEPTH * 0.5 + 0.021]}>
        <DigitalScorePair score={props.snapshot.homeScore} position={[-0.25, -0.012, 0]} />
        <DigitalScorePair score={props.snapshot.awayScore} position={[0.25, -0.012, 0]} />
        <mesh position={[0, 0.027, 0]}>
          <boxGeometry args={[0.015, 0.015, 0.01]} />
          <meshStandardMaterial color="#9eed77" emissive="#76eb4f" emissiveIntensity={0.75} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.046, 0]}>
          <boxGeometry args={[0.015, 0.015, 0.01]} />
          <meshStandardMaterial color="#9eed77" emissive="#76eb4f" emissiveIntensity={0.75} roughness={0.28} />
        </mesh>
        <DotMatrixLabel text={homeLabel} position={[-0.25, 0.135, 0.004]} />
        <DotMatrixLabel text={awayLabel} position={[0.25, 0.135, 0.004]} />
      </group>
    </group>
  );
}
