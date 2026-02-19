import { Canvas, useFrame } from '@react-three/fiber';
import { CapsuleCollider, CuboidCollider, Physics, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Color,
  CanvasTexture,
  DoubleSide,
  Matrix4,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
  type Group,
  type InstancedMesh as ThreeInstancedMesh,
} from 'three';
import { FontLoader, type FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import helvetikerRegular from 'three/examples/fonts/helvetiker_regular.typeface.json';
import type { ServerMessage } from '@hack/protocol';

const FLOOR_HALF_SIZE = 12;
const PLAYER_RADIUS = 0.45;
const PLAYER_HEIGHT = 1.1;
const PLAYER_SPEED = 5.2;
const PLAYER_Y = 1.0;

const FOOSBALL_TABLE_POSITION = { x: 0, y: 0.9, z: -0.45 };
const FOOSBALL_ZONE_CENTER = { x: 0, z: FOOSBALL_TABLE_POSITION.z + 2.3 };
const FOOSBALL_ZONE_RADIUS = 2.3;
const ROOM_WALL_WIDTH = 22.3;
const ROOM_WALL_HEIGHT = 2.8;
const ROOM_WALL_THICKNESS = 0.5;
const ROOM_SIDE_WALL_SPAN_Z = 36;
const FRONT_WALL_Z = 10.9;
const SIDE_WALL_X = 10.9;
const FRONT_DOOR_WIDTH = 2.6;
const FRONT_DOOR_HEIGHT = 2.12;
const FRONT_WALL_SIDE_WIDTH = (ROOM_WALL_WIDTH - FRONT_DOOR_WIDTH) * 0.5;
const FRONT_WALL_TOP_HEIGHT = ROOM_WALL_HEIGHT - FRONT_DOOR_HEIGHT;
const FRONT_DOOR_FRAME_THICKNESS = 0.1;
const FRONT_DOOR_PANEL_GAP = 0.06;
const FRONT_DOOR_PANEL_DEPTH = 0.06;
const FRONT_DOOR_PANEL_WIDTH = FRONT_DOOR_WIDTH * 0.5 - FRONT_DOOR_PANEL_GAP * 0.5;
const FRONT_DOOR_PANEL_HEIGHT = FRONT_DOOR_HEIGHT - 0.08;
const FRONT_DOOR_OPEN_ANGLE = Math.PI * 0.36;
const FRONT_DOOR_CLOSED_ANGLE = Math.PI * 0.02;
const FRONT_DOOR_PANEL_CENTER_Z =
  FRONT_WALL_Z + ROOM_WALL_THICKNESS * 0.5 - FRONT_DOOR_PANEL_DEPTH * 0.5 - 0.02;
const OUTSIDE_GROUND_WIDTH = 8.8;
const OUTSIDE_GROUND_DEPTH = 6.6;
const OUTSIDE_GROUND_CENTER_Z =
  FRONT_WALL_Z + ROOM_WALL_THICKNESS * 0.5 + OUTSIDE_GROUND_DEPTH * 0.5 + 0.35;
const PLAYER_SPAWN_X = 0;
const PLAYER_WORLD_BOUNDS_MARGIN = PLAYER_RADIUS;
const PLAYER_WORLD_MIN_X = -SIDE_WALL_X + PLAYER_WORLD_BOUNDS_MARGIN;
const PLAYER_WORLD_MAX_X = SIDE_WALL_X - PLAYER_WORLD_BOUNDS_MARGIN;
const PLAYER_WORLD_MIN_Z = -FLOOR_HALF_SIZE + PLAYER_WORLD_BOUNDS_MARGIN;
const PLAYER_WORLD_MAX_Z =
  OUTSIDE_GROUND_CENTER_Z + OUTSIDE_GROUND_DEPTH * 0.5 - PLAYER_WORLD_BOUNDS_MARGIN;
const PLAYER_SPAWN_Z = OUTSIDE_GROUND_CENTER_Z + OUTSIDE_GROUND_DEPTH * 0.21;
const NEON_SIGN_POSITION = {
  x: 0,
  y: ROOM_WALL_HEIGHT - 0.48,
  z: FRONT_WALL_Z + ROOM_WALL_THICKNESS * 0.5 + 0.018,
};
const BAR_ZONE_CENTER = { x: 0, z: -7.25 };
const BAR_ZONE_RADIUS = 2.1;
const BAR_COUNTER_WIDTH = 9.4;
const BAR_COUNTER_HEIGHT = 1.1;
const BAR_COUNTER_DEPTH = 1.35;
const BAR_COUNTER_POSITION = { x: 0, y: BAR_COUNTER_HEIGHT * 0.5, z: -8.9 };
const BACK_WALL_Z = -11.45;
const BACK_BAR_WIDTH = 8.7;
const BACK_BAR_HEIGHT = 2.2;
const BACK_BAR_DEPTH = 0.7;
const BACK_BAR_POSITION = { x: 0, y: 1.15, z: -10.65 };
const BARTENDER_POSITION = { x: 0, y: PLAYER_Y, z: -9.95 };

const CAMERA_HEIGHT = 4.6;
const CAMERA_DISTANCE = 6.8;
const MATCH_CAMERA_Z_OFFSET = 3.6;
const MATCH_CAMERA_POSITION = {
  x: FOOSBALL_TABLE_POSITION.x,
  y: 4.35,
  z: FOOSBALL_TABLE_POSITION.z + MATCH_CAMERA_Z_OFFSET,
};
const MATCH_LOOK_TARGET = { x: FOOSBALL_TABLE_POSITION.x, y: 1.48, z: FOOSBALL_TABLE_POSITION.z };

const SIM_TABLE_HALF_WIDTH = 0.72;
const SIM_TABLE_HALF_LENGTH = 1.2;
const TABLE_BODY_HALF_WIDTH = 0.8;
const TABLE_BODY_HALF_LENGTH = 1.45;
const TABLE_BODY_HALF_HEIGHT = 0.6;
const WALL_THICKNESS = 0.055;
const WALL_HEIGHT = 0.168;
const PLAYFIELD_HALF_WIDTH_WORLD = TABLE_BODY_HALF_WIDTH - WALL_THICKNESS;
const PLAYFIELD_HALF_LENGTH_WORLD = TABLE_BODY_HALF_LENGTH - WALL_THICKNESS;
const PLAYFIELD_Y = FOOSBALL_TABLE_POSITION.y + TABLE_BODY_HALF_HEIGHT + 0.01;
const GOAL_OPENING_HALF_WORLD = (0.22 / SIM_TABLE_HALF_WIDTH) * PLAYFIELD_HALF_WIDTH_WORLD;
const GOAL_DEPTH = 0.1;
const GOAL_HEIGHT = WALL_HEIGHT;
const GOAL_FRAME_THICKNESS = 0.008;
const GOAL_NET_LINE_THICKNESS = 0.003;
const GOAL_NET_COLUMNS = 14;
const GOAL_NET_ROWS = 6;
const GOAL_NET_DEPTH_COLUMNS = 5;
const ROD_Y_OFFSET = 0.145;
const FIGURE_Y_OFFSET = 0.21;
const BALL_Y_OFFSET = 0.105;
const BALL_RADIUS_VISUAL = 0.04;
const ROD_RADIUS = 0.012;
const ROD_OVERHANG = 1.2;
const ROD_HANDLE_RADIUS = 0.02;
const ROD_HANDLE_LENGTH = 0.2;
const ROD_HANDLE_INSET = 0;
const FIGURE_WIDTH = 0.049;
const FIGURE_HEIGHT = 0.156;
const FIGURE_DEPTH = 0.033;
const CORNER_LIGHT_POST_HEIGHT = 0.66;
const CORNER_LIGHT_PANEL_WIDTH = 0.2;
const CORNER_LIGHT_PANEL_HEIGHT = 0.12;
const CORNER_LIGHT_PANEL_DEPTH = 0.022;
const CORNER_LIGHT_PANEL_GAP = 0.03;
const CORNER_LIGHT_BULB_ROWS = 3;
const CORNER_LIGHT_BULB_COLUMNS = 3;
const CORNER_LIGHT_BULB_RADIUS = 0.011;
const CORNER_LIGHT_PANEL_TILT = 0.35;
const CHECKER_COLUMNS = 8;
const CHECKER_ROWS = 12;
const FIELD_LINE_WIDTH = 0.011;
const SCOREBOARD_POSITION = {
  x: FOOSBALL_TABLE_POSITION.x,
  y: PLAYFIELD_Y + 0.84,
  z: FOOSBALL_TABLE_POSITION.z - TABLE_BODY_HALF_LENGTH - GOAL_DEPTH - 0.03,
};
const SCOREBOARD_WIDTH = 1.38;
const SCOREBOARD_HEIGHT = 0.5;
const SCOREBOARD_DEPTH = 0.08;
const SCOREBOARD_DISPLAY_WIDTH = 1.16;
const SCOREBOARD_DISPLAY_HEIGHT = 0.34;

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

const DIGIT_SEGMENT_LAYOUT: Record<SegmentName, { position: [number, number, number]; size: [number, number, number] }> = {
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

type SnapshotPayload = Extract<ServerMessage, { type: 'snapshot' }>['payload'];
type Team = 'home' | 'away';

const ROD_FIGURE_OFFSETS: Record<string, number[]> = {
  home_goalie: [0],
  home_defense: [-0.25, 0.25],
  home_midfield: [-0.38, 0, 0.38],
  home_striker: [-0.34, 0, 0.34],
  away_goalie: [0],
  away_defense: [-0.25, 0.25],
  away_midfield: [-0.38, 0, 0.38],
  away_striker: [-0.34, 0, 0.34],
};

interface Position2D {
  x: number;
  z: number;
}

interface BarWorldProps {
  onPlayerMove: (position: Position2D) => void;
  onNearFoosballChange: (near: boolean) => void;
  onNearBarChange: (near: boolean) => void;
  snapshot: SnapshotPayload | null;
  localTeam: Team | null;
  matchCameraActive: boolean;
  homePlayerName: string;
  awayPlayerName: string;
}

interface MovementState {
  forward: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function useMovementState() {
  const movement = useRef<MovementState>({
    forward: false,
    back: false,
    left: false,
    right: false,
  });

  useEffect(() => {
    function setKey(code: string, pressed: boolean): void {
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          movement.current.forward = pressed;
          return;
        case 'KeyS':
        case 'ArrowDown':
          movement.current.back = pressed;
          return;
        case 'KeyA':
        case 'ArrowLeft':
          movement.current.left = pressed;
          return;
        case 'KeyD':
        case 'ArrowRight':
          movement.current.right = pressed;
          return;
        default:
          return;
      }
    }

    const onKeyDown = (event: KeyboardEvent) => setKey(event.code, true);
    const onKeyUp = (event: KeyboardEvent) => setKey(event.code, false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return movement;
}

function simToWorldX(simX: number): number {
  return FOOSBALL_TABLE_POSITION.x + (simX / SIM_TABLE_HALF_WIDTH) * PLAYFIELD_HALF_WIDTH_WORLD;
}

function simToWorldZ(simZ: number): number {
  return FOOSBALL_TABLE_POSITION.z + (simZ / SIM_TABLE_HALF_LENGTH) * PLAYFIELD_HALF_LENGTH_WORLD;
}

function formatScore(value: number): string {
  const clamped = Math.max(0, Math.min(99, Math.floor(value)));
  return clamped.toString().padStart(2, '0');
}

function toDigitalName(name: string, fallback: string): string {
  const source = name.trim().length === 0 ? fallback : name;
  return source
    .toUpperCase()
    .replace(/[^A-Z0-9 -]/g, '?')
    .slice(0, 8);
}

function dotMatrixGlyphFor(character: string): readonly string[] {
  const glyph = DOT_MATRIX_GLYPHS[character];
  if (glyph !== undefined) {
    return glyph;
  }
  const fallback = DOT_MATRIX_GLYPHS['?'];
  if (fallback !== undefined) {
    return fallback;
  }
  return ['00000', '00000', '00000', '00000', '00000', '00000', '00000'];
}

function DotMatrixLabel(props: {
  text: string;
  position: [number, number, number];
  align: 'left' | 'center' | 'right';
  pixelSize?: number;
}) {
  const pixelSize = props.pixelSize ?? 0.008;
  const depth = 0.008;
  const gapUnits = 1;
  const characters = Array.from(props.text);
  const totalUnits =
    characters.length === 0
      ? 0
      : characters.length * DOT_MATRIX_COLUMNS + (characters.length - 1) * gapUnits;

  let startX = pixelSize * 0.5;
  if (props.align === 'center') {
    startX = -((totalUnits - 1) * pixelSize) * 0.5;
  } else if (props.align === 'right') {
    startX = -(totalUnits - 1) * pixelSize - pixelSize * 0.5;
  }
  const startY = ((DOT_MATRIX_ROWS - 1) * pixelSize) * 0.5;

  return (
    <group position={props.position}>
      {characters.map((character, characterIndex) => {
        const glyph = dotMatrixGlyphFor(character);
        const characterOffsetUnits = characterIndex * (DOT_MATRIX_COLUMNS + gapUnits);

        return glyph.map((rowData, row) =>
          rowData.split('').map((cell, column) => {
            if (cell !== '1') {
              return null;
            }
            const x = startX + (characterOffsetUnits + column) * pixelSize;
            const y = startY - row * pixelSize;
            return (
              <mesh key={`name-${characterIndex}-${row}-${column}`} position={[x, y, 0]}>
                <boxGeometry args={[pixelSize * 0.92, pixelSize * 0.92, depth]} />
                <meshStandardMaterial
                  color="#b6ff8f"
                  emissive="#86ff54"
                  emissiveIntensity={0.8}
                  roughness={0.3}
                  metalness={0.1}
                />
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
      {(Object.entries(DIGIT_SEGMENT_LAYOUT) as Array<
        [SegmentName, { position: [number, number, number]; size: [number, number, number] }]
      >).map(([segmentName, layout]) => {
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
      })}
    </group>
  );
}

function DigitalScorePair(props: { score: number; position: [number, number, number] }) {
  const padded = formatScore(props.score);
  const leftDigit = padded[0] ?? '0';
  const rightDigit = padded[1] ?? '0';

  return (
    <group position={props.position}>
      <SevenSegmentDigit digit={leftDigit} position={[-0.06, 0, 0]} />
      <SevenSegmentDigit digit={rightDigit} position={[0.06, 0, 0]} />
    </group>
  );
}

function FoosballScoreboardHud(
  props: Pick<BarWorldProps, 'snapshot' | 'matchCameraActive' | 'homePlayerName' | 'awayPlayerName'>,
) {
  const { snapshot, matchCameraActive, homePlayerName, awayPlayerName } = props;
  if (snapshot === null || !matchCameraActive) {
    return null;
  }

  const scanlineCount = 13;
  const homeLabel = toDigitalName(homePlayerName, 'HOME');
  const awayLabel = toDigitalName(awayPlayerName, 'AWAY');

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

      {Array.from({ length: scanlineCount }, (_, index) => {
        const t = scanlineCount <= 1 ? 0 : index / (scanlineCount - 1);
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
        <DigitalScorePair score={snapshot.homeScore} position={[-0.25, -0.012, 0]} />
        <DigitalScorePair score={snapshot.awayScore} position={[0.25, -0.012, 0]} />

        <mesh position={[0, 0.027, 0]}>
          <boxGeometry args={[0.015, 0.015, 0.01]} />
          <meshStandardMaterial color="#9eed77" emissive="#76eb4f" emissiveIntensity={0.75} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.046, 0]}>
          <boxGeometry args={[0.015, 0.015, 0.01]} />
          <meshStandardMaterial color="#9eed77" emissive="#76eb4f" emissiveIntensity={0.75} roughness={0.28} />
        </mesh>

        <DotMatrixLabel text={homeLabel} align="center" pixelSize={0.0068} position={[-0.25, 0.135, 0.004]} />
        <DotMatrixLabel text={awayLabel} align="center" pixelSize={0.0068} position={[0.25, 0.135, 0.004]} />
      </group>
    </group>
  );
}

function FoosballMatchVisual(props: Pick<BarWorldProps, 'snapshot' | 'localTeam' | 'matchCameraActive'>) {
  const { snapshot, localTeam } = props;
  if (snapshot === null) {
    return null;
  }

  const matchLightsOn = props.matchCameraActive;
  const cornerLightPositions = [
    {
      x: FOOSBALL_TABLE_POSITION.x - (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
      z: FOOSBALL_TABLE_POSITION.z - (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
    },
    {
      x: FOOSBALL_TABLE_POSITION.x + (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
      z: FOOSBALL_TABLE_POSITION.z - (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
    },
    {
      x: FOOSBALL_TABLE_POSITION.x - (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
      z: FOOSBALL_TABLE_POSITION.z + (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
    },
    {
      x: FOOSBALL_TABLE_POSITION.x + (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
      z: FOOSBALL_TABLE_POSITION.z + (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
    },
  ];

  const railSpanZ = TABLE_BODY_HALF_LENGTH * 2;
  const endWallSegmentWidth = TABLE_BODY_HALF_WIDTH - GOAL_OPENING_HALF_WORLD;
  const endWallSegmentCenterX = (TABLE_BODY_HALF_WIDTH + GOAL_OPENING_HALF_WORLD) * 0.5;
  const lineHeight = 0.003;
  const lineY = PLAYFIELD_Y + 0.006;
  const fieldInset = FIELD_LINE_WIDTH * 1.4;
  const fieldMinX = FOOSBALL_TABLE_POSITION.x - PLAYFIELD_HALF_WIDTH_WORLD + fieldInset;
  const fieldMaxX = FOOSBALL_TABLE_POSITION.x + PLAYFIELD_HALF_WIDTH_WORLD - fieldInset;
  const fieldMinZ = FOOSBALL_TABLE_POSITION.z - PLAYFIELD_HALF_LENGTH_WORLD + fieldInset;
  const fieldMaxZ = FOOSBALL_TABLE_POSITION.z + PLAYFIELD_HALF_LENGTH_WORLD - fieldInset;
  const fieldSpanX = fieldMaxX - fieldMinX;
  const fieldSpanZ = fieldMaxZ - fieldMinZ;
  const centerCircleRadius = PLAYFIELD_HALF_WIDTH_WORLD * 0.27;
  const penaltyDepth = PLAYFIELD_HALF_LENGTH_WORLD * 0.34;
  const penaltyHalfWidth = PLAYFIELD_HALF_WIDTH_WORLD * 0.58;
  const goalBoxDepth = PLAYFIELD_HALF_LENGTH_WORLD * 0.17;
  const goalBoxHalfWidth = PLAYFIELD_HALF_WIDTH_WORLD * 0.3;
  const penaltySpotOffset = PLAYFIELD_HALF_LENGTH_WORLD * 0.23;
  const cornerLightBaseY = PLAYFIELD_Y + WALL_HEIGHT;
  const tableRotationY = localTeam === 'home' ? Math.PI : 0;
  const checkerTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (context !== null) {
      context.fillStyle = '#4aa866';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#68c383';
      context.fillRect(0, 0, canvas.width * 0.5, canvas.height * 0.5);
      context.fillRect(canvas.width * 0.5, canvas.height * 0.5, canvas.width * 0.5, canvas.height * 0.5);
    }

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(CHECKER_COLUMNS * 0.5, CHECKER_ROWS * 0.5);
    texture.needsUpdate = true;
    return texture;
  }, []);

  useEffect(() => {
    return () => {
      checkerTexture.dispose();
    };
  }, [checkerTexture]);

  return (
    <group
      position={[FOOSBALL_TABLE_POSITION.x, 0, FOOSBALL_TABLE_POSITION.z]}
      rotation={[0, tableRotationY, 0]}
    >
      <group position={[-FOOSBALL_TABLE_POSITION.x, 0, -FOOSBALL_TABLE_POSITION.z]}>
        <group>
      <mesh
        position={[FOOSBALL_TABLE_POSITION.x, PLAYFIELD_Y + 0.001, FOOSBALL_TABLE_POSITION.z]}
        rotation={[-Math.PI * 0.5, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[PLAYFIELD_HALF_WIDTH_WORLD * 2, PLAYFIELD_HALF_LENGTH_WORLD * 2]} />
        <meshStandardMaterial
          color="#5bb876"
          map={checkerTexture}
          roughness={0.6}
          metalness={0.04}
        />
      </mesh>

      <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY, fieldMinZ]}>
        <boxGeometry args={[fieldSpanX, lineHeight, FIELD_LINE_WIDTH]} />
        <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY, fieldMaxZ]}>
        <boxGeometry args={[fieldSpanX, lineHeight, FIELD_LINE_WIDTH]} />
        <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[fieldMinX, lineY, FOOSBALL_TABLE_POSITION.z]}>
        <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, fieldSpanZ]} />
        <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[fieldMaxX, lineY, FOOSBALL_TABLE_POSITION.z]}>
        <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, fieldSpanZ]} />
        <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY, FOOSBALL_TABLE_POSITION.z]}>
        <boxGeometry args={[fieldSpanX, lineHeight, FIELD_LINE_WIDTH]} />
        <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY, FOOSBALL_TABLE_POSITION.z]} rotation={[-Math.PI * 0.5, 0, 0]}>
        <ringGeometry args={[centerCircleRadius - FIELD_LINE_WIDTH * 0.5, centerCircleRadius + FIELD_LINE_WIDTH * 0.5, 64]} />
        <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY + lineHeight * 0.5, FOOSBALL_TABLE_POSITION.z]}>
        <cylinderGeometry args={[FIELD_LINE_WIDTH * 0.55, FIELD_LINE_WIDTH * 0.55, lineHeight, 18]} />
        <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
      </mesh>

      {([-1, 1] as const).map((direction) => {
        const goalLineZ = FOOSBALL_TABLE_POSITION.z + direction * (PLAYFIELD_HALF_LENGTH_WORLD - fieldInset);
        const penaltyFrontZ = goalLineZ - direction * penaltyDepth;
        const goalBoxFrontZ = goalLineZ - direction * goalBoxDepth;
        const penaltySpanZ = Math.abs(goalLineZ - penaltyFrontZ);
        const goalBoxSpanZ = Math.abs(goalLineZ - goalBoxFrontZ);
        const penaltySideCenterZ = (goalLineZ + penaltyFrontZ) * 0.5;
        const goalBoxSideCenterZ = (goalLineZ + goalBoxFrontZ) * 0.5;
        const penaltySpotZ = goalLineZ - direction * penaltySpotOffset;

        return (
          <group key={`field-markings-${direction}`}>
            <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY, penaltyFrontZ]}>
              <boxGeometry args={[penaltyHalfWidth * 2, lineHeight, FIELD_LINE_WIDTH]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x - penaltyHalfWidth, lineY, penaltySideCenterZ]}>
              <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, penaltySpanZ]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x + penaltyHalfWidth, lineY, penaltySideCenterZ]}>
              <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, penaltySpanZ]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>

            <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY, goalBoxFrontZ]}>
              <boxGeometry args={[goalBoxHalfWidth * 2, lineHeight, FIELD_LINE_WIDTH]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x - goalBoxHalfWidth, lineY, goalBoxSideCenterZ]}>
              <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, goalBoxSpanZ]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
            <mesh position={[FOOSBALL_TABLE_POSITION.x + goalBoxHalfWidth, lineY, goalBoxSideCenterZ]}>
              <boxGeometry args={[FIELD_LINE_WIDTH, lineHeight, goalBoxSpanZ]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>

            <mesh position={[FOOSBALL_TABLE_POSITION.x, lineY + lineHeight * 0.5, penaltySpotZ]}>
              <cylinderGeometry args={[FIELD_LINE_WIDTH * 0.48, FIELD_LINE_WIDTH * 0.48, lineHeight, 16]} />
              <meshStandardMaterial color="#f4e7cb" emissive="#7d673f" emissiveIntensity={0.2} />
            </mesh>
          </group>
        );
      })}

      <mesh
        position={[
          FOOSBALL_TABLE_POSITION.x - (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z,
        ]}
        castShadow
      >
        <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, railSpanZ]} />
        <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh
        position={[
          FOOSBALL_TABLE_POSITION.x + (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z,
        ]}
        castShadow
      >
        <boxGeometry args={[WALL_THICKNESS, WALL_HEIGHT, railSpanZ]} />
        <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
      </mesh>

      <mesh
        position={[
          FOOSBALL_TABLE_POSITION.x - endWallSegmentCenterX,
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z - (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
        ]}
        castShadow
      >
        <boxGeometry args={[endWallSegmentWidth, WALL_HEIGHT, WALL_THICKNESS]} />
        <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh
        position={[
          FOOSBALL_TABLE_POSITION.x + endWallSegmentCenterX,
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z - (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
        ]}
        castShadow
      >
        <boxGeometry args={[endWallSegmentWidth, WALL_HEIGHT, WALL_THICKNESS]} />
        <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
      </mesh>

      <mesh
        position={[
          FOOSBALL_TABLE_POSITION.x - endWallSegmentCenterX,
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z + (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
        ]}
        castShadow
      >
        <boxGeometry args={[endWallSegmentWidth, WALL_HEIGHT, WALL_THICKNESS]} />
        <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh
        position={[
          FOOSBALL_TABLE_POSITION.x + endWallSegmentCenterX,
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z + (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
        ]}
        castShadow
      >
        <boxGeometry args={[endWallSegmentWidth, WALL_HEIGHT, WALL_THICKNESS]} />
        <meshStandardMaterial color="#3a2a1a" metalness={0.35} roughness={0.5} />
      </mesh>

      {([-1, 1] as const).map((direction) => {
        const goalLineInteriorZ = FOOSBALL_TABLE_POSITION.z + direction * PLAYFIELD_HALF_LENGTH_WORLD;
        const mouthZ = goalLineInteriorZ + direction * GOAL_FRAME_THICKNESS * 0.5;
        const backZ = mouthZ + direction * (GOAL_DEPTH - GOAL_FRAME_THICKNESS);
        const goalCenterZ = (mouthZ + backZ) * 0.5;
        const goalCenterY = PLAYFIELD_Y + GOAL_HEIGHT * 0.5;
        const leftX = FOOSBALL_TABLE_POSITION.x - GOAL_OPENING_HALF_WORLD;
        const rightX = FOOSBALL_TABLE_POSITION.x + GOAL_OPENING_HALF_WORLD;
        const goalDepthSpan = Math.abs(backZ - mouthZ);
        const targetCellSize = GOAL_HEIGHT / GOAL_NET_ROWS;
        const backNetColumns = Math.max(
          GOAL_NET_COLUMNS,
          Math.round((GOAL_OPENING_HALF_WORLD * 2) / targetCellSize),
        );
        const sideNetColumns = Math.max(
          GOAL_NET_DEPTH_COLUMNS,
          Math.round(goalDepthSpan / targetCellSize),
        );
        const topY = PLAYFIELD_Y + GOAL_HEIGHT;

        return (
          <group key={`goal-net-${direction}`}>
            <mesh position={[leftX, goalCenterY, mouthZ]} castShadow>
              <boxGeometry args={[GOAL_FRAME_THICKNESS, GOAL_HEIGHT, GOAL_FRAME_THICKNESS]} />
              <meshStandardMaterial color="#d0d0c0" metalness={0.16} roughness={0.48} />
            </mesh>
            <mesh position={[rightX, goalCenterY, mouthZ]} castShadow>
              <boxGeometry args={[GOAL_FRAME_THICKNESS, GOAL_HEIGHT, GOAL_FRAME_THICKNESS]} />
              <meshStandardMaterial color="#d0d0c0" metalness={0.16} roughness={0.48} />
            </mesh>
            <mesh
              position={[FOOSBALL_TABLE_POSITION.x, PLAYFIELD_Y + GOAL_HEIGHT - GOAL_FRAME_THICKNESS * 0.5, mouthZ]}
              castShadow
            >
              <boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2 + GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS]} />
              <meshStandardMaterial color="#d0d0c0" metalness={0.16} roughness={0.48} />
            </mesh>

            <mesh position={[leftX, goalCenterY, backZ]} castShadow>
              <boxGeometry args={[GOAL_FRAME_THICKNESS, GOAL_HEIGHT, GOAL_FRAME_THICKNESS]} />
              <meshStandardMaterial color="#b8b8aa" metalness={0.12} roughness={0.6} />
            </mesh>
            <mesh position={[rightX, goalCenterY, backZ]} castShadow>
              <boxGeometry args={[GOAL_FRAME_THICKNESS, GOAL_HEIGHT, GOAL_FRAME_THICKNESS]} />
              <meshStandardMaterial color="#b8b8aa" metalness={0.12} roughness={0.6} />
            </mesh>
            <mesh
              position={[FOOSBALL_TABLE_POSITION.x, PLAYFIELD_Y + GOAL_HEIGHT - GOAL_FRAME_THICKNESS * 0.5, backZ]}
              castShadow
            >
              <boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2 + GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS]} />
              <meshStandardMaterial color="#b8b8aa" metalness={0.12} roughness={0.6} />
            </mesh>

            <mesh position={[FOOSBALL_TABLE_POSITION.x, PLAYFIELD_Y + GOAL_FRAME_THICKNESS * 0.5, backZ]}>
              <boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2 + GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS, GOAL_FRAME_THICKNESS]} />
              <meshStandardMaterial color="#b8b8aa" metalness={0.1} roughness={0.62} />
            </mesh>

            <mesh position={[FOOSBALL_TABLE_POSITION.x, goalCenterY, backZ]}>
              <planeGeometry args={[GOAL_OPENING_HALF_WORLD * 2, GOAL_HEIGHT]} />
              <meshStandardMaterial
                color="#ddd8c8"
                transparent
                opacity={0.1}
                side={DoubleSide}
                roughness={0.8}
              />
            </mesh>
            <mesh
              position={[FOOSBALL_TABLE_POSITION.x, topY, goalCenterZ]}
              rotation={[-Math.PI * 0.5, 0, 0]}
            >
              <planeGeometry args={[GOAL_OPENING_HALF_WORLD * 2, goalDepthSpan]} />
              <meshStandardMaterial
                color="#ddd8c8"
                transparent
                opacity={0.08}
                side={DoubleSide}
                roughness={0.8}
              />
            </mesh>
            <mesh position={[leftX, goalCenterY, goalCenterZ]} rotation={[0, Math.PI * 0.5, 0]}>
              <planeGeometry args={[goalDepthSpan, GOAL_HEIGHT]} />
              <meshStandardMaterial
                color="#ddd8c8"
                transparent
                opacity={0.08}
                side={DoubleSide}
                roughness={0.8}
              />
            </mesh>
            <mesh position={[rightX, goalCenterY, goalCenterZ]} rotation={[0, Math.PI * 0.5, 0]}>
              <planeGeometry args={[goalDepthSpan, GOAL_HEIGHT]} />
              <meshStandardMaterial
                color="#ddd8c8"
                transparent
                opacity={0.08}
                side={DoubleSide}
                roughness={0.8}
              />
            </mesh>

            {Array.from({ length: backNetColumns + 1 }, (_, column) => {
              const x = leftX + (column / backNetColumns) * (rightX - leftX);
              return (
                <mesh key={`goal-v-${direction}-${column}`} position={[x, goalCenterY, backZ]}>
                  <boxGeometry args={[GOAL_NET_LINE_THICKNESS, GOAL_HEIGHT, GOAL_NET_LINE_THICKNESS]} />
                  <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                </mesh>
              );
            })}
            {Array.from({ length: GOAL_NET_ROWS + 1 }, (_, row) => {
              const y = PLAYFIELD_Y + (row / GOAL_NET_ROWS) * GOAL_HEIGHT;
              return (
                <mesh key={`goal-h-${direction}-${row}`} position={[FOOSBALL_TABLE_POSITION.x, y, backZ]}>
                  <boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2, GOAL_NET_LINE_THICKNESS, GOAL_NET_LINE_THICKNESS]} />
                  <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                </mesh>
              );
            })}

            {([-1, 1] as const).map((side) => {
              const sideX = FOOSBALL_TABLE_POSITION.x + side * GOAL_OPENING_HALF_WORLD;
              return (
                <group key={`goal-side-net-${direction}-${side}`}>
                  {Array.from({ length: sideNetColumns + 1 }, (_, column) => {
                    const z = mouthZ + direction * (column / sideNetColumns) * goalDepthSpan;
                    return (
                      <mesh key={`goal-side-v-${direction}-${side}-${column}`} position={[sideX, goalCenterY, z]}>
                        <boxGeometry args={[GOAL_NET_LINE_THICKNESS, GOAL_HEIGHT, GOAL_NET_LINE_THICKNESS]} />
                        <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                      </mesh>
                    );
                  })}
                  {Array.from({ length: GOAL_NET_ROWS + 1 }, (_, row) => {
                    const y = PLAYFIELD_Y + (row / GOAL_NET_ROWS) * GOAL_HEIGHT;
                    return (
                      <mesh key={`goal-side-h-${direction}-${side}-${row}`} position={[sideX, y, goalCenterZ]}>
                        <boxGeometry args={[GOAL_NET_LINE_THICKNESS, GOAL_NET_LINE_THICKNESS, goalDepthSpan]} />
                        <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                      </mesh>
                    );
                  })}
                </group>
              );
            })}

            {Array.from({ length: backNetColumns + 1 }, (_, column) => {
              const x = leftX + (column / backNetColumns) * (rightX - leftX);
              return (
                <mesh key={`goal-top-v-${direction}-${column}`} position={[x, topY, goalCenterZ]}>
                  <boxGeometry args={[GOAL_NET_LINE_THICKNESS, GOAL_NET_LINE_THICKNESS, goalDepthSpan]} />
                  <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                </mesh>
              );
            })}
            {Array.from({ length: sideNetColumns + 1 }, (_, row) => {
              const z = mouthZ + direction * (row / sideNetColumns) * goalDepthSpan;
              return (
                <mesh key={`goal-top-h-${direction}-${row}`} position={[FOOSBALL_TABLE_POSITION.x, topY, z]}>
                  <boxGeometry args={[GOAL_OPENING_HALF_WORLD * 2, GOAL_NET_LINE_THICKNESS, GOAL_NET_LINE_THICKNESS]} />
                  <meshStandardMaterial color="#d9d5c7" metalness={0.02} roughness={0.92} />
                </mesh>
              );
            })}
          </group>
        );
      })}

      {snapshot.rods.map((rod) => {
        const rodX = simToWorldX(rod.slide);
        const rodZ = simToWorldZ(rod.z);
        const rodY = PLAYFIELD_Y + ROD_Y_OFFSET;
        const isLocalTeamRod = localTeam !== null && rod.team === localTeam;
        const figureOffsets = ROD_FIGURE_OFFSETS[rod.rodId] ?? [];
        const figurePivotY = FIGURE_Y_OFFSET - ROD_Y_OFFSET;
        const rodLength = PLAYFIELD_HALF_WIDTH_WORLD * 2 + ROD_OVERHANG;

        return (
          <group key={rod.rodId} position={[rodX, rodY, rodZ]}>
            <mesh
              rotation={[0, 0, Math.PI * 0.5]}
              castShadow
            >
              <cylinderGeometry args={[ROD_RADIUS, ROD_RADIUS, rodLength, 24]} />
              <meshStandardMaterial
                color={isLocalTeamRod ? '#f2be74' : '#5a4128'}
                emissive={isLocalTeamRod ? '#8f4f10' : '#1a1108'}
                emissiveIntensity={isLocalTeamRod ? 0.24 : 0.05}
                metalness={0.35}
                roughness={0.4}
              />
            </mesh>

            <group rotation={[rod.spin, 0, 0]}>
              <mesh
                position={[rodLength * 0.5 - ROD_HANDLE_LENGTH * 0.5 - ROD_HANDLE_INSET, 0, 0]}
                rotation={[0, 0, Math.PI * 0.5]}
                castShadow
              >
                <cylinderGeometry args={[ROD_HANDLE_RADIUS, ROD_HANDLE_RADIUS, ROD_HANDLE_LENGTH, 20]} />
                <meshStandardMaterial
                  color={isLocalTeamRod ? '#d19950' : '#4b3522'}
                  emissive={isLocalTeamRod ? '#7d470f' : '#1a1108'}
                  emissiveIntensity={isLocalTeamRod ? 0.14 : 0.03}
                  metalness={0.16}
                  roughness={0.62}
                />
              </mesh>
              <mesh
                position={[-rodLength * 0.5 + ROD_HANDLE_LENGTH * 0.5 + ROD_HANDLE_INSET, 0, 0]}
                rotation={[0, 0, Math.PI * 0.5]}
                castShadow
              >
                <cylinderGeometry args={[ROD_HANDLE_RADIUS, ROD_HANDLE_RADIUS, ROD_HANDLE_LENGTH, 20]} />
                <meshStandardMaterial
                  color={isLocalTeamRod ? '#d19950' : '#4b3522'}
                  emissive={isLocalTeamRod ? '#7d470f' : '#1a1108'}
                  emissiveIntensity={isLocalTeamRod ? 0.14 : 0.03}
                  metalness={0.16}
                  roughness={0.62}
                />
              </mesh>

              {figureOffsets.map((offset) => {
                const figureX = simToWorldX(rod.slide + offset);
                return (
                  <group
                    key={`${rod.rodId}-${offset}`}
                    position={[figureX - rodX, figurePivotY, 0]}
                  >
                    <mesh castShadow>
                      <boxGeometry args={[FIGURE_WIDTH, FIGURE_HEIGHT, FIGURE_DEPTH]} />
                      <meshStandardMaterial
                        color={rod.team === 'home' ? '#ffbf78' : '#77baf7'}
                        emissive={isLocalTeamRod ? '#4d2805' : '#091723'}
                        emissiveIntensity={isLocalTeamRod ? 0.22 : 0.08}
                        roughness={0.5}
                      />
                    </mesh>
                    <mesh position={[0, -FIGURE_HEIGHT * 0.42, FIGURE_DEPTH * 0.32]} castShadow>
                      <boxGeometry args={[FIGURE_WIDTH * 0.72, FIGURE_HEIGHT * 0.24, FIGURE_DEPTH * 0.78]} />
                      <meshStandardMaterial
                        color={rod.team === 'home' ? '#f5b468' : '#67aee8'}
                        emissive={isLocalTeamRod ? '#4d2805' : '#091723'}
                        emissiveIntensity={isLocalTeamRod ? 0.18 : 0.06}
                        roughness={0.58}
                      />
                    </mesh>
                  </group>
                );
              })}
            </group>
          </group>
        );
      })}

      <mesh
        position={[simToWorldX(snapshot.ball.x), PLAYFIELD_Y + BALL_Y_OFFSET, simToWorldZ(snapshot.ball.z)]}
        castShadow
      >
        <sphereGeometry args={[BALL_RADIUS_VISUAL, 20, 20]} />
        <meshStandardMaterial color="#f6f6f6" metalness={0.3} roughness={0.25} />
      </mesh>

      {cornerLightPositions.map((corner, index) => {
        const panelYaw = Math.atan2(
          FOOSBALL_TABLE_POSITION.x - corner.x,
          FOOSBALL_TABLE_POSITION.z - corner.z,
        );

        return (
          <group key={`corner-light-${index}`}>
            <mesh position={[corner.x, cornerLightBaseY + 0.006, corner.z]} castShadow>
              <boxGeometry args={[0.038, 0.012, 0.038]} />
              <meshStandardMaterial color="#2f2117" metalness={0.45} roughness={0.45} />
            </mesh>
            <mesh
              position={[corner.x, cornerLightBaseY + CORNER_LIGHT_POST_HEIGHT * 0.5, corner.z]}
              castShadow
            >
              <cylinderGeometry args={[0.012, 0.014, CORNER_LIGHT_POST_HEIGHT, 14]} />
              <meshStandardMaterial color="#2c1f15" metalness={0.62} roughness={0.33} />
            </mesh>

            <group
              position={[
                corner.x,
                cornerLightBaseY + CORNER_LIGHT_POST_HEIGHT + CORNER_LIGHT_PANEL_HEIGHT * 0.15,
                corner.z,
              ]}
              rotation={[0, panelYaw, 0]}
            >
              <mesh position={[0, 0.004, -0.012]} castShadow>
                <boxGeometry
                  args={[
                    CORNER_LIGHT_PANEL_WIDTH * 2 + CORNER_LIGHT_PANEL_GAP + 0.04,
                    0.018,
                    0.028,
                  ]}
                />
                <meshStandardMaterial color="#3a2c1f" metalness={0.5} roughness={0.4} />
              </mesh>

              {([-1, 1] as const).map((side) => (
                <group
                  key={`light-panel-${side}`}
                  position={[side * (CORNER_LIGHT_PANEL_WIDTH * 0.5 + CORNER_LIGHT_PANEL_GAP * 0.5), 0, 0]}
                  rotation={[CORNER_LIGHT_PANEL_TILT, 0, 0]}
                >
                  <mesh castShadow>
                    <boxGeometry args={[CORNER_LIGHT_PANEL_WIDTH, CORNER_LIGHT_PANEL_HEIGHT, CORNER_LIGHT_PANEL_DEPTH]} />
                    <meshStandardMaterial color="#292929" metalness={0.62} roughness={0.34} />
                  </mesh>

                  {Array.from({ length: CORNER_LIGHT_BULB_ROWS * CORNER_LIGHT_BULB_COLUMNS }, (_, bulbIndex) => {
                    const row = Math.floor(bulbIndex / CORNER_LIGHT_BULB_COLUMNS);
                    const column = bulbIndex % CORNER_LIGHT_BULB_COLUMNS;
                    const bulbX =
                      ((column / (CORNER_LIGHT_BULB_COLUMNS - 1)) * 2 - 1) * CORNER_LIGHT_PANEL_WIDTH * 0.32;
                    const bulbY =
                      (1 - (row / (CORNER_LIGHT_BULB_ROWS - 1)) * 2) * CORNER_LIGHT_PANEL_HEIGHT * 0.3;
                    return (
                      <mesh
                        key={`bulb-${side}-${row}-${column}`}
                        position={[bulbX, bulbY, CORNER_LIGHT_PANEL_DEPTH * 0.58]}
                        castShadow
                      >
                        <sphereGeometry args={[CORNER_LIGHT_BULB_RADIUS, 10, 10]} />
                        <meshStandardMaterial
                          color="#ffe7bc"
                          emissive="#ffc97c"
                          emissiveIntensity={matchLightsOn ? 0.48 : 0.03}
                          metalness={0.15}
                          roughness={0.3}
                        />
                      </mesh>
                    );
                  })}
                </group>
              ))}
            </group>

            <pointLight
              position={[corner.x, cornerLightBaseY + CORNER_LIGHT_POST_HEIGHT + 0.02, corner.z]}
              intensity={matchLightsOn ? 4.9 : 0}
              distance={3.2}
              decay={2}
              color="#ffd59c"
            />
          </group>
        );
      })}
        </group>
      </group>
    </group>
  );
}

function PlayerController(
  props: Pick<
    BarWorldProps,
    'onPlayerMove' | 'onNearFoosballChange' | 'onNearBarChange' | 'snapshot' | 'localTeam' | 'matchCameraActive'
  >,
) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const movement = useMovementState();
  const nearFoosballRef = useRef(false);
  const nearBarRef = useRef(false);
  const cameraGoal = useMemo(() => new Vector3(), []);
  const lookTarget = useMemo(() => new Vector3(), []);
  const lookGoal = useMemo(() => new Vector3(), []);
  const playerPosition = useRef<Position2D | null>(null);

  useFrame((state, delta) => {
    const body = bodyRef.current;
    if (body === null) {
      return;
    }

    const translation = body.translation();
    if (playerPosition.current === null) {
      playerPosition.current = { x: translation.x, z: translation.z };
      lookTarget.set(translation.x, 0.85, translation.z);
    }

    const currentX = playerPosition.current.x;
    const currentZ = playerPosition.current.z;
    const canMove = !props.matchCameraActive;
    const directionX = canMove ? Number(movement.current.right) - Number(movement.current.left) : 0;
    const directionZ = canMove ? Number(movement.current.back) - Number(movement.current.forward) : 0;
    const length = Math.hypot(directionX, directionZ);
    const normalize = length > 0 ? 1 / length : 0;

    const nextX = clamp(
      currentX + directionX * normalize * PLAYER_SPEED * delta,
      PLAYER_WORLD_MIN_X,
      PLAYER_WORLD_MAX_X,
    );
    const nextZ = clamp(
      currentZ + directionZ * normalize * PLAYER_SPEED * delta,
      PLAYER_WORLD_MIN_Z,
      PLAYER_WORLD_MAX_Z,
    );
    playerPosition.current = { x: nextX, z: nextZ };

    body.setNextKinematicTranslation({ x: nextX, y: PLAYER_Y, z: nextZ });

    const nearFoosball = props.matchCameraActive
      ? true
      : Math.hypot(nextX - FOOSBALL_ZONE_CENTER.x, nextZ - FOOSBALL_ZONE_CENTER.z) <=
        FOOSBALL_ZONE_RADIUS;
    if (nearFoosballRef.current !== nearFoosball) {
      nearFoosballRef.current = nearFoosball;
      props.onNearFoosballChange(nearFoosball);
    }
    const nearBar = !props.matchCameraActive
      ? Math.hypot(nextX - BAR_ZONE_CENTER.x, nextZ - BAR_ZONE_CENTER.z) <= BAR_ZONE_RADIUS
      : false;
    if (nearBarRef.current !== nearBar) {
      nearBarRef.current = nearBar;
      props.onNearBarChange(nearBar);
    }

    props.onPlayerMove({ x: nextX, z: nextZ });

    if (props.matchCameraActive) {
      cameraGoal.set(MATCH_CAMERA_POSITION.x, MATCH_CAMERA_POSITION.y, MATCH_CAMERA_POSITION.z);
      lookGoal.set(MATCH_LOOK_TARGET.x, MATCH_LOOK_TARGET.y, MATCH_LOOK_TARGET.z);
    } else {
      cameraGoal.set(nextX, CAMERA_HEIGHT, nextZ + CAMERA_DISTANCE);
      lookGoal.set(nextX, 0.85, nextZ);
    }
    const cameraLerpAlpha = 1 - Math.exp(-delta * 10);
    const lookLerpAlpha = 1 - Math.exp(-delta * 14);
    state.camera.position.lerp(cameraGoal, cameraLerpAlpha);
    lookTarget.lerp(lookGoal, lookLerpAlpha);
    state.camera.lookAt(lookTarget);
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      colliders={false}
      position={[PLAYER_SPAWN_X, PLAYER_Y, PLAYER_SPAWN_Z]}
      canSleep={false}
      enabledRotations={[false, false, false]}
    >
      <CapsuleCollider args={[PLAYER_HEIGHT * 0.5, PLAYER_RADIUS]} />
      {!props.matchCameraActive ? (
        <mesh castShadow>
          <capsuleGeometry args={[PLAYER_RADIUS, PLAYER_HEIGHT, 10, 18]} />
          <meshStandardMaterial color="#d0d0d0" metalness={0.2} roughness={0.7} />
        </mesh>
      ) : null}
    </RigidBody>
  );
}

function FullDrinkGlass(props: {
  position: [number, number, number];
  radius: number;
  height: number;
  liquidColor: string;
}) {
  return (
    <group position={props.position}>
      <mesh castShadow>
        <cylinderGeometry args={[props.radius * 0.84, props.radius, props.height, 16, 1, true]} />
        <meshStandardMaterial color="#deecf4" transparent opacity={0.34} roughness={0.15} metalness={0.26} />
      </mesh>
      <mesh position={[0, -props.height * 0.12, 0]} castShadow>
        <cylinderGeometry args={[props.radius * 0.74, props.radius * 0.74, props.height * 0.72, 14]} />
        <meshStandardMaterial color={props.liquidColor} roughness={0.35} metalness={0.08} />
      </mesh>
      <mesh position={[0, -props.height * 0.5 + 0.008, 0]} castShadow>
        <cylinderGeometry args={[props.radius * 0.7, props.radius * 0.7, 0.016, 14]} />
        <meshStandardMaterial color="#deecf4" transparent opacity={0.5} roughness={0.26} metalness={0.2} />
      </mesh>
    </group>
  );
}

function BartenderNpc() {
  const ref = useRef<Group>(null);

  useFrame((state) => {
    const npc = ref.current;
    if (npc === null) {
      return;
    }

    const time = state.clock.getElapsedTime();
    const patrolX = Math.sin(time * 0.46) * 0.84;
    const patrolZ = Math.cos(time * 0.32) * 0.16;
    const bob = Math.sin(time * 1.6) * 0.014;

    npc.position.set(BARTENDER_POSITION.x + patrolX, BARTENDER_POSITION.y + bob, BARTENDER_POSITION.z + patrolZ);
    npc.rotation.y = Math.sin(time * 0.46) * 0.2;
  });

  return (
    <group ref={ref} position={[BARTENDER_POSITION.x, BARTENDER_POSITION.y, BARTENDER_POSITION.z]}>
      <mesh castShadow>
        <capsuleGeometry args={[PLAYER_RADIUS, PLAYER_HEIGHT, 10, 18]} />
        <meshStandardMaterial color="#d0d0d0" metalness={0.2} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.05, PLAYER_RADIUS * 0.77]} castShadow>
        <boxGeometry args={[PLAYER_RADIUS * 0.96, PLAYER_HEIGHT * 0.62, PLAYER_RADIUS * 0.54]} />
        <meshStandardMaterial color="#1f2a35" roughness={0.78} metalness={0.04} />
      </mesh>
      <mesh position={[0, -0.34, PLAYER_RADIUS * 0.73]} castShadow>
        <boxGeometry args={[PLAYER_RADIUS * 0.74, PLAYER_HEIGHT * 0.26, PLAYER_RADIUS * 0.46]} />
        <meshStandardMaterial color="#dbdedf" roughness={0.8} metalness={0.04} />
      </mesh>
    </group>
  );
}

interface BarCustomerNpcProps {
  baseX: number;
  baseZ: number;
  bodyColor: string;
  outfitColor: string;
  drinkColor: string;
  phaseOffset: number;
  scale?: number;
}

function BarCustomerNpc(props: BarCustomerNpcProps) {
  const ref = useRef<Group>(null);
  const scale = props.scale ?? 1;

  useFrame((state) => {
    const npc = ref.current;
    if (npc === null) {
      return;
    }

    const time = state.clock.getElapsedTime() + props.phaseOffset;
    const swayX = Math.sin(time * 0.9) * 0.05;
    const swayZ = Math.cos(time * 0.7) * 0.03;
    const bob = Math.sin(time * 1.8) * 0.012;

    npc.position.set(props.baseX + swayX, PLAYER_Y + bob, props.baseZ + swayZ);
    npc.rotation.y = Math.PI + swayX * 0.5;
  });

  return (
    <group ref={ref} scale={[scale, scale, scale]} position={[props.baseX, PLAYER_Y, props.baseZ]}>
      <mesh castShadow>
        <capsuleGeometry args={[PLAYER_RADIUS * 0.94, PLAYER_HEIGHT * 0.98, 10, 18]} />
        <meshStandardMaterial color={props.bodyColor} metalness={0.16} roughness={0.74} />
      </mesh>
      <mesh position={[0, 0.05, PLAYER_RADIUS * 0.77]} castShadow>
        <boxGeometry args={[PLAYER_RADIUS * 0.95, PLAYER_HEIGHT * 0.6, PLAYER_RADIUS * 0.52]} />
        <meshStandardMaterial color={props.outfitColor} roughness={0.75} metalness={0.04} />
      </mesh>
      <mesh position={[0.28, 0.02, 0.35]} castShadow>
        <capsuleGeometry args={[0.08, 0.15, 6, 8]} />
        <meshStandardMaterial color={props.bodyColor} roughness={0.68} metalness={0.08} />
      </mesh>
      <FullDrinkGlass position={[0.29, -0.03, 0.38]} radius={0.062} height={0.17} liquidColor={props.drinkColor} />
    </group>
  );
}

type BottleProfile = 'classic' | 'longneck' | 'stubby' | 'decanter';

interface RoundBottleProp {
  key: string;
  x: number;
  y: number;
  z: number;
  liquidColor: string;
  height: number;
  radius: number;
  profile: BottleProfile;
  fill: number;
}

interface SquareBottleProp {
  key: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  liquidColor: string;
  fill: number;
  neckHeight: number;
}

interface BrickTransform {
  position: [number, number, number];
  scale: [number, number, number];
  colorHex: number;
}

interface ProceduralBrickWallProps {
  position: [number, number, number];
  width: number;
  height: number;
  thickness: number;
  axis: 'x' | 'z';
  courseCount?: number;
  faces?: 'single' | 'both';
  outwardNormal?: -1 | 1;
}

function ProceduralBrickWall(props: ProceduralBrickWallProps) {
  const firstFaceRef = useRef<ThreeInstancedMesh | null>(null);
  const secondFaceRef = useRef<ThreeInstancedMesh | null>(null);
  const faces = props.faces ?? 'both';
  const outwardNormal = props.outwardNormal ?? 1;
  const normals: ReadonlyArray<-1 | 1> = faces === 'both' ? [-1, 1] : [outwardNormal];

  const transformsByFace = useMemo(() => {
    const courseCount = Math.max(1, Math.round(props.courseCount ?? 16));
    const mortarThickness = 0.018;
    const courseHeight = Math.max(
      0.08,
      (props.height - mortarThickness * (courseCount + 1)) / courseCount,
    );
    const targetBrickWidth = courseHeight * 2.35;
    const brickColumns = Math.max(
      1,
      Math.floor((props.width + mortarThickness) / (targetBrickWidth + mortarThickness)),
    );
    const brickWidth = Math.max(
      0.16,
      (props.width - mortarThickness * (brickColumns + 1)) / brickColumns,
    );
    const brickDepthBase = Math.min(0.125, props.thickness * 0.38);
    const minSpan = -props.width * 0.5 + mortarThickness;
    const maxSpan = props.width * 0.5 - mortarThickness;
    const wallFaceHalf = props.thickness * 0.5;

    function seededUnit(seed: number): number {
      const value = Math.sin(seed * 183.113 + 11.17) * 43758.5453;
      return value - Math.floor(value);
    }

    return normals.map((normal) => {
      const transforms: BrickTransform[] = [];
      for (let row = 0; row < courseCount; row += 1) {
        const rowYBase =
          -props.height * 0.5 +
          mortarThickness +
          courseHeight * 0.5 +
          row * (courseHeight + mortarThickness);
        const rowShift = row % 2 === 1 ? (brickWidth + mortarThickness) * 0.5 : 0;
        const maxColumnCount = brickColumns + 2;

        for (let column = -1; column <= maxColumnCount; column += 1) {
          const nominalCenterX =
            -props.width * 0.5 +
            mortarThickness +
            brickWidth * 0.5 +
            column * (brickWidth + mortarThickness) +
            rowShift;
          const nominalLeft = nominalCenterX - brickWidth * 0.5;
          const nominalRight = nominalCenterX + brickWidth * 0.5;
          if (nominalRight <= minSpan || nominalLeft >= maxSpan) {
            continue;
          }

          const left = Math.max(nominalLeft, minSpan);
          const right = Math.min(nominalRight, maxSpan);
          const clampedWidth = right - left;
          if (clampedWidth < 0.1) {
            continue;
          }

          const seedBase = row * 409 + column * 37 + (normal > 0 ? 1 : 2) * 71;
          const depthScale = 0.92 + seededUnit(seedBase + 1) * 0.2;
          const brickDepth = brickDepthBase * depthScale;
          const protrusion = 0.006 + seededUnit(seedBase + 2) * 0.014;
          const verticalJitter = (seededUnit(seedBase + 3) - 0.5) * 0.008;
          const brickFaceOffset = wallFaceHalf - brickDepth * 0.5 + protrusion;
          const hue = 0.03 + (seededUnit(seedBase + 4) - 0.5) * 0.018;
          const saturation = 0.5 + seededUnit(seedBase + 5) * 0.16;
          const lightness = 0.18 + seededUnit(seedBase + 6) * 0.12;
          const brickColorHex = new Color().setHSL(hue, saturation, lightness).getHex();
          const centerX = (left + right) * 0.5;
          const centerY = rowYBase + verticalJitter;

          if (props.axis === 'x') {
            transforms.push({
              position: [centerX, centerY, normal * brickFaceOffset],
              scale: [clampedWidth, courseHeight, brickDepth],
              colorHex: brickColorHex,
            });
          } else {
            transforms.push({
              position: [normal * brickFaceOffset, centerY, centerX],
              scale: [brickDepth, courseHeight, clampedWidth],
              colorHex: brickColorHex,
            });
          }
        }
      }

      return transforms;
    });
  }, [normals, props.axis, props.courseCount, props.height, props.thickness, props.width]);

  const firstFaceTransforms = transformsByFace[0] ?? [];
  const secondFaceTransforms = transformsByFace[1] ?? [];

  useEffect(() => {
    const firstMesh = firstFaceRef.current;
    if (firstMesh !== null) {
      const matrix = new Matrix4();
      const color = new Color();
      firstFaceTransforms.forEach((transform, index) => {
        matrix.makeScale(transform.scale[0], transform.scale[1], transform.scale[2]);
        matrix.setPosition(transform.position[0], transform.position[1], transform.position[2]);
        firstMesh.setMatrixAt(index, matrix);
        color.setHex(transform.colorHex);
        firstMesh.setColorAt(index, color);
      });
      firstMesh.instanceMatrix.needsUpdate = true;
      if (firstMesh.instanceColor !== null) {
        firstMesh.instanceColor.needsUpdate = true;
      }
    }
    const secondMesh = secondFaceRef.current;
    if (secondMesh !== null) {
      const matrix = new Matrix4();
      const color = new Color();
      secondFaceTransforms.forEach((transform, index) => {
        matrix.makeScale(transform.scale[0], transform.scale[1], transform.scale[2]);
        matrix.setPosition(transform.position[0], transform.position[1], transform.position[2]);
        secondMesh.setMatrixAt(index, matrix);
        color.setHex(transform.colorHex);
        secondMesh.setColorAt(index, color);
      });
      secondMesh.instanceMatrix.needsUpdate = true;
      if (secondMesh.instanceColor !== null) {
        secondMesh.instanceColor.needsUpdate = true;
      }
    }
  }, [firstFaceTransforms, secondFaceTransforms]);

  return (
    <group position={props.position}>
      <mesh castShadow receiveShadow>
        {props.axis === 'x' ? (
          <boxGeometry args={[props.width, props.height, props.thickness]} />
        ) : (
          <boxGeometry args={[props.thickness, props.height, props.width]} />
        )}
        <meshStandardMaterial color="#cfbaa6" roughness={0.96} metalness={0.01} />
      </mesh>

      {firstFaceTransforms.length > 0 ? (
        <instancedMesh
          ref={firstFaceRef}
          args={[undefined, undefined, firstFaceTransforms.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial vertexColors color="#7a3f2e" roughness={0.86} metalness={0.03} />
        </instancedMesh>
      ) : null}

      {secondFaceTransforms.length > 0 ? (
        <instancedMesh
          ref={secondFaceRef}
          args={[undefined, undefined, secondFaceTransforms.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial vertexColors color="#7a3f2e" roughness={0.86} metalness={0.03} />
        </instancedMesh>
      ) : null}
    </group>
  );
}

function BarGeometry(props: { gameModeActive: boolean }) {
  const shelfLevels = [1.08, 1.58, 2.08] as const;
  const shelfFrontZ = BACK_BAR_POSITION.z + BACK_BAR_DEPTH * 0.5 + 0.11;
  const counterTopY = BAR_COUNTER_POSITION.y + BAR_COUNTER_HEIGHT * 0.5 + 0.11;
  const showBarDecor = !props.gameModeActive;
  const frontWallLeftCenterX = -FRONT_DOOR_WIDTH * 0.5 - FRONT_WALL_SIDE_WIDTH * 0.5;
  const frontWallRightCenterX = FRONT_DOOR_WIDTH * 0.5 + FRONT_WALL_SIDE_WIDTH * 0.5;
  const frontWallTopCenterY = FRONT_DOOR_HEIGHT + FRONT_WALL_TOP_HEIGHT * 0.5;
  const frontDoorPanelCenterY = FRONT_DOOR_PANEL_HEIGHT * 0.5 + 0.02;
  const leftDoorHingeX = -FRONT_DOOR_WIDTH * 0.5 + FRONT_DOOR_FRAME_THICKNESS * 0.35;
  const rightDoorHingeX = FRONT_DOOR_WIDTH * 0.5 - FRONT_DOOR_FRAME_THICKNESS * 0.35;
  const leftLanternX = -FRONT_DOOR_WIDTH * 0.5 - 0.38;
  const rightLanternX = FRONT_DOOR_WIDTH * 0.5 + 0.38;
  const lanternY = 1.52;
  const lanternZ = FRONT_WALL_Z + ROOM_WALL_THICKNESS * 0.5 + 0.14;
  const leftDoorRef = useRef<Group>(null);
  const rightDoorRef = useRef<Group>(null);
  const [doorProximityActive, setDoorProximityActive] = useState(false);

  const [remiTextGeometry, barTextGeometry, remiWordWidth, barWordWidth] = useMemo(() => {
    const font = new FontLoader().parse(helvetikerRegular as FontData);

    function centerTextGeometry(geometry: TextGeometry): number {
      geometry.computeBoundingBox();
      const bounds = geometry.boundingBox;
      if (bounds !== null) {
        const width = bounds.max.x - bounds.min.x;
        geometry.translate(
          -(bounds.min.x + bounds.max.x) * 0.5,
          -(bounds.min.y + bounds.max.y) * 0.5,
          0,
        );
        return width;
      }
      return 0;
    }

    const remiGeometry = new TextGeometry('remi', {
      font,
      size: 0.3,
      depth: 0.045,
      curveSegments: 32,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.004,
      bevelOffset: 0,
      bevelSegments: 8,
    });
    const remiWidth = centerTextGeometry(remiGeometry);

    const barGeometry = new TextGeometry('BAR', {
      font,
      size: 0.29,
      depth: 0.04,
      curveSegments: 32,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.003,
      bevelOffset: 0,
      bevelSegments: 8,
    });
    const barWidth = centerTextGeometry(barGeometry);

    return [remiGeometry, barGeometry, remiWidth, barWidth] as const;
  }, []);

  useEffect(() => {
    return () => {
      remiTextGeometry.dispose();
      barTextGeometry.dispose();
    };
  }, [barTextGeometry, remiTextGeometry]);

  const barWordScaleX = 0.88;
  const signWordGap = 0.16;
  const barWordEffectiveWidth = barWordWidth * barWordScaleX;
  const signWordTotalWidth = remiWordWidth + signWordGap + barWordEffectiveWidth;
  const remiWordCenterX = -signWordTotalWidth * 0.5 + remiWordWidth * 0.5;
  const barWordCenterX = signWordTotalWidth * 0.5 - barWordEffectiveWidth * 0.5;

  useFrame((_, delta) => {
    const leftDoor = leftDoorRef.current;
    const rightDoor = rightDoorRef.current;
    if (leftDoor === null || rightDoor === null) {
      return;
    }

    const targetLeft = doorProximityActive ? FRONT_DOOR_OPEN_ANGLE : FRONT_DOOR_CLOSED_ANGLE;
    const targetRight = doorProximityActive ? -FRONT_DOOR_OPEN_ANGLE : -FRONT_DOOR_CLOSED_ANGLE;
    const doorLerpAlpha = 1 - Math.exp(-delta * 9);
    leftDoor.rotation.y += (targetLeft - leftDoor.rotation.y) * doorLerpAlpha;
    rightDoor.rotation.y += (targetRight - rightDoor.rotation.y) * doorLerpAlpha;
  });

  const [roundBottleProps, squareBottleProps] = useMemo(() => {
    const liquorPalette = [
      '#7a5a34',
      '#6f4e2f',
      '#6a532f',
      '#6c4630',
      '#5e422a',
      '#775632',
      '#594129',
      '#83633a',
      '#715338',
      '#634932',
      '#66553a',
      '#754d31',
      '#5a402d',
      '#85643b',
      '#5c3f2b',
      '#6f5435',
      '#704831',
      '#73593a',
      '#65472f',
      '#7b5a34',
    ] as const;
    const roundProfiles: readonly BottleProfile[] = ['classic', 'longneck', 'stubby', 'decanter'];
    const shelfRows = [
      { key: 'row1', y: 1.22, z: -10.24, startX: -3.34, endX: 2.4, count: 30 },
      { key: 'row2', y: 1.69, z: -10.23, startX: -3.08, endX: 2.36, count: 27 },
      { key: 'row3', y: 2.17, z: -10.24, startX: -2.34, endX: 2.24, count: 21 },
    ] as const;
    const roundProps: RoundBottleProp[] = [];
    const squareProps: SquareBottleProp[] = [];

    function seededUnit(seed: number): number {
      const value = Math.sin(seed * 127.1) * 43758.5453123;
      return value - Math.floor(value);
    }

    shelfRows.forEach((row, rowIndex) => {
      for (let index = 0; index < row.count; index += 1) {
        const progress = row.count > 1 ? index / (row.count - 1) : 0.5;
        const seedBase = rowIndex * 1000 + index * 37 + 11;
        const x = row.startX + (row.endX - row.startX) * progress + (seededUnit(seedBase) - 0.5) * 0.07;
        const y = row.y + (seededUnit(seedBase + 1) - 0.5) * 0.04;
        const z = row.z + (seededUnit(seedBase + 2) - 0.5) * 0.03;
        const liquidColor =
          liquorPalette[Math.floor(seededUnit(seedBase + 3) * liquorPalette.length)] ?? liquorPalette[0];
        const fill = 0.42 + seededUnit(seedBase + 4) * 0.34;
        const heightBase = rowIndex === 2 ? 0.26 : 0.29;
        const heightRange = rowIndex === 2 ? 0.09 : 0.13;
        const height = heightBase + seededUnit(seedBase + 5) * heightRange;
        const squareChance = 0.45 + rowIndex * 0.04;

        if (seededUnit(seedBase + 6) < squareChance) {
          const width = 0.082 + seededUnit(seedBase + 7) * 0.052;
          const depth = width * (0.72 + seededUnit(seedBase + 8) * 0.34);
          const neckHeight = 0.045 + seededUnit(seedBase + 9) * 0.045;
          squareProps.push({
            key: `${row.key}_square_${index}`,
            x,
            y,
            z,
            width,
            height: height * (0.92 + seededUnit(seedBase + 10) * 0.16),
            depth,
            liquidColor,
            fill,
            neckHeight,
          });
        } else {
          const radius = 0.048 + seededUnit(seedBase + 7) * 0.036;
          const profile =
            roundProfiles[Math.floor(seededUnit(seedBase + 8) * roundProfiles.length)] ?? 'classic';
          roundProps.push({
            key: `${row.key}_round_${index}`,
            x,
            y,
            z,
            liquidColor,
            height,
            radius,
            profile,
            fill,
          });
        }
      }
    });

    return [roundProps, squareProps] as const;
  }, []);

  const cigaretteBoxProps = [
    { key: 'cig_box_counter', x: 1.22, y: counterTopY, z: BAR_COUNTER_POSITION.z + 0.3, color: '#d9d5cd', width: 0.18, height: 0.08, depth: 0.11 },
  ] as const;
  const packCigaretteOffsets = [0] as const;

  const zynTinProps = [
    { key: 'zyn_1', x: 0.84, y: counterTopY - 0.012, z: BAR_COUNTER_POSITION.z + 0.2, color: '#f4f4f4' },
    { key: 'zyn_2', x: 1.0, y: counterTopY - 0.012, z: BAR_COUNTER_POSITION.z + 0.2, color: '#dce5f8' },
  ] as const;

  const counterGlassProps = [
    { key: 'glass_1', x: -1.52, z: BAR_COUNTER_POSITION.z + 0.18, radius: 0.074, height: 0.19 },
    { key: 'glass_2', x: -1.03, z: BAR_COUNTER_POSITION.z + 0.21, radius: 0.062, height: 0.2 },
  ] as const;

  const coasterProps = [
    { key: 'coaster_1', x: -1.52, z: BAR_COUNTER_POSITION.z + 0.18, radius: 0.084 },
  ] as const;

  const napkinProps = [
    { key: 'napkin_1', x: 1.58, z: BAR_COUNTER_POSITION.z + 0.24, rotationY: -Math.PI * 0.15 },
  ] as const;

  const looseCigaretteProps = [
    { key: 'loose_cig_1', x: 1.54, y: counterTopY + 0.012, z: BAR_COUNTER_POSITION.z + 0.22, rz: Math.PI * 0.12 },
  ] as const;

  return (
    <>
      <mesh receiveShadow position={[0, -0.05, 0]}>
        <boxGeometry args={[FLOOR_HALF_SIZE * 2, 0.1, FLOOR_HALF_SIZE * 2]} />
        <meshStandardMaterial color="#3a2d1e" roughness={0.9} metalness={0.08} />
      </mesh>

      <ProceduralBrickWall
        position={[0, ROOM_WALL_HEIGHT * 0.5, BACK_WALL_Z]}
        width={ROOM_WALL_WIDTH}
        height={ROOM_WALL_HEIGHT}
        thickness={ROOM_WALL_THICKNESS}
        axis="x"
        faces="both"
      />

      <ProceduralBrickWall
        position={[frontWallLeftCenterX, ROOM_WALL_HEIGHT * 0.5, FRONT_WALL_Z]}
        width={FRONT_WALL_SIDE_WIDTH}
        height={ROOM_WALL_HEIGHT}
        thickness={ROOM_WALL_THICKNESS}
        axis="x"
        faces="both"
      />

      <ProceduralBrickWall
        position={[frontWallRightCenterX, ROOM_WALL_HEIGHT * 0.5, FRONT_WALL_Z]}
        width={FRONT_WALL_SIDE_WIDTH}
        height={ROOM_WALL_HEIGHT}
        thickness={ROOM_WALL_THICKNESS}
        axis="x"
        faces="both"
      />

      <ProceduralBrickWall
        position={[0, frontWallTopCenterY, FRONT_WALL_Z]}
        width={FRONT_DOOR_WIDTH}
        height={FRONT_WALL_TOP_HEIGHT}
        thickness={ROOM_WALL_THICKNESS}
        axis="x"
        courseCount={4}
        faces="both"
      />

      <ProceduralBrickWall
        position={[-SIDE_WALL_X, ROOM_WALL_HEIGHT * 0.5, 0]}
        width={ROOM_SIDE_WALL_SPAN_Z}
        height={ROOM_WALL_HEIGHT}
        thickness={ROOM_WALL_THICKNESS}
        axis="z"
        faces="both"
      />

      <ProceduralBrickWall
        position={[SIDE_WALL_X, ROOM_WALL_HEIGHT * 0.5, 0]}
        width={ROOM_SIDE_WALL_SPAN_Z}
        height={ROOM_WALL_HEIGHT}
        thickness={ROOM_WALL_THICKNESS}
        axis="z"
        faces="both"
      />

      <mesh position={[0, 0.02, FRONT_WALL_Z + 0.95]} receiveShadow>
        <boxGeometry args={[6.2, 0.04, 1.8]} />
        <meshStandardMaterial color="#2c2a29" roughness={0.82} metalness={0.06} />
      </mesh>
      <mesh position={[0, -0.05, OUTSIDE_GROUND_CENTER_Z]} receiveShadow>
        <boxGeometry args={[OUTSIDE_GROUND_WIDTH, 0.1, OUTSIDE_GROUND_DEPTH]} />
        <meshStandardMaterial color="#23292f" roughness={0.88} metalness={0.06} />
      </mesh>
      <pointLight
        position={[SIDE_WALL_X - 1.2, 3.15, OUTSIDE_GROUND_CENTER_Z + OUTSIDE_GROUND_DEPTH * 0.92]}
        intensity={2.35}
        distance={15}
        color="#ffd0a8"
      />
      <mesh position={[leftLanternX, lanternY, lanternZ]} castShadow>
        <cylinderGeometry args={[0.045, 0.05, 0.2, 12]} />
        <meshStandardMaterial color="#3a2a1f" roughness={0.5} metalness={0.35} />
      </mesh>
      <mesh position={[rightLanternX, lanternY, lanternZ]} castShadow>
        <cylinderGeometry args={[0.045, 0.05, 0.2, 12]} />
        <meshStandardMaterial color="#3a2a1f" roughness={0.5} metalness={0.35} />
      </mesh>
      <pointLight
        position={[leftLanternX, lanternY, lanternZ + 0.03]}
        intensity={2.0}
        distance={4.8}
        color="#ffc88c"
      />
      <pointLight
        position={[rightLanternX, lanternY, lanternZ + 0.03]}
        intensity={2.0}
        distance={4.8}
        color="#ffc88c"
      />

      <group
        position={[NEON_SIGN_POSITION.x + remiWordCenterX, NEON_SIGN_POSITION.y - 0.02, NEON_SIGN_POSITION.z + 0.02]}
        renderOrder={40}
      >
        <mesh geometry={remiTextGeometry} castShadow>
          <meshStandardMaterial
            color="#f6f6f6"
            emissive="#ffffff"
            emissiveIntensity={1.45}
            roughness={0.22}
            metalness={0.06}
          />
        </mesh>
        <mesh
          geometry={remiTextGeometry}
          scale={[1.06, 1.06, 1.01]}
          position={[0, 0, -0.004]}
          renderOrder={39}
        >
          <meshBasicMaterial color="#ffffff" transparent opacity={0.24} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>

      <group
        position={[NEON_SIGN_POSITION.x + barWordCenterX, NEON_SIGN_POSITION.y - 0.02, NEON_SIGN_POSITION.z + 0.02]}
        scale={[barWordScaleX, 1, 1]}
        renderOrder={42}
      >
        <mesh geometry={barTextGeometry} castShadow>
          <meshStandardMaterial
            color="#ff7575"
            emissive="#ff2d2d"
            emissiveIntensity={1.55}
            roughness={0.2}
            metalness={0.05}
          />
        </mesh>
        <mesh
          geometry={barTextGeometry}
          scale={[1.08, 1.08, 1.01]}
          position={[0, 0, -0.004]}
          renderOrder={41}
        >
          <meshBasicMaterial color="#ff4d4d" transparent opacity={0.26} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>

      <mesh position={[-FRONT_DOOR_WIDTH * 0.5, FRONT_DOOR_HEIGHT * 0.5, FRONT_WALL_Z]} castShadow>
        <boxGeometry args={[FRONT_DOOR_FRAME_THICKNESS, FRONT_DOOR_HEIGHT, ROOM_WALL_THICKNESS * 0.92]} />
        <meshStandardMaterial color="#2c1d13" roughness={0.62} metalness={0.2} />
      </mesh>
      <mesh position={[FRONT_DOOR_WIDTH * 0.5, FRONT_DOOR_HEIGHT * 0.5, FRONT_WALL_Z]} castShadow>
        <boxGeometry args={[FRONT_DOOR_FRAME_THICKNESS, FRONT_DOOR_HEIGHT, ROOM_WALL_THICKNESS * 0.92]} />
        <meshStandardMaterial color="#2c1d13" roughness={0.62} metalness={0.2} />
      </mesh>
      <mesh position={[0, FRONT_DOOR_HEIGHT + FRONT_DOOR_FRAME_THICKNESS * 0.5, FRONT_WALL_Z]} castShadow>
        <boxGeometry
          args={[
            FRONT_DOOR_WIDTH + FRONT_DOOR_FRAME_THICKNESS * 2,
            FRONT_DOOR_FRAME_THICKNESS,
            ROOM_WALL_THICKNESS * 0.92,
          ]}
        />
        <meshStandardMaterial color="#2c1d13" roughness={0.62} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.025, FRONT_WALL_Z]} receiveShadow>
        <boxGeometry
          args={[
            FRONT_DOOR_WIDTH + FRONT_DOOR_FRAME_THICKNESS * 2,
            0.05,
            ROOM_WALL_THICKNESS * 0.94,
          ]}
        />
        <meshStandardMaterial color="#473427" roughness={0.7} metalness={0.08} />
      </mesh>

      <group
        ref={leftDoorRef}
        position={[leftDoorHingeX, frontDoorPanelCenterY, FRONT_DOOR_PANEL_CENTER_Z]}
        rotation={[0, FRONT_DOOR_CLOSED_ANGLE, 0]}
      >
        <mesh position={[FRONT_DOOR_PANEL_WIDTH * 0.5, 0, 0]} castShadow>
          <boxGeometry args={[FRONT_DOOR_PANEL_WIDTH, FRONT_DOOR_PANEL_HEIGHT, FRONT_DOOR_PANEL_DEPTH]} />
          <meshStandardMaterial color="#2a1e18" roughness={0.56} metalness={0.24} />
        </mesh>
        <mesh position={[FRONT_DOOR_PANEL_WIDTH * 0.5, 0.03, FRONT_DOOR_PANEL_DEPTH * 0.5 + 0.001]} castShadow>
          <planeGeometry args={[FRONT_DOOR_PANEL_WIDTH * 0.72, FRONT_DOOR_PANEL_HEIGHT * 0.72]} />
          <meshStandardMaterial color="#a8d2e7" transparent opacity={0.24} roughness={0.06} metalness={0.24} />
        </mesh>
      </group>

      <group
        ref={rightDoorRef}
        position={[rightDoorHingeX, frontDoorPanelCenterY, FRONT_DOOR_PANEL_CENTER_Z]}
        rotation={[0, -FRONT_DOOR_CLOSED_ANGLE, 0]}
      >
        <mesh position={[-FRONT_DOOR_PANEL_WIDTH * 0.5, 0, 0]} castShadow>
          <boxGeometry args={[FRONT_DOOR_PANEL_WIDTH, FRONT_DOOR_PANEL_HEIGHT, FRONT_DOOR_PANEL_DEPTH]} />
          <meshStandardMaterial color="#2a1e18" roughness={0.56} metalness={0.24} />
        </mesh>
        <mesh position={[-FRONT_DOOR_PANEL_WIDTH * 0.5, 0.03, FRONT_DOOR_PANEL_DEPTH * 0.5 + 0.001]} castShadow>
          <planeGeometry args={[FRONT_DOOR_PANEL_WIDTH * 0.72, FRONT_DOOR_PANEL_HEIGHT * 0.72]} />
          <meshStandardMaterial color="#a8d2e7" transparent opacity={0.24} roughness={0.06} metalness={0.24} />
        </mesh>
      </group>

      <mesh position={[-0.2, frontDoorPanelCenterY, FRONT_DOOR_PANEL_CENTER_Z + 0.05]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.18, 14]} />
        <meshStandardMaterial color="#d7b17b" roughness={0.36} metalness={0.44} />
      </mesh>
      <mesh position={[0.2, frontDoorPanelCenterY, FRONT_DOOR_PANEL_CENTER_Z + 0.05]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, 0.18, 14]} />
        <meshStandardMaterial color="#d7b17b" roughness={0.36} metalness={0.44} />
      </mesh>

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          sensor
          args={[FRONT_DOOR_WIDTH * 0.65, FRONT_DOOR_HEIGHT * 0.56, 1.45]}
          position={[0, FRONT_DOOR_HEIGHT * 0.56, FRONT_WALL_Z + 0.88]}
          onIntersectionEnter={() => {
            setDoorProximityActive(true);
          }}
          onIntersectionExit={() => {
            setDoorProximityActive(false);
          }}
        />
      </RigidBody>

      {showBarDecor ? (
        <>
          <mesh
            position={[BAR_COUNTER_POSITION.x, BAR_COUNTER_POSITION.y, BAR_COUNTER_POSITION.z]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[BAR_COUNTER_WIDTH, BAR_COUNTER_HEIGHT, BAR_COUNTER_DEPTH]} />
            <meshStandardMaterial color="#2d1d13" roughness={0.65} metalness={0.08} />
          </mesh>
          <mesh
            position={[BAR_COUNTER_POSITION.x, BAR_COUNTER_POSITION.y + BAR_COUNTER_HEIGHT * 0.48, BAR_COUNTER_POSITION.z]}
            castShadow
          >
            <boxGeometry args={[BAR_COUNTER_WIDTH, 0.09, BAR_COUNTER_DEPTH]} />
            <meshStandardMaterial color="#5f3d25" roughness={0.46} metalness={0.22} />
          </mesh>
          <mesh
            position={[BACK_BAR_POSITION.x, BACK_BAR_POSITION.y, BACK_BAR_POSITION.z]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[BACK_BAR_WIDTH, BACK_BAR_HEIGHT, BACK_BAR_DEPTH]} />
            <meshStandardMaterial color="#3b271a" roughness={0.6} metalness={0.12} />
          </mesh>
          {shelfLevels.map((levelY) => (
            <mesh key={`back-shelf-${levelY}`} position={[BACK_BAR_POSITION.x, levelY, shelfFrontZ]} castShadow>
              <boxGeometry args={[BACK_BAR_WIDTH * 0.95, 0.07, 0.22]} />
              <meshStandardMaterial color="#6e4a2f" roughness={0.48} metalness={0.14} />
            </mesh>
          ))}

          <group position={[-2.9, BAR_COUNTER_POSITION.y + BAR_COUNTER_HEIGHT * 0.5 + 0.03, BAR_COUNTER_POSITION.z]}>
            <mesh castShadow>
              <boxGeometry args={[0.52, 0.08, 0.28]} />
              <meshStandardMaterial color="#2a2a2a" metalness={0.4} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.07, 0.4, 16]} />
              <meshStandardMaterial color="#b4b7ba" metalness={0.74} roughness={0.22} />
            </mesh>
            <mesh position={[0.1, 0.41, 0]} castShadow>
              <boxGeometry args={[0.24, 0.08, 0.16]} />
              <meshStandardMaterial color="#c0c4c7" metalness={0.7} roughness={0.24} />
            </mesh>
            {[-0.08, 0, 0.08].map((tapX) => (
              <group key={`draft-tap-${tapX}`} position={[tapX, 0.36, 0.07]}>
                <mesh castShadow>
                  <boxGeometry args={[0.02, 0.11, 0.02]} />
                  <meshStandardMaterial color="#8e9498" metalness={0.72} roughness={0.24} />
                </mesh>
                <mesh position={[0, 0.085, 0]} castShadow>
                  <boxGeometry args={[0.045, 0.06, 0.03]} />
                  <meshStandardMaterial color="#9b5c2d" roughness={0.5} metalness={0.1} />
                </mesh>
              </group>
            ))}
          </group>

          {roundBottleProps.map((prop) => {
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
                  <meshStandardMaterial
                    color="#d7e4eb"
                    transparent
                    opacity={0.3}
                    roughness={0.1}
                    metalness={0.3}
                  />
                </mesh>
                <mesh position={[0, liquidOffsetY, 0]} castShadow>
                  <cylinderGeometry args={[liquidTopRadius, liquidBottomRadius, liquidHeight, 16]} />
                  <meshStandardMaterial color={prop.liquidColor} transparent opacity={0.75} roughness={0.38} metalness={0.08} />
                </mesh>
                {shoulderHeight > 0 ? (
                  <mesh position={[0, bodyHeight * 0.5 + shoulderHeight * 0.5 - 0.004, 0]} castShadow>
                    <cylinderGeometry args={[neckRadius * 1.45, bodyTopRadius * 0.78, shoulderHeight, 14]} />
                    <meshStandardMaterial
                      color="#d7e4eb"
                      transparent
                      opacity={0.28}
                      roughness={0.1}
                      metalness={0.28}
                    />
                  </mesh>
                ) : null}
                <mesh position={[0, bodyHeight * 0.5 + shoulderHeight + neckHeight * 0.5 - 0.004, 0]} castShadow>
                  <cylinderGeometry args={[neckRadius * 0.88, neckRadius, neckHeight, 12]} />
                  <meshStandardMaterial
                    color="#d7e4eb"
                    transparent
                    opacity={0.28}
                    roughness={0.1}
                    metalness={0.28}
                  />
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

          {squareBottleProps.map((prop, index) => {
            const shoulderHeight = 0.025 + (index % 2) * 0.01;
            const neckRadius = Math.min(prop.width, prop.depth) * (0.2 + (index % 3) * 0.04);
            const liquidHeight = Math.max(0.06, prop.height * prop.fill);
            const liquidY = -prop.height * 0.5 + liquidHeight * 0.5 + 0.009;

            return (
              <group key={prop.key} position={[prop.x, prop.y, prop.z]}>
                <mesh castShadow>
                  <boxGeometry args={[prop.width, prop.height, prop.depth]} />
                  <meshStandardMaterial
                    color="#d5e0e8"
                    transparent
                    opacity={0.28}
                    roughness={0.12}
                    metalness={0.28}
                  />
                </mesh>
                <mesh position={[0, liquidY, 0]} castShadow>
                  <boxGeometry args={[prop.width * 0.74, liquidHeight, prop.depth * 0.74]} />
                  <meshStandardMaterial color={prop.liquidColor} transparent opacity={0.74} roughness={0.42} metalness={0.06} />
                </mesh>
                <mesh position={[0, prop.height * 0.5 + shoulderHeight * 0.5 - 0.004, 0]} castShadow>
                  <boxGeometry args={[prop.width * 0.52, shoulderHeight, prop.depth * 0.52]} />
                  <meshStandardMaterial
                    color="#d5e0e8"
                    transparent
                    opacity={0.28}
                    roughness={0.12}
                    metalness={0.28}
                  />
                </mesh>
                <mesh
                  position={[0, prop.height * 0.5 + shoulderHeight + prop.neckHeight * 0.5 - 0.004, 0]}
                  castShadow
                >
                  <cylinderGeometry args={[neckRadius * 0.9, neckRadius, prop.neckHeight, 12]} />
                  <meshStandardMaterial
                    color="#d5e0e8"
                    transparent
                    opacity={0.28}
                    roughness={0.12}
                    metalness={0.28}
                  />
                </mesh>
                <mesh position={[0, prop.height * 0.5 + shoulderHeight + prop.neckHeight + 0.005, 0]} castShadow>
                  <cylinderGeometry args={[neckRadius * 1.02, neckRadius * 1.02, 0.01, 10]} />
                  <meshStandardMaterial color="#977b58" roughness={0.7} metalness={0.06} />
                </mesh>
              </group>
            );
          })}

          {cigaretteBoxProps.map((prop) => (
            <mesh key={prop.key} position={[prop.x, prop.y, prop.z]} castShadow>
              <boxGeometry args={[prop.width, prop.height, prop.depth]} />
              <meshStandardMaterial color={prop.color} roughness={0.58} metalness={0.08} />
            </mesh>
          ))}

          {packCigaretteOffsets.map((offset) => (
            <group
              key={`pack-cigarette-${offset}`}
              position={[1.22 + offset, counterTopY + 0.062, BAR_COUNTER_POSITION.z + 0.32]}
              rotation={[Math.PI * 0.04, 0, offset * 2]}
            >
              <mesh castShadow>
                <cylinderGeometry args={[0.009, 0.009, 0.1, 10]} />
                <meshStandardMaterial color="#f1f0ea" roughness={0.82} metalness={0.02} />
              </mesh>
              <mesh position={[0, 0.042, 0]} castShadow>
                <cylinderGeometry args={[0.0094, 0.0094, 0.024, 10]} />
                <meshStandardMaterial color="#cd9a63" roughness={0.74} metalness={0.04} />
              </mesh>
            </group>
          ))}

          {zynTinProps.map((prop) => (
            <mesh key={prop.key} position={[prop.x, prop.y, prop.z]} castShadow>
              <cylinderGeometry args={[0.05, 0.05, 0.04, 18]} />
              <meshStandardMaterial color={prop.color} roughness={0.52} metalness={0.2} />
            </mesh>
          ))}

          {coasterProps.map((coaster) => (
            <mesh key={coaster.key} position={[coaster.x, counterTopY - 0.016, coaster.z]} castShadow>
              <cylinderGeometry args={[coaster.radius, coaster.radius, 0.006, 20]} />
              <meshStandardMaterial color="#8e6b48" roughness={0.92} metalness={0.02} />
            </mesh>
          ))}

          {counterGlassProps.map((glass) => (
            <group key={glass.key} position={[glass.x, counterTopY, glass.z]}>
              <mesh castShadow>
                <cylinderGeometry args={[glass.radius * 0.74, glass.radius, glass.height, 16, 1, true]} />
                <meshStandardMaterial color="#dbe8ef" transparent opacity={0.34} roughness={0.12} metalness={0.28} />
              </mesh>
              <mesh position={[0, -glass.height * 0.5 + 0.008, 0]} castShadow>
                <cylinderGeometry args={[glass.radius * 0.66, glass.radius * 0.66, 0.016, 14]} />
                <meshStandardMaterial color="#dbe8ef" transparent opacity={0.48} roughness={0.2} metalness={0.22} />
              </mesh>
            </group>
          ))}

          {napkinProps.map((napkin) => (
            <mesh
              key={napkin.key}
              position={[napkin.x, counterTopY - 0.014, napkin.z]}
              rotation={[-Math.PI * 0.5, napkin.rotationY, 0]}
              castShadow
            >
              <planeGeometry args={[0.17, 0.15]} />
              <meshStandardMaterial color="#e5ddcf" side={DoubleSide} roughness={0.94} metalness={0} />
            </mesh>
          ))}

          {looseCigaretteProps.map((cigarette) => (
            <group
              key={cigarette.key}
              position={[cigarette.x, cigarette.y, cigarette.z]}
              rotation={[Math.PI * 0.5, 0, cigarette.rz]}
            >
              <mesh castShadow>
                <cylinderGeometry args={[0.01, 0.01, 0.2, 10]} />
                <meshStandardMaterial color="#f1f0ea" roughness={0.8} metalness={0.02} />
              </mesh>
              <mesh position={[0, 0.09, 0]} castShadow>
                <cylinderGeometry args={[0.0105, 0.0105, 0.026, 10]} />
                <meshStandardMaterial color="#cd9a63" roughness={0.74} metalness={0.04} />
              </mesh>
            </group>
          ))}

          <BartenderNpc />
          <BarCustomerNpc
            baseX={-2.2}
            baseZ={-7.55}
            bodyColor="#cdb296"
            outfitColor="#3b4e65"
            drinkColor="#a95f2f"
            phaseOffset={0.4}
            scale={1.04}
          />
          <BarCustomerNpc
            baseX={0.5}
            baseZ={-7.35}
            bodyColor="#d3b99f"
            outfitColor="#5f3f4b"
            drinkColor="#d19b47"
            phaseOffset={1.3}
            scale={0.96}
          />
          <BarCustomerNpc
            baseX={2.35}
            baseZ={-7.62}
            bodyColor="#c4ad95"
            outfitColor="#385d44"
            drinkColor="#cc7037"
            phaseOffset={2.2}
            scale={1.08}
          />

          <pointLight position={[-3.5, 2.1, -9.5]} intensity={4.2} distance={6.3} color="#ffc886" />
          <pointLight position={[3.5, 2.1, -9.5]} intensity={4.2} distance={6.3} color="#ffc886" />
        </>
      ) : null}

      <mesh position={[FOOSBALL_TABLE_POSITION.x, FOOSBALL_TABLE_POSITION.y, FOOSBALL_TABLE_POSITION.z]} castShadow>
        <boxGeometry args={[TABLE_BODY_HALF_WIDTH * 2, TABLE_BODY_HALF_HEIGHT * 2, TABLE_BODY_HALF_LENGTH * 2]} />
        <meshStandardMaterial color="#2b6f46" metalness={0.12} roughness={0.6} />
      </mesh>

      {!props.gameModeActive ? (
        <>
          <mesh
            position={[FOOSBALL_ZONE_CENTER.x, 0.03, FOOSBALL_ZONE_CENTER.z]}
            rotation={[-Math.PI * 0.5, 0, 0]}
          >
            <ringGeometry args={[FOOSBALL_ZONE_RADIUS - 0.3, FOOSBALL_ZONE_RADIUS, 64]} />
            <meshBasicMaterial color="#f2b25e" transparent opacity={0.28} />
          </mesh>
          <mesh
            position={[BAR_ZONE_CENTER.x, 0.03, BAR_ZONE_CENTER.z]}
            rotation={[-Math.PI * 0.5, 0, 0]}
          >
            <ringGeometry args={[BAR_ZONE_RADIUS - 0.26, BAR_ZONE_RADIUS, 64]} />
            <meshBasicMaterial color="#7cc0ef" transparent opacity={0.24} />
          </mesh>
        </>
      ) : null}
    </>
  );
}

function StaticColliders(props: { gameModeActive: boolean }) {
  const endWallSegmentWidth = TABLE_BODY_HALF_WIDTH - GOAL_OPENING_HALF_WORLD;
  const endWallSegmentCenterX = (TABLE_BODY_HALF_WIDTH + GOAL_OPENING_HALF_WORLD) * 0.5;
  const wallSpanZHalf = TABLE_BODY_HALF_LENGTH;
  const goalColliderDepth = GOAL_DEPTH - GOAL_FRAME_THICKNESS;
  const goalColliderCenterY = PLAYFIELD_Y + GOAL_HEIGHT * 0.5;
  const frontWallLeftCenterX = -FRONT_DOOR_WIDTH * 0.5 - FRONT_WALL_SIDE_WIDTH * 0.5;
  const frontWallRightCenterX = FRONT_DOOR_WIDTH * 0.5 + FRONT_WALL_SIDE_WIDTH * 0.5;
  const frontWallTopCenterY = FRONT_DOOR_HEIGHT + FRONT_WALL_TOP_HEIGHT * 0.5;

  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[FLOOR_HALF_SIZE, 0.2, FLOOR_HALF_SIZE]} position={[0, -0.2, 0]} />
      <CuboidCollider
        args={[OUTSIDE_GROUND_WIDTH * 0.5, 0.2, OUTSIDE_GROUND_DEPTH * 0.5]}
        position={[0, -0.2, OUTSIDE_GROUND_CENTER_Z]}
      />
      <CuboidCollider
        args={[ROOM_WALL_WIDTH * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_WALL_THICKNESS * 0.5]}
        position={[0, ROOM_WALL_HEIGHT * 0.5, BACK_WALL_Z]}
      />
      <CuboidCollider
        args={[FRONT_WALL_SIDE_WIDTH * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_WALL_THICKNESS * 0.5]}
        position={[frontWallLeftCenterX, ROOM_WALL_HEIGHT * 0.5, FRONT_WALL_Z]}
      />
      <CuboidCollider
        args={[FRONT_WALL_SIDE_WIDTH * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_WALL_THICKNESS * 0.5]}
        position={[frontWallRightCenterX, ROOM_WALL_HEIGHT * 0.5, FRONT_WALL_Z]}
      />
      <CuboidCollider
        args={[FRONT_DOOR_WIDTH * 0.5, FRONT_WALL_TOP_HEIGHT * 0.5, ROOM_WALL_THICKNESS * 0.5]}
        position={[0, frontWallTopCenterY, FRONT_WALL_Z]}
      />
      <CuboidCollider
        args={[ROOM_WALL_THICKNESS * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_SIDE_WALL_SPAN_Z * 0.5]}
        position={[-SIDE_WALL_X, ROOM_WALL_HEIGHT * 0.5, 0]}
      />
      <CuboidCollider
        args={[ROOM_WALL_THICKNESS * 0.5, ROOM_WALL_HEIGHT * 0.5, ROOM_SIDE_WALL_SPAN_Z * 0.5]}
        position={[SIDE_WALL_X, ROOM_WALL_HEIGHT * 0.5, 0]}
      />
      <CuboidCollider
        args={[TABLE_BODY_HALF_WIDTH, TABLE_BODY_HALF_HEIGHT, TABLE_BODY_HALF_LENGTH]}
        position={[FOOSBALL_TABLE_POSITION.x, FOOSBALL_TABLE_POSITION.y, FOOSBALL_TABLE_POSITION.z]}
      />
      {!props.gameModeActive ? (
        <>
          <CuboidCollider
            args={[BAR_COUNTER_WIDTH * 0.5, BAR_COUNTER_HEIGHT * 0.5, BAR_COUNTER_DEPTH * 0.5]}
            position={[BAR_COUNTER_POSITION.x, BAR_COUNTER_POSITION.y, BAR_COUNTER_POSITION.z]}
          />
          <CuboidCollider
            args={[BACK_BAR_WIDTH * 0.5, BACK_BAR_HEIGHT * 0.5, BACK_BAR_DEPTH * 0.5]}
            position={[BACK_BAR_POSITION.x, BACK_BAR_POSITION.y, BACK_BAR_POSITION.z]}
          />
        </>
      ) : null}
      <CuboidCollider
        args={[WALL_THICKNESS * 0.5, WALL_HEIGHT * 0.5, wallSpanZHalf]}
        position={[
          FOOSBALL_TABLE_POSITION.x - (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z,
        ]}
      />
      <CuboidCollider
        args={[WALL_THICKNESS * 0.5, WALL_HEIGHT * 0.5, wallSpanZHalf]}
        position={[
          FOOSBALL_TABLE_POSITION.x + (TABLE_BODY_HALF_WIDTH - WALL_THICKNESS * 0.5),
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z,
        ]}
      />
      <CuboidCollider
        args={[endWallSegmentWidth * 0.5, WALL_HEIGHT * 0.5, WALL_THICKNESS * 0.5]}
        position={[
          FOOSBALL_TABLE_POSITION.x - endWallSegmentCenterX,
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z - (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
        ]}
      />
      <CuboidCollider
        args={[endWallSegmentWidth * 0.5, WALL_HEIGHT * 0.5, WALL_THICKNESS * 0.5]}
        position={[
          FOOSBALL_TABLE_POSITION.x + endWallSegmentCenterX,
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z - (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
        ]}
      />
      <CuboidCollider
        args={[endWallSegmentWidth * 0.5, WALL_HEIGHT * 0.5, WALL_THICKNESS * 0.5]}
        position={[
          FOOSBALL_TABLE_POSITION.x - endWallSegmentCenterX,
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z + (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
        ]}
      />
      <CuboidCollider
        args={[endWallSegmentWidth * 0.5, WALL_HEIGHT * 0.5, WALL_THICKNESS * 0.5]}
        position={[
          FOOSBALL_TABLE_POSITION.x + endWallSegmentCenterX,
          PLAYFIELD_Y + WALL_HEIGHT * 0.5,
          FOOSBALL_TABLE_POSITION.z + (TABLE_BODY_HALF_LENGTH - WALL_THICKNESS * 0.5),
        ]}
      />
      {([-1, 1] as const).map((direction) => {
        const goalLineInteriorZ = FOOSBALL_TABLE_POSITION.z + direction * PLAYFIELD_HALF_LENGTH_WORLD;
        const mouthZ = goalLineInteriorZ + direction * GOAL_FRAME_THICKNESS * 0.5;
        const backZ = mouthZ + direction * goalColliderDepth;
        const goalCenterZ = (mouthZ + backZ) * 0.5;
        const leftX = FOOSBALL_TABLE_POSITION.x - GOAL_OPENING_HALF_WORLD;
        const rightX = FOOSBALL_TABLE_POSITION.x + GOAL_OPENING_HALF_WORLD;

        return (
          <group key={`goal-pocket-collider-${direction}`}>
            <CuboidCollider
              args={[GOAL_OPENING_HALF_WORLD, GOAL_HEIGHT * 0.5, GOAL_FRAME_THICKNESS * 0.5]}
              position={[FOOSBALL_TABLE_POSITION.x, goalColliderCenterY, backZ]}
            />
            <CuboidCollider
              args={[GOAL_FRAME_THICKNESS * 0.5, GOAL_HEIGHT * 0.5, goalColliderDepth * 0.5]}
              position={[leftX, goalColliderCenterY, goalCenterZ]}
            />
            <CuboidCollider
              args={[GOAL_FRAME_THICKNESS * 0.5, GOAL_HEIGHT * 0.5, goalColliderDepth * 0.5]}
              position={[rightX, goalColliderCenterY, goalCenterZ]}
            />
          </group>
        );
      })}
    </RigidBody>
  );
}

export function BarWorld(props: BarWorldProps) {
  const gameModeActive = props.matchCameraActive;
  const backgroundColor = gameModeActive ? '#07070a' : '#140f0b';
  const fogNear = gameModeActive ? 9 : 12;
  const fogFar = gameModeActive ? 24 : 28;

  return (
    <Canvas camera={{ position: [0, CAMERA_HEIGHT, CAMERA_DISTANCE], fov: 52 }} shadows>
      <color attach="background" args={[backgroundColor]} />
      <fog attach="fog" args={[backgroundColor, fogNear, fogFar]} />

      <hemisphereLight intensity={gameModeActive ? 0.22 : 0.34} groundColor="#1d1410" color="#f7e6c5" />
      <spotLight
        castShadow
        position={[0, 12, 3]}
        intensity={gameModeActive ? 220 : 180}
        angle={0.45}
        penumbra={0.55}
        color="#f4d9ad"
      />
      <pointLight position={[0, 3, -3]} intensity={gameModeActive ? 5.2 : 10} color="#ffc777" />

      <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60}>
        <StaticColliders gameModeActive={gameModeActive} />
        <BarGeometry gameModeActive={gameModeActive} />
        <FoosballMatchVisual
          snapshot={props.snapshot}
          localTeam={props.localTeam}
          matchCameraActive={props.matchCameraActive}
        />
        <FoosballScoreboardHud
          snapshot={props.snapshot}
          matchCameraActive={props.matchCameraActive}
          homePlayerName={props.homePlayerName}
          awayPlayerName={props.awayPlayerName}
        />
        <PlayerController
          onPlayerMove={props.onPlayerMove}
          onNearFoosballChange={props.onNearFoosballChange}
          onNearBarChange={props.onNearBarChange}
          snapshot={props.snapshot}
          localTeam={props.localTeam}
          matchCameraActive={props.matchCameraActive}
        />
      </Physics>
    </Canvas>
  );
}
