import './index.css';
import { GameEngine } from './engine/GameEngine.js';
import { InputState } from './engine/InputState.js';
import {
  applyLoadedGameState,
  readSaveFromPngFile,
  saveGameToPngFile,
} from './engine/SaveSystem.js';
import { createMaterialLibrary } from './assets/textures.js';
import { createCatModel, disposeSharedPropGeos } from './assets/proceduralAssets.js';
import { WorldGenerator } from './world/WorldGenerator.js';
import { CollectibleManager } from './world/CollectibleManager.js';
import { PuzzleRoomSystem } from './world/PuzzleRoom.js';
import { MathCurriculum } from './math/MathCurriculum.js';
import { PlayerState } from './player/PlayerState.js';
import { PlayerController } from './player/PlayerController.js';
import { PotionSystem } from './player/PotionSystem.js';
import { EnemyManager } from './enemies/EnemyManager.js';
import { CombatSystem } from './combat/CombatSystem.js';
import { MountSystem } from './mounts/MountSystem.js';
import { ShopSystem } from './shop/ShopSystem.js';
import { Hud } from './ui/Hud.js';

function bootstrapGame() {
  const container = document.getElementById('app');
  if (!container) return null;

  // 1. Graphics Engine & Nocturnal Gothic Atmosphere
  const engine = new GameEngine(container);
  const domElement = engine.getDomElement();

  // 2. Centralized Pause & Pointer Lock Coordinator
  const inputState = new InputState(domElement);

  // 3. Procedural PBR Material Library
  const materialLib = createMaterialLibrary(engine.getMaxAnisotropy());

  // 4. Strictly Minimal Clean HUD (health bar, skull counter, bottom weapon/potion dock)
  const hud = new Hud(document.body);

  // 5. Centralized Player State (persists weapons & mounts on respawn; resets potions)
  const playerState = new PlayerState({
    onHealthChange: (current, max) => hud.setHealth(current, max),
    onSkullChange: (count) => hud.setSkulls(count),
  });
  hud.setHealth(playerState.currentHealth, playerState.maxHealth);
  hud.setSkulls(playerState.skullCount);
  hud.syncLoadout(playerState, false);

  // 6. Modular Non-Linear Gothic World & Progressive 10-Level ESO Math Curriculum
  const world = new WorldGenerator(engine.scene, materialLib.materials);
  const mathCurriculum = new MathCurriculum();

  // 7. 300m ESO Math Puzzle Rooms (dynamic 1/2/3 portals + provisional topic mural)
  const puzzleRooms = new PuzzleRoomSystem({
    scene: engine.scene,
    camera: engine.camera,
    domElement,
    worldGenerator: world,
    inputState,
    mathCurriculum,
    maxAnisotropy: engine.getMaxAnisotropy(),
    mountParent: document.body,
  });

  // 8. Stylized Bipedal Black Cat Protagonist (dark gothic armor + tattered cloak)
  const playerRig = createCatModel();
  engine.scene.add(playerRig.root);

  // 9. Player Physics, Knockback, i-frames, Checkpoint Respawn, Gliding, Flight & Dual Camera
  const playerController = new PlayerController({
    camera: engine.camera,
    domElement,
    playerRig,
    worldGenerator: world,
    playerState,
    inputState,
  });

  // 10. Mount & Riding System (5 stylized procedural mounts toggled with 'M')
  const mountSystem = new MountSystem({
    scene: engine.scene,
    playerRig,
    playerController,
    playerState,
    inputState,
  });

  // 11. 4 Special Potions (Q: Jump, E: Invincibility, R: Fly, F: Fire Form)
  const potionSystem = new PotionSystem({
    scene: engine.scene,
    playerRig,
    playerController,
    playerState,
    inputState,
  });

  playerController.setOnRespawnCallback(() => {
    // Dismount cleanly & clear active potion effects/materials while preserving weapons & mounts
    mountSystem.dismount({ silent: true });
    potionSystem.resetEffects();
  });

  // 12. Stylized Gothic Skull Collectibles across battlements & parkour platforms
  const collectibleManager = new CollectibleManager({
    scene: engine.scene,
    worldGenerator: world,
    playerState,
  });

  // 13. Dynamic Skeleton & Small Dragon Enemy AI (pauses cleanly via inputState)
  const enemyManager = new EnemyManager({
    scene: engine.scene,
    worldGenerator: world,
    playerController,
    playerState,
    collectibleManager,
    inputState,
    onFireContact: (pos) => potionSystem.spawnFireContactBurst(pos),
  });

  // 14. Full Arsenal Combat System (1: Sword, 2: Bow, 3: Axe, 4: Magic Wand + RMB Shield Block)
  const combatSystem = new CombatSystem({
    scene: engine.scene,
    camera: engine.camera,
    domElement,
    playerRig,
    playerController,
    playerState,
    worldGenerator: world,
    enemyManager,
    inputState,
    beforeAttackClick: (e) => puzzleRooms.tryInteractClick(e),
  });

  // 15. Magic Portals & Nocturnal Shop (Weapons, 4 Special Potions, 5 Mounts)
  const shopSystem = new ShopSystem({
    scene: engine.scene,
    worldGenerator: world,
    playerController,
    playerState,
    inputState,
    combatSystem,
    mountSystem,
    materials: materialLib.materials,
    mountParent: document.body,
  });

  // 16. PNG Gothic Seal Save & Load Modal Controls (includes full mathState progression)
  hud.bindSaveControls({
    inputState,
    onSaveDownload: () =>
      saveGameToPngFile({
        playerState,
        playerController,
        world,
        mathCurriculum,
      }),
    onLoadFile: async (file) => {
      const result = await readSaveFromPngFile(file);
      if (!result.ok) {
        return result;
      }
      applyLoadedGameState(result.data, {
        playerState,
        playerController,
        world,
        combatSystem,
        mountSystem,
        potionSystem,
        hud,
        mathCurriculum,
        shopSystem,
        puzzleRooms,
        enemyManager,
      });
      return { ok: true };
    },
  });

  const gameContext = {
    engine,
    inputState,
    materials: materialLib.materials,
    hud,
    playerState,
    world,
    mathCurriculum,
    puzzleRooms,
    playerRig,
    playerController,
    mountSystem,
    potionSystem,
    collectibleManager,
    enemyManager,
    combatSystem,
    shopSystem,
    dispose() {
      engine.dispose();
      shopSystem.dispose();
      combatSystem.dispose();
      enemyManager.dispose();
      collectibleManager.dispose();
      potionSystem.dispose();
      mountSystem.dispose();
      puzzleRooms.dispose();
      playerController.dispose();
      world.dispose();
      playerRig.dispose();
      materialLib.dispose();
      disposeSharedPropGeos();
      inputState.dispose();
      hud.dispose();
    },
  };

  // Main deterministic simulation loop
  engine.start((dt, elapsed) => {
    potionSystem.update(dt, elapsed);
    combatSystem.update(dt);
    playerController.update(dt, elapsed);
    mountSystem.update(dt);
    world.update(playerController.position, playerController.isGrounded, playerController.lastSafePosition);
    enemyManager.update(dt, elapsed);
    if (!inputState.isPaused()) {
      collectibleManager.update(dt, elapsed, playerController.position);
    }
    shopSystem.update(dt, elapsed);
    puzzleRooms.update(dt, elapsed);

    hud.syncLoadout(playerState, combatSystem.isShieldBlocking());

    const extraLights = [
      ...shopSystem.getActiveLights(elapsed),
      ...puzzleRooms.getActiveLights(elapsed),
      ...potionSystem.getActiveLights(elapsed),
    ];
    engine.updateAtmosphereForTarget(
      playerController.position,
      world.getActiveTorches(),
      world.getActiveBraziers(),
      dt,
      extraLights,
      world.getActiveBiome()
    );
  });

  window.addEventListener('beforeunload', () => {
    gameContext.dispose();
  });

  return gameContext;
}

bootstrapGame();
