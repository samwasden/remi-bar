export const FLOOR_HALF_SIZE = 12;
export const PLAYER_RADIUS = 0.45;
export const PLAYER_HEIGHT = 1.1;
export const PLAYER_SPEED = 5.2;
export const PLAYER_Y = 1.0;

export const FOOSBALL_TABLE_POSITION = { x: 0, y: 0.9, z: -0.45 };
export const FOOSBALL_ZONE_CENTER = { x: 0, z: FOOSBALL_TABLE_POSITION.z + 2.3 };
export const FOOSBALL_ZONE_RADIUS = 2.3;
export const POOL_TABLE_POSITION = { x: 5.55, y: 0.86, z: -0.55 };
export const POOL_ZONE_CENTER = { x: POOL_TABLE_POSITION.x, z: POOL_TABLE_POSITION.z + 2.2 };
export const POOL_ZONE_RADIUS = 2.2;

export const ROOM_WALL_WIDTH = 22.3;
export const ROOM_WALL_HEIGHT = 2.8;
export const ROOM_WALL_THICKNESS = 0.5;
export const ROOM_SIDE_WALL_SPAN_Z = 36;
export const FRONT_WALL_Z = 10.9;
export const SIDE_WALL_X = 10.9;
export const FRONT_DOOR_WIDTH = 2.6;
export const FRONT_DOOR_HEIGHT = 2.12;
export const FRONT_WALL_SIDE_WIDTH = (ROOM_WALL_WIDTH - FRONT_DOOR_WIDTH) * 0.5;
export const FRONT_WALL_TOP_HEIGHT = ROOM_WALL_HEIGHT - FRONT_DOOR_HEIGHT;
export const FRONT_DOOR_FRAME_THICKNESS = 0.1;
export const FRONT_DOOR_PANEL_GAP = 0.06;
export const FRONT_DOOR_PANEL_DEPTH = 0.06;
export const FRONT_DOOR_PANEL_WIDTH = FRONT_DOOR_WIDTH * 0.5 - FRONT_DOOR_PANEL_GAP * 0.5;
export const FRONT_DOOR_PANEL_HEIGHT = FRONT_DOOR_HEIGHT - 0.08;
export const FRONT_DOOR_OPEN_ANGLE = Math.PI * 0.36;
export const FRONT_DOOR_CLOSED_ANGLE = Math.PI * 0.02;
export const FRONT_DOOR_PANEL_CENTER_Z =
  FRONT_WALL_Z + ROOM_WALL_THICKNESS * 0.5 - FRONT_DOOR_PANEL_DEPTH * 0.5 - 0.02;

export const OUTSIDE_GROUND_WIDTH = 8.8;
export const OUTSIDE_GROUND_DEPTH = 6.6;
export const OUTSIDE_GROUND_CENTER_Z =
  FRONT_WALL_Z + ROOM_WALL_THICKNESS * 0.5 + OUTSIDE_GROUND_DEPTH * 0.5 + 0.35;

export const PLAYER_SPAWN_X = 0;
export const PLAYER_SPAWN_Z = OUTSIDE_GROUND_CENTER_Z + OUTSIDE_GROUND_DEPTH * 0.21;
export const PLAYER_WORLD_BOUNDS_MARGIN = PLAYER_RADIUS;
export const PLAYER_WORLD_MIN_X = -SIDE_WALL_X + PLAYER_WORLD_BOUNDS_MARGIN;
export const PLAYER_WORLD_MAX_X = SIDE_WALL_X - PLAYER_WORLD_BOUNDS_MARGIN;
export const PLAYER_WORLD_MIN_Z = -FLOOR_HALF_SIZE + PLAYER_WORLD_BOUNDS_MARGIN;
export const PLAYER_WORLD_MAX_Z =
  OUTSIDE_GROUND_CENTER_Z + OUTSIDE_GROUND_DEPTH * 0.5 - PLAYER_WORLD_BOUNDS_MARGIN;

export const NEON_SIGN_POSITION = {
  x: 0,
  y: ROOM_WALL_HEIGHT - 0.48,
  z: FRONT_WALL_Z + ROOM_WALL_THICKNESS * 0.5 + 0.018,
};

export const BAR_ZONE_CENTER = { x: 0, z: -7.25 };
export const BAR_ZONE_RADIUS = 2.1;
export const BAR_COUNTER_WIDTH = 9.4;
export const BAR_COUNTER_HEIGHT = 1.1;
export const BAR_COUNTER_DEPTH = 1.35;
export const BAR_COUNTER_POSITION = { x: 0, y: BAR_COUNTER_HEIGHT * 0.5, z: -8.9 };
export const BACK_WALL_Z = -11.45;
export const BACK_BAR_WIDTH = 8.7;
export const BACK_BAR_HEIGHT = 2.2;
export const BACK_BAR_DEPTH = 0.7;
export const BACK_BAR_POSITION = { x: 0, y: 1.15, z: -10.65 };
export const BARTENDER_POSITION = { x: 0, y: PLAYER_Y, z: -9.95 };

export const CAMERA_HEIGHT = 4.6;
export const CAMERA_DISTANCE = 6.8;
export const MATCH_CAMERA_Z_OFFSET = 3.6;
export const MATCH_CAMERA_POSITION = {
  x: FOOSBALL_TABLE_POSITION.x,
  y: 4.35,
  z: FOOSBALL_TABLE_POSITION.z + MATCH_CAMERA_Z_OFFSET,
};
export const MATCH_LOOK_TARGET = {
  x: FOOSBALL_TABLE_POSITION.x,
  y: 1.48,
  z: FOOSBALL_TABLE_POSITION.z,
};

export const POOL_MATCH_CAMERA_POSITION = {
  x: POOL_TABLE_POSITION.x,
  y: 3.65,
  z: POOL_TABLE_POSITION.z + 3.2,
};
export const POOL_MATCH_LOOK_TARGET = {
  x: POOL_TABLE_POSITION.x,
  y: POOL_TABLE_POSITION.y + 0.85,
  z: POOL_TABLE_POSITION.z - 0.22,
};

export const SIM_TABLE_HALF_WIDTH = 0.72;
export const SIM_TABLE_HALF_LENGTH = 1.2;
export const TABLE_BODY_HALF_WIDTH = 0.8;
export const TABLE_BODY_HALF_LENGTH = 1.45;
export const TABLE_BODY_HALF_HEIGHT = 0.6;
export const WALL_THICKNESS = 0.055;
export const WALL_HEIGHT = 0.168;
export const PLAYFIELD_HALF_WIDTH_WORLD = TABLE_BODY_HALF_WIDTH - WALL_THICKNESS;
export const PLAYFIELD_HALF_LENGTH_WORLD = TABLE_BODY_HALF_LENGTH - WALL_THICKNESS;
export const PLAYFIELD_Y = FOOSBALL_TABLE_POSITION.y + TABLE_BODY_HALF_HEIGHT + 0.01;

export const GOAL_OPENING_HALF_WORLD = (0.22 / SIM_TABLE_HALF_WIDTH) * PLAYFIELD_HALF_WIDTH_WORLD;
export const GOAL_DEPTH = 0.1;
export const GOAL_HEIGHT = WALL_HEIGHT;
export const GOAL_FRAME_THICKNESS = 0.008;
export const GOAL_NET_LINE_THICKNESS = 0.003;
export const GOAL_NET_COLUMNS = 14;
export const GOAL_NET_ROWS = 6;
export const GOAL_NET_DEPTH_COLUMNS = 5;

export const ROD_Y_OFFSET = 0.145;
export const FIGURE_Y_OFFSET = 0.21;
export const BALL_Y_OFFSET = 0.105;
export const BALL_RADIUS_VISUAL = 0.04;
export const ROD_RADIUS = 0.012;
export const ROD_OVERHANG = 1.2;
export const ROD_HANDLE_RADIUS = 0.02;
export const ROD_HANDLE_LENGTH = 0.2;
export const ROD_HANDLE_INSET = 0;
export const FIGURE_WIDTH = 0.049;
export const FIGURE_HEIGHT = 0.156;
export const FIGURE_DEPTH = 0.033;

export const CORNER_LIGHT_POST_HEIGHT = 0.66;
export const CORNER_LIGHT_PANEL_WIDTH = 0.2;
export const CORNER_LIGHT_PANEL_HEIGHT = 0.12;
export const CORNER_LIGHT_PANEL_DEPTH = 0.022;
export const CORNER_LIGHT_PANEL_GAP = 0.03;
export const CORNER_LIGHT_BULB_ROWS = 3;
export const CORNER_LIGHT_BULB_COLUMNS = 3;
export const CORNER_LIGHT_BULB_RADIUS = 0.011;
export const CORNER_LIGHT_PANEL_TILT = 0.35;

export const CHECKER_COLUMNS = 8;
export const CHECKER_ROWS = 12;
export const FIELD_LINE_WIDTH = 0.011;

export const SCOREBOARD_POSITION = {
  x: FOOSBALL_TABLE_POSITION.x,
  y: PLAYFIELD_Y + 0.84,
  z: FOOSBALL_TABLE_POSITION.z - TABLE_BODY_HALF_LENGTH - GOAL_DEPTH - 0.03,
};
export const SCOREBOARD_WIDTH = 1.38;
export const SCOREBOARD_HEIGHT = 0.5;
export const SCOREBOARD_DEPTH = 0.08;
export const SCOREBOARD_DISPLAY_WIDTH = 1.16;
export const SCOREBOARD_DISPLAY_HEIGHT = 0.34;

export const POOL_TABLE_HALF_WIDTH = 0.78;
export const POOL_TABLE_HALF_LENGTH = 1.38;
export const POOL_TABLE_HALF_HEIGHT = 0.56;
export const POOL_RAIL_HEIGHT = 0.1;
export const POOL_RAIL_THICKNESS = 0.08;
export const POOL_POCKET_RADIUS = 0.07;
export const POOL_SIM_HALF_WIDTH = 0.66;
export const POOL_SIM_HALF_LENGTH = 1.2;
export const POOL_BALL_RADIUS = 0.03;
export const POOL_PLAYFIELD_Y = POOL_TABLE_POSITION.y + POOL_TABLE_HALF_HEIGHT + 0.01;
export const POOL_HUD_POSITION = {
  x: POOL_TABLE_POSITION.x,
  y: POOL_PLAYFIELD_Y + 0.84,
  z: POOL_TABLE_POSITION.z - POOL_TABLE_HALF_LENGTH - 0.12,
};

export const ROD_FIGURE_OFFSETS: Record<string, number[]> = {
  home_goalie: [0],
  home_defense: [-0.25, 0.25],
  home_midfield: [-0.38, 0, 0.38],
  home_striker: [-0.34, 0, 0.34],
  away_goalie: [0],
  away_defense: [-0.25, 0.25],
  away_midfield: [-0.38, 0, 0.38],
  away_striker: [-0.34, 0, 0.34],
};
