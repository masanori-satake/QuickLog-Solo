import { AnimationBase } from '../animation_base.js';

/**
 * Spectrum Animation
 * A dynamic audio spectrum analyzer where bars bounce to a rhythm.
 * リズムに合わせて上下するオーディオ・スペクトラムアナライザ風のアニメーションです。
 */
export default class Spectrum extends AnimationBase {
    static metadata = {
        specVersion: '1.0',
        name: {
            en: "Spectrum",
            ja: "スペクトラム",
        },
        description: {
            en: "A dynamic audio spectrum analyzer where bars bounce to a rhythm, avoiding UI elements.",
            ja: "リズムに合わせて上下する、UI要素を避けるオーディオ・スペクトラムアナライザです。",
        },
        author: "QuickLog-Solo"
    };

    config = { mode: 'sprite', exclusionStrategy: 'jump' };

    constructor() {
        super();
        this.bars = [];
        this.targetBars = [];
        this.peaks = [];
        this.barCount = 0;
    }

    /**
     * Initial setup and resizing
     * 初期設定およびリサイズ時の処理
     */
    setup(width, height) {
        this.width = width;
        this.height = height;

        // Configuration
        // 設定
        this.barCount = 32;

        // Initial bar heights and target heights
        // バーの現在高と目標高
        this.bars = Array(this.barCount).fill(0).map(() => Math.random() * 50);
        this.targetBars = Array(this.barCount).fill(0).map(() => Math.random() * 100);

        // Peak markers
        // ピーク（頂点）マーカー
        this.peaks = Array(this.barCount).fill(0);
    }

    /**
     * Main drawing loop
     * 描画ループ
     */
    draw(_ctx) {
        const sprites = [];
        const width = this.width;
        const height = this.height;

        const barWidth = width / this.barCount;
        const spacingY = Math.max(3, height / 15); // Adjust vertical spacing / 垂直方向の間隔を調整

        for (let i = 0; i < this.barCount; i++) {
            // If bar reaches target, pick a new random target
            // 目標高に近づいたら、新しいランダムな目標を設定
            if (Math.abs(this.bars[i] - this.targetBars[i]) < 1) {
                this.targetBars[i] = Math.random() * height * 0.8;
            }

            // Smoothly move towards target (interpolation)
            // 目標に向かって滑らかに補間
            this.bars[i] += (this.targetBars[i] - this.bars[i]) * 0.15;

            // Update peak position
            // ピーク位置の更新
            if (this.bars[i] > this.peaks[i]) {
                this.peaks[i] = this.bars[i];
            } else {
                this.peaks[i] -= 1.0 * (height / 80); // Peaks fall slowly / ピークはゆっくり下降
            }

            const x = i * barWidth + barWidth / 2;

            // Create dots for the bar
            // バーを構成するドットを生成
            for (let y = height; y > height - this.bars[i]; y -= spacingY) {
                sprites.push({ x, y, size: 2 });
            }

            // Draw peak marker dot
            // ピークドットの描画
            sprites.push({ x, y: height - this.peaks[i], size: 2 });
        }

        return sprites;
    }
}
