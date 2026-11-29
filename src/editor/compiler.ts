import type {
  AssetPackDocument,
  Phaser4Filter,
  SceneDocument,
  SceneGameObject,
  SpriteAnimation,
  UserComponentDefinition,
  WorkspaceProject,
} from './types';
import { flattenObjects } from './sceneOps';

function hexToPhaserNumber(hex: string | undefined, fallback = '0xffffff'): string {
  if (!hex) return fallback;
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `0x${clean.toLowerCase()}`;
  }
  return fallback;
}

function safeIdent(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9_$]/g, '_');
  return /^[0-9]/.test(cleaned) ? `_${cleaned}` : cleaned || 'obj';
}

function getPhaserTypeAnnotation(obj: SceneGameObject, project: WorkspaceProject): string {
  switch (obj.type) {
    case 'Image':
      return 'Phaser.GameObjects.Image';
    case 'Sprite':
      return 'Phaser.GameObjects.Sprite';
    case 'TileSprite':
      return 'Phaser.GameObjects.TileSprite';
    case 'NineSlice':
      return 'Phaser.GameObjects.NineSlice';
    case 'Text':
      return 'Phaser.GameObjects.Text';
    case 'Container':
      return 'Phaser.GameObjects.Container';
    case 'Layer':
      return 'Phaser.GameObjects.Layer';
    case 'Rectangle':
      return 'Phaser.GameObjects.Rectangle';
    case 'Ellipse':
      return 'Phaser.GameObjects.Ellipse';
    case 'Triangle':
      return 'Phaser.GameObjects.Triangle';
    case 'ArcadeImage':
      return 'Phaser.Physics.Arcade.Image';
    case 'ArcadeSprite':
      return 'Phaser.Physics.Arcade.Sprite';
    case 'ParticleEmitter':
      return 'Phaser.GameObjects.Particles.ParticleEmitter';
    case 'PrefabInstance': {
      const prefab = project.scenes.find((s) => s.id === obj.prefabId);
      return prefab ? safeIdent(prefab.name) : 'Phaser.GameObjects.Sprite';
    }
  }
}

function compileFilterLine(
  varName: string,
  filter: Phaser4Filter,
  isTS: boolean,
  classFields: string[]
): string[] {
  const lines: string[] = [];
  const fIdent = safeIdent(filter.label);
  const slotExpr = `${varName}.filters.${filter.slot}`;
  let call = '';

  switch (filter.type) {
    case 'Bloom':
      call = `${slotExpr}.addBloom(${hexToPhaserNumber(filter.color, '0xffffff')}, ${filter.offsetX ?? 1}, ${filter.offsetY ?? 1}, ${filter.blurStrength ?? 1}, ${filter.strength ?? 1}, ${filter.steps ?? 4})`;
      break;
    case 'Glow':
      call = `${slotExpr}.addGlow(${hexToPhaserNumber(filter.color, '0x38bdf8')}, ${filter.outerStrength ?? 4}, ${filter.innerStrength ?? 0}, 1, ${Boolean(filter.knockout)})`;
      break;
    case 'Blur':
      call = `${slotExpr}.addBlur(${filter.quality ?? 1}, ${filter.offsetX ?? 2}, ${filter.offsetY ?? 2}, ${filter.strength ?? 1}, ${hexToPhaserNumber(filter.color, '0xffffff')}, ${filter.steps ?? 4})`;
      break;
    case 'Shadow':
      call = `${slotExpr}.addShadow(${filter.offsetX ?? 0}, ${filter.offsetY ?? 4}, ${filter.decay ?? 0.1}, ${filter.power ?? 1}, ${hexToPhaserNumber(filter.color, '0x000000')}, ${filter.samples ?? 6}, ${filter.intensity ?? 1})`;
      break;
    case 'ColorMatrix':
      call = `${slotExpr}.addColorMatrix()`;
      break;
    case 'Pixelate':
      call = `${slotExpr}.addPixelate(${filter.amount ?? 4})`;
      break;
    case 'Vignette':
      call = `${slotExpr}.addVignette(0.5, 0.5, ${filter.radius ?? 0.75}, ${filter.strength ?? 0.45})`;
      break;
    case 'Barrel':
      call = `${slotExpr}.addBarrel(${filter.amount ?? 1.15})`;
      break;
    case 'Bokeh':
      call = `${slotExpr}.addBokeh(${filter.radius ?? 0.5}, ${filter.amount ?? 1}, ${filter.contrast ?? 0.25})`;
      break;
    case 'Displacement':
      call = `${slotExpr}.addDisplacement("${filter.textureKey ?? 'stone_tile'}", ${filter.offsetX ?? 0.02}, ${filter.offsetY ?? 0.02})`;
      break;
  }

  const isField = filter.scope === 'CLASS' || filter.scope === 'PUBLIC';
  if (isField) {
    const access = filter.scope === 'PUBLIC' ? 'public ' : 'private ';
    const typeStr = isTS ? `: Phaser.Filters.${filter.type}` : '';
    classFields.push(`  ${isTS ? access : ''}${fIdent}${typeStr};`);
    lines.push(`    const ${fIdent} = ${call};`);
    lines.push(`    this.${fIdent} = ${fIdent};`);
  } else {
    lines.push(`    const ${fIdent} = ${call};`);
  }

  if (filter.type === 'ColorMatrix' && filter.preset && filter.preset !== 'none') {
    lines.push(`    ${fIdent}.colorMatrix.${filter.preset}();`);
  }
  if (!filter.active) {
    lines.push(`    ${fIdent}.active = false;`);
  }
  return lines;
}

function compileGameObject(
  obj: SceneGameObject,
  project: WorkspaceProject,
  isTS: boolean,
  classFields: string[],
  parentVar: string | null,
  usedComponents: Set<string>,
  usedPrefabs: Set<string>
): string[] {
  const lines: string[] = [];
  const varName = safeIdent(obj.label);
  const sceneRef = 'this';

  lines.push(`    // ${obj.label}`);

  switch (obj.type) {
    case 'Image':
      lines.push(
        `    const ${varName} = ${sceneRef}.add.image(${Math.round(obj.x)}, ${Math.round(obj.y)}, "${obj.textureKey ?? 'crate_prop'}");`
      );
      break;
    case 'Sprite':
      lines.push(
        `    const ${varName} = ${sceneRef}.add.sprite(${Math.round(obj.x)}, ${Math.round(obj.y)}, "${obj.textureKey ?? 'hero_sheet'}", ${obj.frame ?? 0});`
      );
      break;
    case 'ArcadeImage':
      lines.push(
        `    const ${varName} = ${sceneRef}.physics.add.image(${Math.round(obj.x)}, ${Math.round(obj.y)}, "${obj.textureKey ?? 'crate_prop'}");`
      );
      break;
    case 'ArcadeSprite':
      lines.push(
        `    const ${varName} = ${sceneRef}.physics.add.sprite(${Math.round(obj.x)}, ${Math.round(obj.y)}, "${obj.textureKey ?? 'hero_sheet'}", ${obj.frame ?? 0});`
      );
      break;
    case 'TileSprite':
      lines.push(
        `    const ${varName} = ${sceneRef}.add.tileSprite(${Math.round(obj.x)}, ${Math.round(obj.y)}, ${Math.round(obj.width)}, ${Math.round(obj.height)}, "${obj.textureKey ?? 'stone_tile'}");`
      );
      if (obj.tileScaleX !== undefined && obj.tileScaleX !== 1) {
        lines.push(`    ${varName}.tileScaleX = ${obj.tileScaleX};`);
      }
      if (obj.tileScaleY !== undefined && obj.tileScaleY !== 1) {
        lines.push(`    ${varName}.tileScaleY = ${obj.tileScaleY};`);
      }
      break;
    case 'NineSlice':
      lines.push(
        `    const ${varName} = ${sceneRef}.add.nineslice(${Math.round(obj.x)}, ${Math.round(obj.y)}, "${obj.textureKey ?? 'ui_panel'}", undefined, ${Math.round(obj.width)}, ${Math.round(obj.height)}, ${obj.nineSliceLeft ?? 16}, ${obj.nineSliceRight ?? 16}, ${obj.nineSliceTop ?? 16}, ${obj.nineSliceBottom ?? 16});`
      );
      break;
    case 'Text':
      lines.push(
        `    const ${varName} = ${sceneRef}.add.text(${Math.round(obj.x)}, ${Math.round(obj.y)}, ${JSON.stringify(obj.text ?? '')}, {`
      );
      lines.push(`      fontFamily: ${JSON.stringify(obj.fontFamily ?? 'Plus Jakarta Sans')},`);
      lines.push(`      fontSize: "${obj.fontSize ?? 24}px",`);
      lines.push(`      fontStyle: ${JSON.stringify(obj.fontStyle ?? 'normal')},`);
      lines.push(`      color: ${JSON.stringify(obj.fontColor ?? '#ffffff')},`);
      if ((obj.strokeThickness ?? 0) > 0) {
        lines.push(`      stroke: ${JSON.stringify(obj.strokeColor ?? '#000000')},`);
        lines.push(`      strokeThickness: ${obj.strokeThickness},`);
      }
      lines.push(`    });`);
      break;
    case 'Rectangle':
      lines.push(
        `    const ${varName} = ${sceneRef}.add.rectangle(${Math.round(obj.x)}, ${Math.round(obj.y)}, ${Math.round(obj.width)}, ${Math.round(obj.height)}, ${hexToPhaserNumber(obj.fillColor, '0x38bdf8')}, ${obj.fillAlpha ?? 1});`
      );
      if (obj.isStroked) {
        lines.push(
          `    ${varName}.setStrokeStyle(${obj.lineWidth ?? 2}, ${hexToPhaserNumber(obj.shapeStrokeColor, '0xffffff')});`
        );
      }
      break;
    case 'Ellipse':
      lines.push(
        `    const ${varName} = ${sceneRef}.add.ellipse(${Math.round(obj.x)}, ${Math.round(obj.y)}, ${Math.round(obj.width)}, ${Math.round(obj.height)}, ${hexToPhaserNumber(obj.fillColor, '0x38bdf8')}, ${obj.fillAlpha ?? 1});`
      );
      if (obj.isStroked) {
        lines.push(
          `    ${varName}.setStrokeStyle(${obj.lineWidth ?? 2}, ${hexToPhaserNumber(obj.shapeStrokeColor, '0xffffff')});`
        );
      }
      break;
    case 'Triangle':
      lines.push(
        `    const ${varName} = ${sceneRef}.add.triangle(${Math.round(obj.x)}, ${Math.round(obj.y)}, 0, ${Math.round(obj.height)}, ${Math.round(obj.width / 2)}, 0, ${Math.round(obj.width)}, ${Math.round(obj.height)}, ${hexToPhaserNumber(obj.fillColor, '0x38bdf8')}, ${obj.fillAlpha ?? 1});`
      );
      break;
    case 'Container':
      lines.push(`    const ${varName} = ${sceneRef}.add.container(${Math.round(obj.x)}, ${Math.round(obj.y)});`);
      break;
    case 'Layer':
      lines.push(`    const ${varName} = ${sceneRef}.add.layer();`);
      break;
    case 'ParticleEmitter': {
      const pc = obj.particleConfig;
      lines.push(
        `    const ${varName} = ${sceneRef}.add.particles(${Math.round(obj.x)}, ${Math.round(obj.y)}, "${pc?.textureKey ?? 'star_spark'}", {`
      );
      lines.push(`      frequency: ${pc?.frequency ?? 100},`);
      lines.push(`      lifespan: ${pc?.lifespan ?? 1200},`);
      lines.push(`      speed: { min: ${pc?.speedMin ?? 25}, max: ${pc?.speedMax ?? 80} },`);
      lines.push(`      scale: { start: ${pc?.scaleStart ?? 0.6}, end: ${pc?.scaleEnd ?? 0} },`);
      lines.push(`      alpha: { start: ${pc?.alphaStart ?? 1}, end: ${pc?.alphaEnd ?? 0} },`);
      lines.push(`      gravityY: ${pc?.gravityY ?? 0},`);
      lines.push(`      tint: ${hexToPhaserNumber(pc?.tint, '0x7dd3fc')},`);
      lines.push(`      emitting: ${pc?.emitting ?? true},`);
      lines.push(`    });`);
      break;
    }
    case 'PrefabInstance': {
      const prefab = project.scenes.find((s) => s.id === obj.prefabId);
      const className = prefab ? safeIdent(prefab.name) : 'CoinPrefab';
      usedPrefabs.add(className);
      lines.push(
        `    const ${varName} = new ${className}(${sceneRef}, ${Math.round(obj.x)}, ${Math.round(obj.y)});`
      );
      lines.push(`    ${sceneRef}.add.existing(${varName});`);
      if (obj.prefabProps) {
        for (const [k, v] of Object.entries(obj.prefabProps)) {
          lines.push(`    ${varName}.${safeIdent(k)} = ${JSON.stringify(v)};`);
        }
      }
      break;
    }
  }

  // Transform / Display properties
  if (obj.type !== 'Layer') {
    if (obj.scaleX !== 1 || obj.scaleY !== 1) {
      lines.push(`    ${varName}.setScale(${obj.scaleX}, ${obj.scaleY});`);
    }
    if (obj.angle !== 0) {
      lines.push(`    ${varName}.angle = ${obj.angle};`);
    }
    if (obj.type !== 'Container' && (obj.originX !== 0.5 || obj.originY !== 0.5)) {
      lines.push(`    ${varName}.setOrigin(${obj.originX}, ${obj.originY});`);
    }
    if (obj.flipX) lines.push(`    ${varName}.flipX = true;`);
    if (obj.flipY) lines.push(`    ${varName}.flipY = true;`);
  }
  if (!obj.visible) lines.push(`    ${varName}.visible = false;`);
  if (obj.alpha !== 1) lines.push(`    ${varName}.alpha = ${obj.alpha};`);
  if (obj.isoCoords) {
    lines.push(
      `    ${varName}.setDepth(this.computeIsoDepth(${obj.isoCoords.ix}, ${obj.isoCoords.iy}, ${obj.isoCoords.iz}, 5));`
    );
  } else if (obj.depth !== 0) {
    lines.push(`    ${varName}.setDepth(${obj.depth});`);
  }
  if (obj.type !== 'Layer' && (obj.scrollFactorX !== 1 || obj.scrollFactorY !== 1)) {
    lines.push(`    ${varName}.setScrollFactor(${obj.scrollFactorX}, ${obj.scrollFactorY});`);
  }
  if (obj.type !== 'Layer' && obj.tint && obj.tint.toLowerCase() !== '#ffffff') {
    lines.push(
      `    ${varName}.${obj.tintFill ? 'setTintFill' : 'setTint'}(${hexToPhaserNumber(obj.tint)});`
    );
  }
  if (obj.blendMode !== 'NORMAL') {
    lines.push(`    ${varName}.setBlendMode(Phaser.BlendModes.${obj.blendMode});`);
  }
  if (obj.animationKey && obj.animationPlayOnAwake && (obj.type === 'Sprite' || obj.type === 'ArcadeSprite')) {
    lines.push(`    ${varName}.play(${JSON.stringify(obj.animationKey)});`);
  }

  // Phaser 4.2 Unified Filters (supported on Game Objects and Layers)
  if (obj.filters.length > 0) {
    lines.push(`    ${varName}.enableFilters();`);
    for (const flt of obj.filters) {
      lines.push(...compileFilterLine(varName, flt, isTS, classFields));
    }
  }

  // Arcade Physics
  if (obj.arcadeBody?.enabled) {
    const ab = obj.arcadeBody;
    if (obj.type !== 'ArcadeImage' && obj.type !== 'ArcadeSprite') {
      lines.push(
        `    ${sceneRef}.physics.add.existing(${varName}, ${ab.bodyType === 'static'});`
      );
    }
    const bodyExpr = isTS
      ? `(${varName}.body as Phaser.Physics.Arcade.${ab.bodyType === 'static' ? 'StaticBody' : 'Body'})`
      : `${varName}.body`;
    if (ab.isCircle) {
      lines.push(`    ${bodyExpr}.setCircle(${ab.radius}, ${ab.offsetX}, ${ab.offsetY});`);
    } else {
      lines.push(`    ${bodyExpr}.setSize(${ab.width}, ${ab.height});`);
      if (ab.offsetX !== 0 || ab.offsetY !== 0) {
        lines.push(`    ${bodyExpr}.setOffset(${ab.offsetX}, ${ab.offsetY});`);
      }
    }
    if (ab.bodyType === 'dynamic') {
      if (ab.gravityY !== 0) lines.push(`    ${bodyExpr}.setGravityY(${ab.gravityY});`);
      if (ab.bounceX !== 0 || ab.bounceY !== 0) lines.push(`    ${bodyExpr}.setBounce(${ab.bounceX}, ${ab.bounceY});`);
      if (ab.collideWorldBounds) lines.push(`    ${bodyExpr}.setCollideWorldBounds(true);`);
      if (ab.immovable) lines.push(`    ${bodyExpr}.setImmovable(true);`);
      if (!ab.allowGravity) lines.push(`    ${bodyExpr}.setAllowGravity(false);`);
      if (ab.dragX !== 0 || ab.dragY !== 0) lines.push(`    ${bodyExpr}.setDrag(${ab.dragX}, ${ab.dragY});`);
    }
  }

  // User Components
  for (const att of obj.components) {
    const def = project.userComponents.find((c) => c.id === att.componentId);
    if (!def) continue;
    const compName = safeIdent(def.name);
    usedComponents.add(compName);
    const compVar = `${varName}_${compName}`;
    lines.push(`    const ${compVar} = new ${compName}(${varName});`);
    for (const [k, v] of Object.entries(att.properties)) {
      lines.push(`    ${compVar}.${safeIdent(k)} = ${JSON.stringify(v)};`);
    }
  }

  // Container / Layer Parent Attachment
  if (parentVar) {
    lines.push(`    ${parentVar}.add(${varName});`);
  }

  // Class field assignment
  if (obj.scope === 'CLASS' || obj.scope === 'PUBLIC' || obj.scope === 'NESTED_PREFAB') {
    const access = obj.scope === 'PUBLIC' || obj.scope === 'NESTED_PREFAB' ? 'public ' : 'private ';
    const typeAnn = isTS ? `!: ${getPhaserTypeAnnotation(obj, project)}` : '';
    classFields.push(`  ${isTS ? access : ''}${varName}${typeAnn};`);
    lines.push(`    this.${varName} = ${varName};`);
  }

  // Children
  if (obj.children && obj.children.length > 0) {
    for (const child of obj.children) {
      lines.push('');
      lines.push(
        ...compileGameObject(child, project, isTS, classFields, varName, usedComponents, usedPrefabs)
      );
    }
  }

  return lines;
}

export function compileSceneToCode(
  scene: SceneDocument,
  project: WorkspaceProject,
  languageOverride?: 'TypeScript' | 'JavaScript'
): string {
  const lang = languageOverride ?? scene.settings.compilerOutputLanguage;
  const isTS = lang === 'TypeScript';
  const className = safeIdent(scene.name);
  const superClass = scene.settings.superClassName || (scene.isPrefab ? 'Phaser.GameObjects.Sprite' : 'Phaser.Scene');
  const isIso = scene.settings.projection === 'isometric';

  const classFields: string[] = [];
  const usedComponents = new Set<string>();
  const usedPrefabs = new Set<string>();
  const bodyLines: string[] = [];

  if (isIso) {
    const cells = Object.values(scene.isoTiles ?? {});
    const tileW = scene.settings.isoTileWidth ?? 64;
    const tileH = scene.settings.isoTileHeight ?? 32;
    const elevStep = scene.settings.isoElevationStep ?? 24;
    const originX = Math.round(scene.settings.borderWidth / 2);
    const originY = Math.round(scene.settings.borderHeight * 0.22);

    classFields.push(`  public readonly isoMetrics = { tileW: ${tileW}, tileH: ${tileH}, elevStep: ${elevStep}, originX: ${originX}, originY: ${originY} };`);
    classFields.push(`  public isoTileLayer${isTS ? '!: Phaser.GameObjects.Layer' : ''};`);

    bodyLines.push(`    // Isometric 2.5D Tile Stack (${cells.length} tiles)`);
    bodyLines.push(`    this.isoTileLayer = this.add.layer();`);
    bodyLines.push(`    const isoTileData = ${JSON.stringify(cells.map((c) => ({ ix: c.ix, iy: c.iy, iz: c.iz, tileId: c.tileId, solid: c.solid })))};`);
    bodyLines.push(`    for (const cell of isoTileData) {`);
    bodyLines.push(`      const pt = this.isoToScreen(cell.ix, cell.iy, cell.iz);`);
    bodyLines.push(`      const tile = this.add.image(pt.x, pt.y, cell.tileId).setOrigin(0.5, 0.5);`);
    bodyLines.push(`      tile.setDepth(this.computeIsoDepth(cell.ix, cell.iy, cell.iz, 0));`);
    bodyLines.push(`      this.isoTileLayer.add(tile);`);
    bodyLines.push(`    }`);
    bodyLines.push('');
  }

  for (const obj of scene.objects) {
    bodyLines.push(
      ...compileGameObject(obj, project, isTS, classFields, null, usedComponents, usedPrefabs)
    );
    bodyLines.push('');
  }

  // Compile Object Lists
  for (const list of scene.lists) {
    const listVar = safeIdent(list.label);
    const allObjs = flattenObjects(scene.objects);
    const names = list.objectIds
      .map((id) => allObjs.find((o) => o.id === id))
      .filter((o): o is SceneGameObject => Boolean(o))
      .map((o) => safeIdent(o.label));
    bodyLines.push(`    // List: ${list.label}`);
    bodyLines.push(`    const ${listVar} = [${names.join(', ')}];`);
    if (list.scope === 'CLASS' || list.scope === 'PUBLIC') {
      const access = list.scope === 'PUBLIC' ? 'public ' : 'private ';
      const typeAnn = isTS ? '!: Phaser.GameObjects.GameObject[]' : '';
      classFields.push(`  ${isTS ? access : ''}${listVar}${typeAnn};`);
      bodyLines.push(`    this.${listVar} = ${listVar};`);
    }
    bodyLines.push('');
  }

  // Prefab custom user properties
  const prefabPropFields: string[] = [];
  if (scene.isPrefab) {
    for (const prop of scene.prefabUserProperties) {
      const tsType =
        prop.type === 'number'
          ? 'number'
          : prop.type === 'boolean'
            ? 'boolean'
            : 'string';
      prefabPropFields.push(
        `  public ${safeIdent(prop.name)}${isTS ? `: ${tsType}` : ''} = ${JSON.stringify(prop.defaultValue)};`
      );
    }
  }

  const imports: string[] = [`import Phaser from "phaser";`];
  for (const pref of usedPrefabs) {
    imports.push(`import ${pref} from "../prefabs/${pref}";`);
  }
  for (const comp of usedComponents) {
    imports.push(`import ${comp} from "../components/${comp}";`);
  }

  const headerComment = [
    `// Compiled by Phaser 4.2 Editor (Target: Phaser ${project.phaserVersion} · ${lang}${isIso ? ' · Isometric 2.5D' : ''})`,
    `// Source: ${scene.path}`,
    `/* START OF COMPILED CODE */`,
  ].join('\n');

  const exportKw = scene.settings.exportClass ? 'export default ' : '';

  if (scene.isPrefab) {
    const rootObj = scene.objects[0];
    const texKey = rootObj?.textureKey ?? 'coin_sheet';
    const frame = rootObj?.frame ?? 0;

    return `${headerComment}

${imports.join('\n')}
/* START-USER-IMPORTS */
/* END-USER-IMPORTS */

${exportKw}class ${className} extends ${superClass} {
${prefabPropFields.join('\n')}
${classFields.join('\n')}

  constructor(scene${isTS ? ': Phaser.Scene' : ''}, x${isTS ? '?: number' : ''}, y${isTS ? '?: number' : ''}, texture${isTS ? '?: string' : ''}, frame${isTS ? '?: number | string' : ''}) {
    super(scene, x ?? 0, y ?? 0, texture || "${texKey}", frame ?? ${frame});
${
  rootObj?.filters.length
    ? `\n    this.enableFilters();\n${rootObj.filters
        .map((f) => compileFilterLine('this', f, isTS, []).join('\n'))
        .join('\n')}`
    : ''
}
    /* START-USER-CTR-CODE */
    /* END-USER-CTR-CODE */
  }

  /* START-USER-CODE */
${scene.userCode || '  // Write your prefab methods here'}
  /* END-USER-CODE */
}

/* END OF COMPILED CODE */
`;
  }

  const isoHelperMethods = isIso
    ? `
  public isoToScreen(ix${isTS ? ': number' : ''}, iy${isTS ? ': number' : ''}, iz = 0)${isTS ? ': { x: number; y: number }' : ''} {
    const { tileW, tileH, elevStep, originX, originY } = this.isoMetrics;
    return {
      x: originX + (ix - iy) * (tileW / 2),
      y: originY + (ix + iy) * (tileH / 2) - iz * elevStep,
    };
  }

  public screenToIso(sx${isTS ? ': number' : ''}, sy${isTS ? ': number' : ''}, iz = 0)${isTS ? ': { ix: number; iy: number }' : ''} {
    const { tileW, tileH, elevStep, originX, originY } = this.isoMetrics;
    const dx = sx - originX;
    const dy = sy + iz * elevStep - originY;
    return {
      ix: Math.round((dx / (tileW / 2) + dy / (tileH / 2)) / 2),
      iy: Math.round((dy / (tileH / 2) - dx / (tileW / 2)) / 2),
    };
  }

  public computeIsoDepth(ix${isTS ? ': number' : ''}, iy${isTS ? ': number' : ''}, iz = 0, bias = 0)${isTS ? ': number' : ''} {
    return Math.round((ix + iy) * 100 + iz * 10 + bias);
  }
`
    : '';

  return `${headerComment}

${imports.join('\n')}
/* START-USER-IMPORTS */
/* END-USER-IMPORTS */

${exportKw}class ${className} extends ${superClass} {
${classFields.join('\n')}

  constructor() {
    super("${scene.settings.sceneKey}");

    /* START-USER-CTR-CODE */
    /* END-USER-CTR-CODE */
  }
${isoHelperMethods}
  ${scene.settings.createMethodName}()${isTS ? ': void' : ''} {
    this.cameras.main.setBackgroundColor("${scene.settings.backgroundColor}");

${bodyLines.join('\n')}    this.events.emit("scene-awake");
  }

  /* START-USER-CODE */
${scene.userCode || '  create() {\n    this.editorCreate();\n  }'}
  /* END-USER-CODE */
}

/* END OF COMPILED CODE */
`;
}

export function compileUserComponentToCode(
  comp: UserComponentDefinition,
  isTS = true
): string {
  const className = safeIdent(comp.name);
  const propLines = comp.properties.map((p) => {
    const t = p.type === 'number' ? 'number' : p.type === 'boolean' ? 'boolean' : 'string';
    return `  public ${safeIdent(p.name)}${isTS ? `: ${t}` : ''} = ${JSON.stringify(p.defaultValue)};`;
  });

  return `// Compiled by Phaser 4.2 Editor — User Component
import Phaser from "phaser";

${comp.exportClass ? 'export default ' : ''}class ${className} {
  private gameObject${isTS ? `: ${comp.gameObjectType}` : ''};
${propLines.join('\n')}

  constructor(gameObject${isTS ? `: ${comp.gameObjectType}` : ''}) {
    this.gameObject = gameObject;
    (gameObject as any)["__${className}"] = this;

    const scene = gameObject.scene;
    scene.events.once("scene-awake", () => this.awake());
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    gameObject.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
    });
  }

  static getComponent(gameObject${isTS ? `: ${comp.gameObjectType}` : ''})${isTS ? `: ${className}` : ''} {
    return (gameObject as any)["__${className}"];
  }

  protected awake()${isTS ? ': void' : ''} {
    // Runs once after scene editorCreate() finishes
  }

  protected update(_time${isTS ? ': number' : ''}, _delta${isTS ? ': number' : ''})${isTS ? ': void' : ''} {
    // Runs every frame
  }
}
`;
}

export function serializeAssetPackJSON(pack: AssetPackDocument): string {
  const out: Record<string, unknown> = {};
  for (const sec of pack.sections) {
    out[sec.name] = {
      files: sec.files.map((f) => {
        if (f.type === 'spritesheet') {
          return {
            type: 'spritesheet',
            key: f.key,
            url: f.url.startsWith('data:') ? `assets/sprites/${f.key}.png` : f.url,
            frameConfig: {
              frameWidth: f.frameWidth ?? 64,
              frameHeight: f.frameHeight ?? 64,
            },
          };
        }
        if (f.type === 'googleFont') {
          return {
            type: 'googleFont',
            key: f.key,
            fontFamily: f.fontFamily ?? f.key,
            url: f.url,
          };
        }
        return {
          type: f.type,
          key: f.key,
          url: f.url.startsWith('data:') ? `assets/${f.key}.png` : f.url,
        };
      }),
    };
  }
  out.meta = {
    app: 'Phaser 4.2 Editor',
    contentType: 'phasereditor2d.pack.core.AssetContentType',
    url: 'https://phaser.io/oss/docs/phaser-editor/',
    version: 3,
  };
  return JSON.stringify(out, null, 2);
}

export function serializeAnimationsJSON(animations: SpriteAnimation[]): string {
  return JSON.stringify(
    {
      anims: animations.map((a) => ({
        key: a.key,
        type: 'frame',
        frames: a.frames.map((f) => ({ key: f.key, frame: f.frame })),
        frameRate: a.frameRate,
        repeat: a.repeat,
        yoyo: a.yoyo,
        hideOnComplete: a.hideOnComplete,
      })),
      meta: {
        app: 'Phaser 4.2 Editor',
        contentType: 'phasereditor2d.core.animations.AnimationsContentType',
        version: 2,
      },
    },
    null,
    2
  );
}
