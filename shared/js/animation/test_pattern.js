import { AnimationBase } from '../animation_base.js';

export default class TestPattern extends AnimationBase {
    static metadata = {
        specVersion: '1.0',
        name: {
            en: "Verification Pattern",
            ja: "動作確認用パターン",
        },
        description: {
            en: "A high-visibility static pattern for bit-perfect visual verification. (Excluded from release)",
            ja: "ビット単位での完全一致を確認するための、視認性の高い完全に静止したパターンです。（製品版には含まれません）",
        },
        author: "QuickLog-Solo",
        devOnly: true,
        rewindable: true
    };

    config = { mode: 'sprite', exclusionStrategy: 'freedom' };

    constructor() {
        super();
        this.dots = [];
    }

    setup(width, height) {
        this.dots = [];
        const step = 6;
        const thickness = 2; // Thickness in cells

        for (let x = 0; x <= width; x += step) {
            for (let y = 0; y <= height; y += step) {
                const col = x / step;
                const row = y / step;
                const maxCol = Math.floor(width / step);
                const maxRow = Math.floor(height / step);

                // 1. Thick border (outermost 2 cells)
                const isBorder = col < thickness || row < thickness ||
                                 col > maxCol - thickness || row > maxRow - thickness;

                // 2. Large thick central cross
                const centerX = Math.floor(maxCol / 2);
                const centerY = Math.floor(maxRow / 2);
                const isCross = Math.abs(col - centerX) < thickness ||
                                Math.abs(row - centerY) < thickness;

                // 3. Corner markers (larger dots)
                const isCorner = (col < thickness && row < thickness) ||
                                 (col > maxCol - thickness && row < thickness) ||
                                 (col < thickness && row > maxRow - thickness) ||
                                 (col > maxCol - thickness && row > maxRow - thickness);

                if (isBorder || isCross || isCorner) {
                    this.dots.push({ x, y, size: 3 });
                }
            }
        }
    }

    draw() {
        return this.dots;
    }
}
