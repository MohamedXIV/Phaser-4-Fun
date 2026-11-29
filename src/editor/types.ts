export type PhaserObjectType =
  | 'Image'
  | 'Sprite'
  | 'TileSprite'
  | 'NineSlice'
  | 'Text'
  | 'Container'
  | 'Layer'
  | 'Rectangle'
  | 'Ellipse'
  | 'Triangle'
  | 'ArcadeImage'
  | 'ArcadeSprite'
  | 'ParticleEmitter'
  | 'PrefabInstance';

export type VariableScope = 'METHOD' | 'CLASS' | 'PUBLIC' | 'NESTED_PREFAB';

export type FilterSlot = 'internal' | 'external';

export type Phaser4FilterType =
  | 'Bloom'
  | 'Blur'
  | 'Glow'
  | 'Shadow'
  | 'ColorMatrix'
  | 'Pixelate'
  | 'Vignette'
  | 'Barrel'
  | 'Bokeh'
  | 'Displacement';

export type ColorMatrixPreset =
  | 'none'
  | 'grayscale'
  | 'sepia'
  | 'negative'
  | 'vintage'
  | 'kodachrome'
  | 'technicolor'
  | 'night';

export type SceneProjection = 'orthographic' | 'isometric';

export type IsoTileTypeId =
  | 'moss_stone'
  | 'temple_floor'
  | 'sandstone_wall'
  | 'water'
  | 'energy_conduit'
  | 'wood_bridge'
  | 'pillar'
  | 'grass_block';

export interface IsoTileCell {
  ix: number;
  iy: number;
  iz: number;
  tileId: IsoTileTypeId;
  solid: boolean;
  tint?: string;
}

export type IsoTool = 'none' | 'brush' | 'eraser' | 'fill' | 'eyedropper';

export type PivotPreset =
  | 'center'
  | 'active'
  | 'topLeft'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomRight'
  | 'origin'
  | 'custom';

export interface PivotState {
  mode: PivotPreset;
  x: number;
  y: number;
  editing: boolean;
}

export type LayoutPresetId = 'default' | 'level-design' | 'isometric';

export interface Phaser4Filter {
  id: string;
  type: Phaser4FilterType;
  label: string;
  scope: VariableScope;
  slot: FilterSlot;
  active: boolean;
  color?: string;
  offsetX?: number;
  offsetY?: number;
  blurStrength?: number;
  strength?: number;
  steps?: number;
  outerStrength?: number;
  innerStrength?: number;
  knockout?: boolean;
  distance?: number;
  decay?: number;
  power?: number;
  samples?: number;
  intensity?: number;
  quality?: number;
  amount?: number;
  radius?: number;
  contrast?: number;
  preset?: ColorMatrixPreset;
  hue?: number;
  saturate?: number;
  brightness?: number;
  textureKey?: string;
}

export interface ArcadeBodyConfig {
  enabled: boolean;
  bodyType: 'dynamic' | 'static';
  isCircle: boolean;
  radius: number;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  velocityX: number;
  velocityY: number;
  gravityY: number;
  bounceX: number;
  bounceY: number;
  immovable: boolean;
  collideWorldBounds: boolean;
  allowGravity: boolean;
  dragX: number;
  dragY: number;
}

export interface UserComponentAttachment {
  id: string;
  componentId: string;
  properties: Record<string, string | number | boolean>;
}

export interface ParticleEmitterConfig {
  textureKey: string;
  frequency: number;
  lifespan: number;
  speedMin: number;
  speedMax: number;
  scaleStart: number;
  scaleEnd: number;
  alphaStart: number;
  alphaEnd: number;
  gravityY: number;
  tint: string;
  quantity: number;
  emitting: boolean;
}

export interface SceneGameObject {
  id: string;
  type: PhaserObjectType;
  label: string;
  scope: VariableScope;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  angle: number;
  originX: number;
  originY: number;
  flipX: boolean;
  flipY: boolean;
  visible: boolean;
  alpha: number;
  depth: number;
  scrollFactorX: number;
  scrollFactorY: number;
  tint: string;
  tintFill: boolean;
  blendMode: 'NORMAL' | 'ADD' | 'MULTIPLY' | 'SCREEN';
  locked?: boolean;
  editorVisible?: boolean;
  // Isometric grid coordinates (used in isometric projection mode)
  isoCoords?: { ix: number; iy: number; iz: number };
  // Texture / Sprite / TileSprite / NineSlice
  textureKey?: string;
  frame?: number;
  animationKey?: string;
  animationPlayOnAwake?: boolean;
  tilePositionX?: number;
  tilePositionY?: number;
  tileScaleX?: number;
  tileScaleY?: number;
  nineSliceLeft?: number;
  nineSliceRight?: number;
  nineSliceTop?: number;
  nineSliceBottom?: number;
  // Text
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontColor?: string;
  fontStyle?: 'normal' | 'bold' | 'italic' | 'bold italic';
  strokeColor?: string;
  strokeThickness?: number;
  align?: 'left' | 'center' | 'right';
  // Shape (Rectangle, Ellipse, Triangle)
  fillColor?: string;
  fillAlpha?: number;
  isStroked?: boolean;
  shapeStrokeColor?: string;
  lineWidth?: number;
  // Particle Emitter
  particleConfig?: ParticleEmitterConfig;
  // Phaser 4.2 Unified Filters (supported on Game Objects AND Layers)
  filters: Phaser4Filter[];
  // Arcade Physics
  arcadeBody?: ArcadeBodyConfig;
  // User Components
  components: UserComponentAttachment[];
  // Prefab Reference
  prefabId?: string;
  prefabProps?: Record<string, string | number | boolean>;
  // Hierarchy (Container / Layer)
  children?: SceneGameObject[];
}

export interface SceneObjectList {
  id: string;
  label: string;
  scope: VariableScope;
  objectIds: string[];
}

export interface SceneSettings {
  sceneKey: string;
  borderWidth: number;
  borderHeight: number;
  backgroundColor: string;
  snapEnabled: boolean;
  snapWidth: number;
  snapHeight: number;
  compilerOutputLanguage: 'TypeScript' | 'JavaScript';
  superClassName: string;
  exportClass: boolean;
  autoCompile: boolean;
  createMethodName: string;
  preloadMethodName: string;
  generateAwakeHandler: boolean;
  // Isometric 2.5D Studio settings
  projection?: SceneProjection;
  isoTileWidth?: number;
  isoTileHeight?: number;
  isoElevationStep?: number;
  isoCols?: number;
  isoRows?: number;
}

export interface UserPropertyDef {
  name: string;
  label: string;
  type: 'number' | 'string' | 'boolean' | 'color';
  defaultValue: string | number | boolean;
  tooltip?: string;
}

export interface SceneDocument {
  id: string;
  name: string;
  path: string;
  isPrefab: boolean;
  prefabUserProperties: UserPropertyDef[];
  settings: SceneSettings;
  objects: SceneGameObject[];
  lists: SceneObjectList[];
  userCode: string;
  // Isometric 2.5D tile data & floor state
  isoTiles?: Record<string, IsoTileCell>;
  activeElevation?: number;
  hiddenElevations?: number[];
}

export type AssetType = 'image' | 'spritesheet' | 'audio' | 'googleFont' | 'tilemapTiledJSON' | 'json';

export interface AssetPackItem {
  id: string;
  key: string;
  type: AssetType;
  url: string;
  frameWidth?: number;
  frameHeight?: number;
  frameCount?: number;
  fontFamily?: string;
  width?: number;
  height?: number;
}

export interface AssetPackSection {
  id: string;
  name: string;
  files: AssetPackItem[];
}

export interface AssetPackDocument {
  path: string;
  sections: AssetPackSection[];
}

export interface AnimationFrameRef {
  key: string;
  frame: number;
}

export interface SpriteAnimation {
  id: string;
  key: string;
  frameRate: number;
  repeat: number;
  yoyo: boolean;
  hideOnComplete: boolean;
  frames: AnimationFrameRef[];
}

export interface UserComponentDefinition {
  id: string;
  name: string;
  gameObjectType: string;
  exportClass: boolean;
  description: string;
  properties: UserPropertyDef[];
}

export type EditorTabKind =
  | 'scene'
  | 'prefab'
  | 'asset-pack'
  | 'animations'
  | 'components'
  | 'code';

export interface EditorTab {
  id: string;
  kind: EditorTabKind;
  title: string;
  targetId: string;
}

export type CanvasTool = 'select' | 'marquee' | 'scale' | 'rotate' | 'origin' | 'pan';

export interface WorkspaceProject {
  name: string;
  phaserVersion: string;
  scenes: SceneDocument[];
  assetPack: AssetPackDocument;
  animations: SpriteAnimation[];
  userComponents: UserComponentDefinition[];
}

export interface McpToolExecutionLog {
  id: string;
  timestamp: string;
  toolName: string;
  args: Record<string, unknown>;
  ok: boolean;
  result: unknown;
}
