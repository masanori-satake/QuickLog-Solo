import { AnimationBase } from '../animation_base.js';

/**
 * LeftToRight Animation
 * A simple linear fill that progresses from left to right.
 * 左から右へと背景を塗りつぶしていく、シンプルな進行インジケーターです。
 */
export default class LeftToRight extends AnimationBase {
    static metadata = {
        specVersion: '1.0',
        name: {
            en: "Left to Right",
            ja: "左から右へ",
        },
        description: {
            en: "A simple linear fill that progresses from left to right.",
            ja: "左から右へと背景を塗りつぶしていく、シンプルな進行インジケーターです。",
        },
        author: "QuickLog-Solo",
        rewindable: true
    };

    config = { mode: 'sprite', exclusionStrategy: 'jump' };

    constructor() {
        super();
        this.width = 0;
        this.height = 0;
    }

    /**
     * Initial setup and resizing
     * 初期設定およびリサイズ時の処理
     */
    setup(width, height) {
        this.width = width;
        this.height = height;
    }

    /**
     * Main drawing loop
     * 描画ループ
     */
    draw(ctx, { progress = 0 } = {}) {
        const sprites = [];
        const width = this.width;
        const height = this.height;

        // Calculate the filling width based on progress
        // 進捗に応じて塗りつぶす幅を計算
        const fillWidth = width * progress;
        const spacing = 6;

        // Fill the area with dots
        // 領域をドットで埋める
        for (let x = 0; x < fillWidth; x += spacing) {
            for (let y = 0; y < height; y += spacing) {
                sprites.push({ x, y, size: 2 });
            }
        }

        return sprites;
    }
}
