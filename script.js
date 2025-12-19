/**
 * 像素解谜游戏主脚本
 * 基于 HTML5 Canvas 的 2D 俯视视角像素解谜游戏
 */

// 地图类型常量定义
const TILE_TYPES = {
    GROUND: 0,      // 正常地面 - 深灰蓝色
    BRAND: 1,       // 溟痕 - 黑色
    HIGH_GROUND: 2, // 高台 - 浅蓝色
    GOAL: 3,        // 终点 - 绿色
    VOID: 4         // 虚空/墙壁 - 白色
};

// 游戏状态常量
const GAME_STATES = {
    MENU: 'menu',
    PLAYING: 'playing',
    WIN: 'win',
    LOSE: 'lose'
};

// 资源路径配置
const ASSET_PATHS = {
    characters: {
        ulpianus: 'assets/characters/ulpianus.png',
        gladiia: 'assets/characters/gladiia.png',
        skadi: 'assets/characters/skadi.png',
        specter: 'assets/characters/specter.png',
        summon: 'assets/characters/summon.png'
    },
    tiles: {
        ground: 'assets/tiles/ground.png',
        brand: 'assets/tiles/brand.png',
        high_ground: 'assets/tiles/high_ground.png',
        obstacle: 'assets/tiles/obstacle.png',
        goal: 'assets/tiles/goal.png',
        wall: 'assets/tiles/wall.png'
    }
};

// 地图系统类
class GameMap {
    /**
     * 游戏地图类
     * @param {number} width - 地图宽度（网格数）
     * @param {number} height - 地图高度（网格数）
     * @param {number} tileSize - 每个瓦片的像素大小
     */
    constructor(width, height, tileSize = 32) {
        this.width = width;
        this.height = height;
        this.tileSize = tileSize;
        this.grid = []; // 二维数组 grid[y][x]
        this.initGrid();
    }

    /**
     * 初始化网格地图
     */
    initGrid() {
        for (let y = 0; y < this.height; y++) {
            this.grid[y] = [];
            for (let x = 0; x < this.width; x++) {
                // 默认填充为地面
                this.grid[y][x] = TILE_TYPES.GROUND;
            }
        }
    }

    /**
     * 获取指定位置的地形类型
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @returns {number} 地形类型
     */
    getTile(x, y) {
        if (this.isValidPosition(x, y)) {
            return this.grid[y][x];
        }
        return TILE_TYPES.VOID; // 超出边界返回虚空
    }

    /**
     * 设置指定位置的地形类型
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @param {number} tileType - 地形类型
     */
    setTile(x, y, tileType) {
        if (this.isValidPosition(x, y)) {
            this.grid[y][x] = tileType;
        }
    }

    /**
     * 检查坐标是否在地图范围内
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @returns {boolean} 是否有效
     */
    isValidPosition(x, y) {
        return x >= 0 && x < this.width && y >= 0 && y < this.height;
    }

    /**
     * 从预设数据加载地图
     * @param {Array} levelData - 关卡数据二维数组
     */
    loadFromData(levelData) {
        if (levelData && levelData.length > 0) {
            this.height = levelData.length;
            this.width = levelData[0].length;
            this.grid = levelData.map(row => [...row]);
        }
    }

    /**
     * 检查指定位置是否可通行
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @returns {boolean} 是否可通行
     */
    isPassable(x, y) {
        if (!this.isValidPosition(x, y)) {
            return false;
        }
        const tileType = this.getTile(x, y);
        return tileType !== TILE_TYPES.VOID; // 虚空不可通行
    }

    /**
     * 检查指定位置是否是终点
     * @param {number} x - X坐标
     * @param {number} y - Y坐标
     * @returns {boolean} 是否是终点
     */
    isGoal(x, y) {
        return this.getTile(x, y) === TILE_TYPES.GOAL;
    }
}

// 音效管理器类
class AudioManager {
    constructor() {
        this.sounds = {
            manbaout: new Audio('man!manbaout.mp3'),
            // move: new Audio('move.mp3'), // 假设有，如果没有则忽略
            // skill: new Audio('skill.mp3')
        };
        // 尝试加载通用音效，如果失败则不报错
        this.tryLoadSound('move', 'move.mp3');
        this.tryLoadSound('skill', 'skill.mp3');
    }

    tryLoadSound(key, path) {
        const audio = new Audio(path);
        audio.oncanplaythrough = () => { this.sounds[key] = audio; };
        audio.onerror = () => { /* 忽略不存在的音效 */ };
    }

    play(key) {
        if (this.sounds[key]) {
            this.sounds[key].currentTime = 0;
            this.sounds[key].play().catch(e => console.warn('Audio play failed:', e));
        } else {
            // 如果是移动或技能且没有文件，可以用简单的 Web Audio API 合成（可选，这里简化处理）
            // console.log(`Playing sound: ${key}`);
        }
    }
}

// 实体系统类
class Obstacle {
    constructor(x, y, hp = 3, kind = 'box') {
        this.x = x;      // 网格坐标
        this.y = y;      // 网格坐标
        this.hp = hp;    // 当前生命值
        this.maxHp = hp; // 最大生命值
        this.destroyed = false; // 是否被摧毁
        this.kind = kind; // 'box' | 'summon'
        
        // 渲染坐标（动画用）
        this.renderX = x * 32;
        this.renderY = y * 32;
    }

    takeDamage(damage = 1) {
        if (!this.destroyed) {
            this.hp -= damage;
            if (this.hp <= 0) {
                this.hp = 0;
                this.destroyed = true;
                return true;
            }
        }
        return false;
    }

    getHealthPercent() {
        return this.destroyed ? 0 : this.hp / this.maxHp;
    }

    reset() {
        this.hp = this.maxHp;
        this.destroyed = false;
    }

    updateAnimation(tileSize) {
        // 障碍物通常不动，但如果是移动后的（如被拉取），需要平滑过渡
        const targetX = this.x * tileSize;
        const targetY = this.y * tileSize;
        this.renderX += (targetX - this.renderX) * 0.2;
        this.renderY += (targetY - this.renderY) * 0.2;
        
        // 误差修正
        if (Math.abs(targetX - this.renderX) < 1) this.renderX = targetX;
        if (Math.abs(targetY - this.renderY) < 1) this.renderY = targetY;
    }

    getPixelPosition() {
        return { x: this.renderX, y: this.renderY };
    }
}

class Character {
    constructor(x, y, type = 'skadi') {
        this.x = x;
        this.y = y;
        this.type = type;
        this.direction = 2; // 0:上,1:右,2:下,3:左
        this.isActive = true; // 到达终点后置为 false
        this.immovable = (type === 'ulpianus');
        this.image = null;
        this.isMoving = false;
        
        // 渲染坐标
        this.renderX = x * 32;
        this.renderY = y * 32;
    }

    moveTo(newX, newY) {
        this.x = newX;
        this.y = newY;
        // 注意：不要立即更新 renderX/Y，让 updateAnimation 处理插值
    }

    rotateClockwise() {
        this.direction = (this.direction + 1) % 4;
    }

    setDirection(dir) {
        this.direction = dir;
    }

    updateAnimation(tileSize) {
        const targetX = this.x * tileSize;
        const targetY = this.y * tileSize;
        
        // 简单的线性插值 (Lerp) 实现平滑移动
        // 速度因子 0.2，非线性减速效果
        this.renderX += (targetX - this.renderX) * 0.2;
        this.renderY += (targetY - this.renderY) * 0.2;
        
        // 停止微小抖动
        if (Math.abs(targetX - this.renderX) < 0.5) this.renderX = targetX;
        if (Math.abs(targetY - this.renderY) < 0.5) this.renderY = targetY;
    }

    canMoveTo(targetX, targetY, game) {
        if (!this.isActive) return false;
        const map = game.map;
        const tile = map.getTile(targetX, targetY);

        if (tile === TILE_TYPES.VOID) return false;

        const isGoal = tile === TILE_TYPES.GOAL;
        const canEnterByType = (() => {
            switch (this.type) {
                case 'ulpianus':
                    return tile === TILE_TYPES.GROUND || tile === TILE_TYPES.BRAND || isGoal;
                case 'gladiia':
                    return tile === TILE_TYPES.GROUND || tile === TILE_TYPES.HIGH_GROUND || isGoal;
                case 'skadi':
                case 'specter':
                    return tile === TILE_TYPES.GROUND || isGoal;
                default:
                    return tile === TILE_TYPES.GROUND || isGoal;
            }
        })();
        if (!canEnterByType) return false;

        if (this.type !== 'specter') {
            const hasObstacle = game.obstacles.some(o => !o.destroyed && o.x === targetX && o.y === targetY);
            if (hasObstacle) return false;
        }

        if (this.type !== 'specter') {
            const hasCharacter = game.characters.some(c => c !== this && c.isActive && c.x === targetX && c.y === targetY);
            if (hasCharacter) return false;
        }

        return true;
    }

    getPixelPosition() {
        return { x: this.renderX, y: this.renderY };
    }
}

// 游戏主类
class Game {
    /**
     * 游戏主类
     */
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.state = GAME_STATES.MENU;
        this.currentLevel = 0;
        this.map = null;
        this.characters = [];
        this.selectedCharacter = null;
        this.obstacles = [];
        this.images = {}; // 预加载的图片资源
        this.tileSize = 32; // 瓦片大小
        this.isInitialized = false;
        this.moveHistory = [];
        this.maxSkillUses = 0;
        this.skillUsesLeft = 0;
        this.skillMode = null;
        this.audioManager = null; // 音效管理器
        this.skadiSummoned = false; // Skadi 召唤次数限制
        
        // 自动开始渲染（即使在 MENU 状态也绘制背景）
        if (this.map) {
            this.updateUI();
            // 单次绘制初始画面
            drawMap(this.ctx, this.map, this.images, this.tileSize);
            const entities = [];
            entities.push(...this.characters.filter(c => c.isActive));
            entities.push(...this.obstacles.filter(obs => !obs.destroyed));
            if (entities.length > 0) {
                drawEntities(this.ctx, entities, this.images, this.tileSize);
            }
        }
    }

    /**
     * 初始化 DOM 元素和 UI 事件
     * 必须在 DOMContentLoaded 后立即调用
     */
    initUI() {
        // 获取Canvas元素
        this.canvas = document.getElementById('gameCanvas');
        if (!this.canvas) {
            console.error('无法找到Canvas元素');
            return;
        }

        // 绑定事件
        // 键盘事件
        document.addEventListener('keydown', (event) => this.handleKeyPress(event));
        
        // 按钮事件
        const startBtn = document.getElementById('startBtn');
        if (startBtn) startBtn.addEventListener('click', () => this.startGame());
        
        const restartBtn = document.getElementById('restartBtn');
        if (restartBtn) restartBtn.addEventListener('click', () => this.restartLevel());
        
        const selectLevelBtn = document.getElementById('selectLevelBtn');
        if (selectLevelBtn) selectLevelBtn.addEventListener('click', () => this.showLevelSelect());
        
        const closeLevelSelectBtn = document.getElementById('closeLevelSelect');
        if (closeLevelSelectBtn) closeLevelSelectBtn.addEventListener('click', () => this.hideLevelSelect());
        
        // 关卡选择按钮
        document.querySelectorAll('.level-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const level = parseInt(e.target.dataset.level);
                this.selectLevel(level);
            });
        });
        // Canvas 点击交互
        this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));

        // 撤销与技能按钮
        const undoBtn = document.getElementById('undoBtn');
        if (undoBtn) undoBtn.addEventListener('click', () => this.undo());
        const anchorBtn = document.getElementById('anchorBtn');
        if (anchorBtn) anchorBtn.addEventListener('click', () => this.castAnchor());
        const pullBtn = document.getElementById('pullBtn');
        if (pullBtn) pullBtn.addEventListener('click', () => this.castPull());
        const summonBtn = document.getElementById('summonBtn');
        if (summonBtn) summonBtn.addEventListener('click', () => this.enterSkadiSummonMode());
        const teleportBtn = document.getElementById('teleportBtn');
        if (teleportBtn) teleportBtn.addEventListener('click', () => this.enterSkadiTeleportMode());
        const cleanseBtn = document.getElementById('cleanseBtn');
        if (cleanseBtn) cleanseBtn.addEventListener('click', () => this.castCleanse());
        
        console.log('UI 初始化完成，按钮事件已绑定');
    }

    /**
     * 初始化游戏
     */
    async init() {
        try {
            // 获取 Context
            this.ctx = this.canvas.getContext('2d');
            if (!this.ctx) {
                throw new Error('浏览器不支持Canvas 2D上下文');
            }

            // 设置像素化渲染
            this.ctx.imageSmoothingEnabled = false;

            // 预加载资源
            await this.preloadResources();

            // 初始化关卡
            this.initLevel(0);

            this.isInitialized = true;
            this.updateUI();
            console.log('游戏内核初始化完成');

        } catch (error) {
            console.error('游戏初始化失败:', error);
            alert('游戏初始化失败: ' + error.message);
        }
    }

    /**
     * 预加载游戏资源
     */
    async preloadResources() {
        const imageList = {};
        
        // 收集所有图片路径
        Object.keys(ASSET_PATHS).forEach(category => {
            Object.keys(ASSET_PATHS[category]).forEach(name => {
                const key = `${category}_${name}`;
                imageList[key] = ASSET_PATHS[category][name];
            });
        });

        this.images = await preloadImages(imageList);
        console.log('资源预加载完成');
    }

    /**
     * 初始化关卡
     * @param {number} levelIndex - 关卡索引
     */
    initLevel(levelIndex) {
        // 预设关卡数据 - Level 1: 四人接力
        const levels = [
            [
                // 12x12 Grid
                // 0:GROUND, 1:BRAND, 2:HIGH_GROUND, 3:GOAL, 4:VOID
                [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
                [4, 0, 0, 0, 4, 0, 0, 0, 0, 0, 3, 4], // Row 1: Goal at (10,1)
                [4, 0, 0, 0, 4, 0, 0, 0, 0, 0, 3, 4], // Row 2: Goal at (10,2)
                [4, 4, 4, 4, 4, 2, 2, 2, 4, 4, 4, 4], // Row 3: High Ground Wall
                [4, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 4], // Row 4: Specter Start (1,4), Brand at (5,4)
                [4, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 4], // Row 5
                [4, 4, 4, 4, 4, 4, 4, 4, 4, 0, 0, 4], // Row 6: Gap at (9,6)? No, solid
                [4, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 4], // Row 7: Gladiia Start (1,7)
                [4, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 4], // Row 8
                [4, 4, 4, 4, 0, 4, 4, 4, 4, 0, 0, 4], // Row 9: Ulpianus Start (4,10) is blocked?
                [4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], // Row 10: Skadi Start (1,10)
                [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]
            ]
        ];

        // 重新设计 Level 1:
        // Area 1 (Bottom Left): Skadi & Ulpianus. Blocked by Wall.
        // Area 2 (Bottom Right): Gladiia. Blocked by Void River.
        // Area 3 (Middle): Specter. Surrounded by Brand.
        // Goal (Top Right).
        
        const level1 = [
            [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
            [4, 0, 0, 0, 0, 0, 0, 0, 3, 3, 0, 4], // Goal Area
            [4, 0, 0, 0, 0, 0, 0, 0, 3, 3, 0, 4],
            [4, 2, 2, 2, 2, 2, 2, 2, 2, 2, 0, 4], // High Wall, Gap at (10,3) blocked by box
            [4, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 4], // Brand Field
            [4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], // Middle Path
            [4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4], // Wall
            [4, 0, 0, 0, 4, 0, 4, 0, 0, 0, 0, 4], // Split Areas
            [4, 0, 0, 0, 4, 0, 4, 0, 0, 0, 0, 4],
            [4, 0, 0, 0, 2, 0, 2, 0, 0, 0, 0, 4], // High Ground Gates
            [4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], // Start Area
            [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]
        ];

        // 最终定稿 Level 1
        const finalLevel1 = [
            [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
            [4, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], // 1: Goals at top left
            [4, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], // 2
            [4, 4, 4, 4, 4, 4, 2, 2, 2, 2, 2, 2, 4], // 3: High Wall
            [4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], // 4: Corridor
            [4, 0, 1, 1, 1, 0, 0, 0, 4, 4, 4, 0, 4], // 5: Specter's Brand Cage (2,5)-(4,5)
            [4, 0, 1, 0, 1, 0, 0, 0, 4, 0, 0, 0, 4], // 6: Specter at (3,6)
            [4, 0, 1, 1, 1, 0, 0, 0, 4, 0, 0, 0, 4], // 7
            [4, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 4], // 8: Gladiia needs to jump 2
            [4, 4, 4, 4, 4, 4, 4, 4, 4, 0, 0, 0, 4], // 9: Wall
            [4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4], // 10: Start
            [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]
        ];
        
        // 修正为更合理的布局
        // Ulpianus, Skadi at (1,10), (2,10)
        // Gladiia at (10,10)
        // Specter isolated at (3,6) surrounded by Brand
        // Goal at (1,1)
        // Obstacle at (8,3) blocking the gap in high wall
        
        levels[0] = finalLevel1;

        if (levelIndex < levels.length) {
            const levelData = levels[levelIndex];
            this.map = new GameMap(levelData[0].length, levelData.length, this.tileSize);
            this.map.loadFromData(levelData);
            
            // 初始化角色
            this.characters = [
                new Character(1, 10, 'ulpianus'),
                new Character(2, 10, 'skadi'),
                new Character(10, 10, 'gladiia'),
                new Character(3, 6, 'specter')
            ];
            this.selectedCharacter = this.characters[0];
            
            // 初始化障碍物
            this.obstacles = [
                new Obstacle(6, 3, 3) // Blocking the path in the corridor
            ];
            
            this.currentLevel = levelIndex;
            this.state = GAME_STATES.PLAYING;
            this.maxSkillUses = 10;
            this.skillUsesLeft = this.maxSkillUses;
            this.moveHistory = [];
            this.skillMode = null;
            this.skadiSummoned = false;
        }
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 键盘事件
        document.addEventListener('keydown', (event) => this.handleKeyPress(event));
        
        // 按钮事件
        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('restartBtn').addEventListener('click', () => this.restartLevel());
        document.getElementById('selectLevelBtn').addEventListener('click', () => this.showLevelSelect());
        document.getElementById('closeLevelSelect').addEventListener('click', () => this.hideLevelSelect());
        
        // 关卡选择按钮
        document.querySelectorAll('.level-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const level = parseInt(e.target.dataset.level);
                this.selectLevel(level);
            });
        });
        // Canvas 点击交互
        this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));

        // 撤销与技能按钮
        const undoBtn = document.getElementById('undoBtn');
        if (undoBtn) undoBtn.addEventListener('click', () => this.undo());
        const anchorBtn = document.getElementById('anchorBtn');
        if (anchorBtn) anchorBtn.addEventListener('click', () => this.castAnchor());
        const pullBtn = document.getElementById('pullBtn');
        if (pullBtn) pullBtn.addEventListener('click', () => this.castPull());
        const summonBtn = document.getElementById('summonBtn');
        if (summonBtn) summonBtn.addEventListener('click', () => this.enterSkadiSummonMode());
        const teleportBtn = document.getElementById('teleportBtn');
        if (teleportBtn) teleportBtn.addEventListener('click', () => this.enterSkadiTeleportMode());
        const cleanseBtn = document.getElementById('cleanseBtn');
        if (cleanseBtn) cleanseBtn.addEventListener('click', () => this.castCleanse());
    }

    /**
     * 开始游戏
     */
    async startGame() {
        if (!this.isInitialized) {
            await this.init();
        } 
        
        // 强制重置状态
        this.state = GAME_STATES.PLAYING;
        // 如果没有地图数据，重新加载当前关卡
        if (!this.map) {
            this.initLevel(this.currentLevel);
        }
        
        this.gameLoop();
        this.updateUI();
        console.log('游戏已开始');
    }

    /**
     * 重新开始当前关卡
     */
    restartLevel() {
        if (this.map && this.characters && this.characters.length > 0) {
            this.initLevel(this.currentLevel);
            this.state = GAME_STATES.PLAYING;
            this.updateUI();
            this.gameLoop();
        }
    }

    /**
     * 显示关卡选择
     */
    showLevelSelect() {
        document.getElementById('levelSelect').classList.remove('hidden');
    }

    /**
     * 隐藏关卡选择
     */
    hideLevelSelect() {
        document.getElementById('levelSelect').classList.add('hidden');
    }

    /**
     * 选择关卡
     * @param {number} levelIndex - 关卡索引
     */
    selectLevel(levelIndex) {
        this.hideLevelSelect();
        this.initLevel(levelIndex);
        this.updateUI();
        if (this.state === GAME_STATES.PLAYING) {
            this.gameLoop();
        }
    }

    /**
     * 处理键盘输入
     * @param {KeyboardEvent} event - 键盘事件
     */
    handleKeyPress(event) {
        if (this.state !== GAME_STATES.PLAYING || !this.selectedCharacter || !this.map) {
            return;
        }

        let newX = this.selectedCharacter.x;
        let newY = this.selectedCharacter.y;
        let newDir = this.selectedCharacter.direction;

        switch (event.key) {
            case 'ArrowUp':
            case 'w':
            case 'W':
                newY--;
                newDir = 0;
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                newY++;
                newDir = 2;
                break;
            case 'ArrowLeft':
            case 'a':
            case 'A':
                newX--;
                newDir = 3;
                break;
            case 'ArrowRight':
            case 'd':
            case 'D':
                newX++;
                newDir = 1;
                break;
            default:
                return;
        }

        event.preventDefault();

        // 总是更新朝向
        if (this.selectedCharacter.direction !== newDir) {
            this.selectedCharacter.setDirection(newDir);
            // 如果只是转身，也算一步操作（可选，这里为了流畅性暂时不计入撤销栈，除非实际移动）
            // this.gameLoop(); // 仅重绘
        }

        // 检查是否可以移动
        if (this.selectedCharacter.canMoveTo(newX, newY, this)) {
            this.beginAction();
            this.selectedCharacter.moveTo(newX, newY);
            this.selectedCharacter.setDirection(newDir); // 确保朝向正确
            
            // 播放音效
            if (this.audioManager) this.audioManager.play('move');

            // 终点：角色离场
            if (this.map.isGoal(newX, newY)) {
                this.selectedCharacter.isActive = false;
                // 自动选择下一个角色
                const nextChar = this.characters.find(c => c.isActive);
                if (nextChar) this.selectedCharacter = nextChar;
            }
            this.checkVictory();
            // this.gameLoop(); // 不需要手动调用，动画循环会自动处理
        }
    }

    handleCanvasClick(e) {
        if (this.state !== GAME_STATES.PLAYING) return;
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const canvasX = (e.clientX - rect.left) * scaleX;
        const canvasY = (e.clientY - rect.top) * scaleY;
        const gx = Math.floor(canvasX / this.tileSize);
        const gy = Math.floor(canvasY / this.tileSize);

        // 技能模式优先处理
        if (this.skillMode === 'skadi_summon') {
            this.castSkadiSummonAt(gx, gy);
            return;
        }
        if (this.skillMode === 'skadi_teleport') {
            this.castSkadiTeleportTarget(gx, gy);
            return;
        }

        // 点击角色：选中
        const clickedChar = this.characters.find(c => c.isActive && c.x === gx && c.y === gy);
        if (clickedChar) {
            this.selectedCharacter = clickedChar;
            // this.gameLoop();
            return;
        }

        // 未选中角色则忽略
        if (!this.selectedCharacter || !this.selectedCharacter.isActive) return;

        // 点击空地：仅改变朝向
        const dx = gx - this.selectedCharacter.x;
        const dy = gy - this.selectedCharacter.y;
        
        if (Math.abs(dx) > Math.abs(dy)) {
            // 水平方向
            this.selectedCharacter.setDirection(dx > 0 ? 1 : 3);
        } else if (Math.abs(dy) > Math.abs(dx)) {
            // 垂直方向
            this.selectedCharacter.setDirection(dy > 0 ? 2 : 0);
        }
        // this.gameLoop();
    }

    /**
     * 游戏主循环
     */
    gameLoop() {
        if (this.state !== GAME_STATES.PLAYING) {
            return;
        }

        // 清空画布
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 动画更新
        this.characters.forEach(c => c.updateAnimation(this.tileSize));
        this.obstacles.forEach(o => o.updateAnimation(this.tileSize));

        // 绘制地图
        if (this.map) {
            drawMap(this.ctx, this.map, this.images, this.tileSize);
            // 绘制技能范围指示器
            if (this.selectedCharacter && this.selectedCharacter.isActive) {
                drawSkillRange(this.ctx, this.selectedCharacter, this.map, this.tileSize);
            }
        }

        // 绘制实体
        const entities = [];
        entities.push(...this.characters.filter(c => c.isActive));
        entities.push(...this.obstacles.filter(obs => !obs.destroyed));
        
        // 按 Y 轴排序，实现简单的遮挡关系
        entities.sort((a, b) => a.renderY - b.renderY);

        if (entities.length > 0) {
            drawEntities(this.ctx, entities, this.images, this.tileSize, this.selectedCharacter);
        }

        // 继续游戏循环
        if (this.state === GAME_STATES.PLAYING) {
            requestAnimationFrame(() => this.gameLoop());
        }
    }

    /**
     * 更新UI显示
     */
    updateUI() {
        const levelInfo = document.getElementById('level-info');
        const gameStatus = document.getElementById('game-status');
        const skillLeftSpan = document.getElementById('skill-left');
        
        if (levelInfo) {
            levelInfo.textContent = `关卡: ${this.currentLevel + 1}`;
        }
        
        if (gameStatus) {
            let statusText = '';
            switch (this.state) {
                case GAME_STATES.MENU:
                    statusText = '准备中';
                    break;
                case GAME_STATES.PLAYING:
                    statusText = '游戏进行中';
                    break;
                case GAME_STATES.WIN:
                    statusText = '胜利！';
                    break;
                case GAME_STATES.LOSE:
                    statusText = '失败！';
                    break;
            }
            gameStatus.textContent = `状态: ${statusText}`;
        }
        if (skillLeftSpan) {
            skillLeftSpan.textContent = `${this.skillUsesLeft}/${this.maxSkillUses}`;
        }
    }

    /**
     * 推入撤销历史（深拷贝当前状态）
     */
    beginAction() {
        const snapshot = {
            grid: this.map.grid.map(row => [...row]),
            characters: this.characters.map(c => ({ x: c.x, y: c.y, type: c.type, direction: c.direction, isActive: c.isActive })),
            obstacles: this.obstacles.map(o => ({ x: o.x, y: o.y, hp: o.hp, maxHp: o.maxHp, destroyed: o.destroyed, kind: o.kind || 'box' })),
            selectedIndex: this.selectedCharacter ? this.characters.indexOf(this.selectedCharacter) : -1,
            skillUsesLeft: this.skillUsesLeft
        };
        this.moveHistory.push(snapshot);
    }

    /**
     * 撤销上一步状态
     */
    undo() {
        if (this.moveHistory.length === 0) return;
        const s = this.moveHistory.pop();
        this.map.loadFromData(s.grid);
        this.characters = s.characters.map(c => {
            const inst = new Character(c.x, c.y, c.type);
            inst.direction = c.direction;
            inst.isActive = c.isActive;
            return inst;
        });
        this.selectedCharacter = s.selectedIndex >= 0 ? this.characters[s.selectedIndex] : (this.characters[0] || null);
        this.obstacles = s.obstacles.map(o => {
            const obs = new Obstacle(o.x, o.y, o.maxHp);
            obs.hp = o.hp;
            obs.destroyed = o.destroyed;
            obs.kind = o.kind;
            return obs;
        });
        this.skillUsesLeft = s.skillUsesLeft;
        this.skillMode = null;
        this.updateUI();
        this.gameLoop();
    }

    /**
     * 消耗一次技能使用次数
     * @returns {boolean} 是否成功消耗
     */
    consumeSkill() {
        if (this.skillUsesLeft <= 0) {
            alert('技能次数耗尽');
            return false;
        }
        this.skillUsesLeft -= 1;
        this.updateUI();
        return true;
    }

    /**
     * 检查胜利条件
     */
    checkVictory() {
        if (this.characters.length > 0 && this.characters.every(c => !c.isActive)) {
            this.state = GAME_STATES.WIN;
            this.updateUI();
            setTimeout(() => alert('胜利！所有角色已到达终点'), 0);
        }
    }

    /**
     * Ulpianus 锚钩技能（射程7，忽略高台与队友）
     */
    castAnchor() {
        const caster = this.selectedCharacter;
        if (!caster || caster.type !== 'ulpianus' || !caster.isActive) return;
        if (!this.consumeSkill()) return;
        this.beginAction();

        // 播放专属音效
        if (this.audioManager) this.audioManager.play('manbaout');

        const dir = caster.direction;
        const dx = [0, 1, 0, -1][dir];
        const dy = [-1, 0, 1, 0][dir];
        let cx = caster.x, cy = caster.y;
        let collision = null;
        for (let step = 1; step <= 7; step++) {
            const tx = caster.x + dx * step;
            const ty = caster.y + dy * step;
            const tile = this.map.getTile(tx, ty);
            const tileBlocks = tile === TILE_TYPES.VOID;
            const hasObstacle = this.obstacles.some(o => !o.destroyed && o.x === tx && o.y === ty);
            if (tileBlocks || hasObstacle) { collision = { x: tx, y: ty }; break; }
            cx = tx; cy = ty;
        }

        const targetX = collision ? (collision.x - dx) : cx;
        const targetY = collision ? (collision.y - dy) : cy;

        if (caster.canMoveTo(targetX, targetY, this)) {
            caster.moveTo(targetX, targetY);
        }

        const center = collision || { x: cx, y: cy };
        for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
                if (ox === 0 && oy === 0) continue;
                const ax = center.x + ox;
                const ay = center.y + oy;
                const obs = this.obstacles.find(o => !o.destroyed && o.x === ax && o.y === ay);
                if (obs) {
                    const destroyed = obs.takeDamage(1);
                    if (destroyed) {
                        this.obstacles = this.obstacles.filter(o => !o.destroyed);
                    }
                }
            }
        }

        this.checkVictory();
        this.gameLoop();
    }

    /**
     * Gladiia 拉取技能（方向直线3格，拉近1格）
     */
    castPull() {
        const caster = this.selectedCharacter;
        if (!caster || caster.type !== 'gladiia' || !caster.isActive) return;
        if (!this.consumeSkill()) return;
        this.beginAction();

        // 播放通用技能音效
        if (this.audioManager) this.audioManager.play('skill');

        const dir = caster.direction;
        const dx = [0, 1, 0, -1][dir];
        const dy = [-1, 0, 1, 0][dir];
        let targetEntity = null;
        for (let step = 1; step <= 3; step++) {
            const tx = caster.x + dx * step;
            const ty = caster.y + dy * step;
            const teammate = this.characters.find(c => c.isActive && c.x === tx && c.y === ty);
            if (teammate) { targetEntity = teammate; break; }
            const obstacle = this.obstacles.find(o => !o.destroyed && o.x === tx && o.y === ty);
            if (obstacle) { targetEntity = obstacle; break; }
        }

        if (!targetEntity) { this.gameLoop(); return; }
        if (targetEntity instanceof Character && (targetEntity.type === 'ulpianus' || targetEntity.immovable)) { this.gameLoop(); return; }

        const destX = targetEntity.x - dx;
        const destY = targetEntity.y - dy;
        const tile = this.map.getTile(destX, destY);
        if (tile === TILE_TYPES.VOID) { this.gameLoop(); return; }
        const occupiedByChar = this.characters.some(c => c.isActive && c.x === destX && c.y === destY);
        const occupiedByObs = this.obstacles.some(o => !o.destroyed && o.x === destX && o.y === destY);
        if (occupiedByChar || occupiedByObs) { this.gameLoop(); return; }
        if (!(targetEntity instanceof Character)) {
            if (!(tile === TILE_TYPES.GROUND || tile === TILE_TYPES.BRAND)) { this.gameLoop(); return; }
        }

        targetEntity.x = destX; targetEntity.y = destY;
        this.checkVictory();
        this.gameLoop();
    }

    /**
     * 进入 Skadi 召唤模式（下一次点击在空地放置召唤物）
     */
    enterSkadiSummonMode() {
        const c = this.selectedCharacter;
        if (!c || c.type !== 'skadi' || !c.isActive) return;
        if (this.skadiSummoned) { alert('召唤物只能召唤一次'); return; }
        if (this.skillUsesLeft <= 0) { alert('技能次数耗尽'); return; }
        this.skillMode = 'skadi_summon';
    }

    /**
     * 在指定格放置召唤物（Obstacle kind=summon）
     */
    castSkadiSummonAt(gx, gy) {
        const c = this.selectedCharacter;
        if (!c || c.type !== 'skadi' || !c.isActive) { this.skillMode = null; return; }
        const tile = this.map.getTile(gx, gy);
        if (!(tile === TILE_TYPES.GROUND || tile === TILE_TYPES.BRAND)) { this.skillMode = null; return; }
        const occupied = this.characters.some(ch => ch.isActive && ch.x === gx && ch.y === gy) || this.obstacles.some(o => !o.destroyed && o.x === gx && o.y === gy);
        if (occupied) { this.skillMode = null; return; }
        if (!this.consumeSkill()) { this.skillMode = null; return; }
        this.beginAction();
        
        // 播放通用技能音效
        if (this.audioManager) this.audioManager.play('skill');

        const summon = new Obstacle(gx, gy, 1, 'summon');
        this.obstacles.push(summon);
        this.skadiSummoned = true;
        this.skillMode = null;
        this.gameLoop();
    }

    /**
     * 进入 Skadi 传送模式（下一次点击选择队友与召唤物互换）
     */
    enterSkadiTeleportMode() {
        const c = this.selectedCharacter;
        if (!c || c.type !== 'skadi' || !c.isActive) return;
        if (this.skillUsesLeft <= 0) { alert('技能次数耗尽'); return; }
        const summon = this.obstacles.find(o => !o.destroyed && o.kind === 'summon');
        if (!summon) { alert('尚未放置召唤物'); return; }
        this.skillMode = 'skadi_teleport';
    }

    /**
     * 选择传送目标，与召唤物互换位置
     */
    castSkadiTeleportTarget(gx, gy) {
        const c = this.selectedCharacter;
        const summon = this.obstacles.find(o => !o.destroyed && o.kind === 'summon');
        if (!c || c.type !== 'skadi' || !c.isActive || !summon) { this.skillMode = null; return; }
        const target = this.characters.find(ch => ch.isActive && ch.x === gx && ch.y === gy);
        if (!target || target.type === 'ulpianus' || target.immovable) { this.skillMode = null; return; }
        if (!this.consumeSkill()) { this.skillMode = null; return; }
        this.beginAction();
        
        // 播放通用技能音效
        if (this.audioManager) this.audioManager.play('skill');

        const tx = target.x, ty = target.y;
        target.x = summon.x; target.y = summon.y;
        summon.x = tx; summon.y = ty;
        
        // 重置渲染坐标以触发动画（可选，或者直接瞬移）
        target.renderX = target.x * 32; target.renderY = target.y * 32;
        summon.renderX = summon.x * 32; summon.renderY = summon.y * 32;

        this.skillMode = null;
        this.checkVictory();
        this.gameLoop();
    }

    /**
     * Specter 净化技能（自身与周围8格 BRAND→GROUND）
     */
    castCleanse() {
        const c = this.selectedCharacter;
        if (!c || c.type !== 'specter' || !c.isActive) return;
        if (!this.consumeSkill()) return;
        this.beginAction();

        // 播放通用技能音效
        if (this.audioManager) this.audioManager.play('skill');

        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const gx = c.x + dx, gy = c.y + dy;
                if (this.map.isValidPosition(gx, gy) && this.map.getTile(gx, gy) === TILE_TYPES.BRAND) {
                    this.map.setTile(gx, gy, TILE_TYPES.GROUND);
                }
            }
        }
        this.gameLoop();
    }
}

/**
 * 资源预加载函数
 * @param {Object} imageList - 图片路径对象
 * @returns {Promise<Object>} 加载完成的图片对象
 */
async function preloadImages(imageList) {
    const images = {};
    const promises = [];

    for (const [key, path] of Object.entries(imageList)) {
        const promise = new Promise((resolve, reject) => {
            const img = new Image();
            
            img.onload = () => {
                images[key] = img;
                console.log(`图片加载成功: ${path}`);
                resolve();
            };
            
            img.onerror = () => {
                console.warn(`图片加载失败，使用占位颜色: ${path}`);
                images[key] = null; // 标记为null，后续使用占位颜色
                resolve(); // 即使失败也继续
            };
            
            img.src = path;
        });
        
        promises.push(promise);
    }

    // 增加超时处理，防止某个资源卡死整个游戏
    const timeoutPromise = new Promise((resolve) => {
        setTimeout(() => {
            console.warn('资源加载超时，跳过剩余资源');
            resolve();
        }, 3000); // 3秒超时
    });

    await Promise.race([Promise.all(promises), timeoutPromise]);
    return images;
}

/**
 * 绘制地图函数
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D上下文
 * @param {GameMap} map - 地图对象
 * @param {Object} images - 图片资源对象
 * @param {number} tileSize - 瓦片大小
 */
function drawMap(ctx, map, images, tileSize) {
    // 定义占位颜色
    const placeholderColors = {
        [TILE_TYPES.GROUND]: '#2C3E50',      // 深灰蓝色
        [TILE_TYPES.BRAND]: '#000000',       // 黑色
        [TILE_TYPES.HIGH_GROUND]: '#3498DB', // 浅蓝色
        [TILE_TYPES.GOAL]: '#27AE60',        // 绿色
        [TILE_TYPES.VOID]: '#FFFFFF'         // 白色
    };

    for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
            const tileType = map.getTile(x, y);
            const pixelX = x * tileSize;
            const pixelY = y * tileSize;

            // 尝试使用图片，如果图片不存在则使用占位颜色
            const imageKey = `tiles_${Object.keys(TILE_TYPES).find(key => TILE_TYPES[key] === tileType).toLowerCase()}`;
            const img = images[imageKey];

            if (img) {
                // 使用图片
                ctx.drawImage(img, pixelX, pixelY, tileSize, tileSize);
            } else {
                // 使用占位颜色
                ctx.fillStyle = placeholderColors[tileType] || '#FF0000';
                ctx.fillRect(pixelX, pixelY, tileSize, tileSize);
            }

            // 绘制网格线（可选）
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
            ctx.strokeRect(pixelX, pixelY, tileSize, tileSize);
        }
    }
}

/**
 * 绘制实体函数
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D上下文
 * @param {Array} entities - 实体数组
 * @param {Object} images - 图片资源对象
 * @param {number} tileSize - 瓦片大小
 */
function drawEntities(ctx, entities, images, tileSize, selectedCharacter) {
    entities.forEach(entity => {
        const pixelPos = entity.getPixelPosition(tileSize);
        
        if (entity instanceof Character) {
            // 绘制角色
            const imageKey = `characters_${entity.type}`;
            const img = images[imageKey];
            
            // 绘制选中光环
            if (entity === selectedCharacter) {
                ctx.strokeStyle = '#F1C40F';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(pixelPos.x + tileSize/2, pixelPos.y + tileSize/2, tileSize/2 - 2, 0, Math.PI * 2);
                ctx.stroke();
            }

            if (img) {
                ctx.drawImage(img, pixelPos.x, pixelPos.y, tileSize, tileSize);
            } else {
                // 使用占位颜色 - 紫色方块代表角色
                ctx.fillStyle = '#9B59B6';
                ctx.fillRect(pixelPos.x + 4, pixelPos.y + 4, tileSize - 8, tileSize - 8);
            }

            // 绘制朝向箭头
            drawDirectionArrow(ctx, pixelPos.x, pixelPos.y, tileSize, entity.direction);

        } else if (entity instanceof Obstacle) {
            // 绘制障碍物
            if (entity.kind === 'summon') {
                const img = images['characters_summon']; // 假设召唤物有图片
                if (img) {
                    ctx.drawImage(img, pixelPos.x, pixelPos.y, tileSize, tileSize);
                } else {
                    // 召唤物占位：青色圆形
                    ctx.fillStyle = '#1ABC9C';
                    ctx.beginPath();
                    ctx.arc(pixelPos.x + tileSize/2, pixelPos.y + tileSize/2, tileSize/3, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else {
                const healthPercent = entity.getHealthPercent();
                
                // 根据生命值显示不同颜色
                if (healthPercent > 0.66) {
                    ctx.fillStyle = '#F39C12'; // 黄色 - 健康
                } else if (healthPercent > 0.33) {
                    ctx.fillStyle = '#E67E22'; // 橙色 - 受损
                } else {
                    ctx.fillStyle = '#E74C3C'; // 红色 - 严重受损
                }
                
                ctx.fillRect(pixelPos.x + 2, pixelPos.y + 2, tileSize - 4, tileSize - 4);
                
                // 绘制生命值指示器
                ctx.fillStyle = '#2C3E50';
                ctx.fillRect(pixelPos.x + 4, pixelPos.y + tileSize - 8, tileSize - 8, 4);
                
                ctx.fillStyle = healthPercent > 0.5 ? '#27AE60' : '#E74C3C';
                ctx.fillRect(pixelPos.x + 4, pixelPos.y + tileSize - 8, (tileSize - 8) * healthPercent, 4);
            }
        }
    });
}

function drawDirectionArrow(ctx, x, y, size, direction) {
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    // direction: 0:上, 1:右, 2:下, 3:左
    // Canvas 默认 0 角度是右，所以需要修正
    // 0(上) -> -90deg, 1(右) -> 0deg, 2(下) -> 90deg, 3(左) -> 180deg
    const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    ctx.rotate(angles[direction]);
    
    ctx.fillStyle = '#F1C40F';
    ctx.beginPath();
    // 绘制一个三角形箭头
    ctx.moveTo(size / 3, 0);
    ctx.lineTo(-size / 6, -size / 6);
    ctx.lineTo(-size / 6, size / 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawSkillRange(ctx, char, map, tileSize) {
    ctx.save();
    ctx.fillStyle = 'rgba(231, 76, 60, 0.3)'; // 半透明红色
    
    const rangeTiles = [];
    const dir = char.direction;
    const dx = [0, 1, 0, -1][dir];
    const dy = [-1, 0, 1, 0][dir];

    if (char.type === 'ulpianus') {
        // 直线 7 格
        for (let i = 1; i <= 7; i++) rangeTiles.push({x: char.x + dx * i, y: char.y + dy * i});
    } else if (char.type === 'gladiia') {
        // 直线 3 格
        for (let i = 1; i <= 3; i++) rangeTiles.push({x: char.x + dx * i, y: char.y + dy * i});
    } else if (char.type === 'specter') {
        // 周围 8 格
        for (let ox = -1; ox <= 1; ox++) {
            for (let oy = -1; oy <= 1; oy++) {
                if (ox === 0 && oy === 0) continue;
                rangeTiles.push({x: char.x + ox, y: char.y + oy});
            }
        }
    }
    // Skadi 技能范围较特殊，此处略过或显示全局

    rangeTiles.forEach(pos => {
        if (map.isValidPosition(pos.x, pos.y)) {
            ctx.fillRect(pos.x * tileSize, pos.y * tileSize, tileSize, tileSize);
        }
    });
    
    ctx.restore();
}

// 全局游戏实例
let game = null;

/**
 * 页面加载完成后初始化游戏
 */
document.addEventListener('DOMContentLoaded', () => {
    game = new Game();
    game.initUI(); // 立即绑定 UI 事件
    console.log('游戏实例创建完成，点击开始游戏按钮开始');
});
