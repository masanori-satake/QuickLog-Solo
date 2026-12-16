import { AnimationBase } from '../animation_base.js';

/**
 * Red-Cap Jumper & Dust Clouds
 * A classic retro side-scroller jump loop with particles.
 * 横スクロールアクションのキャラクターが、ジャンプする瞬間に縮み、放物線を描いて飛び上がります。
 * 着地時には砂煙（白い2ピクセルの四角）が左右に広がります。
 */
export default class RedCapJumper extends AnimationBase {
    static metadata = {
        specVersion: '1.0',
        name: {
            en: "Red-Cap Jumper & Dust Clouds",
            ja: "ジャンプアクション",
        },
        description: {
            en: "A retro pixel hero leaps in a parabolic arc every 1.5 seconds, emitting tiny dust particles upon landing.",
            ja: "レトロなドット絵のヒーローが1.5秒ごとに跳躍し、着地時に足元から白い砂煙が左右に飛び散ります。",
        },
        author: "QuickLog-Solo",
        devOnly: true,
        rewindable: true
    };

    config = { mode: 'canvas', exclusionStrategy: 'jump' };

    constructor() {
        super();
        this.width = 0;
        this.height = 0;
        this.groundY = 0;
    }

    setup(width, height) {
        this.width = width;
        this.height = height;
        this.groundY = height - Math.max(12, height * 0.2);
    }

    draw(ctx, { elapsedMs = 0 } = {}) {
        const width = this.width;
        const height = this.height;
        const groundY = this.groundY;

        // 1.5s loop cycle
        const cycleMs = 1500;
        const t = elapsedMs % cycleMs;

        let charY = groundY;
        let scaleX;
        let scaleY;
        let armUp = false;

        // States within 1.5s:
        // 0 - 300ms: Stand/IDLE
        // 300 - 500ms: Squash (Anticipation)
        // 500 - 1100ms: Parabolic Jump (600ms air time)
        // 1100 - 1250ms: Landing squash
        // 1250 - 1500ms: Stand/IDLE

        const jumpStart = 500;
        const jumpDuration = 600;
        const jumpEnd = jumpStart + jumpDuration;

        if (t >= 300 && t < jumpStart) {
            // Squash downward before jumping
            const factor = (t - 300) / 200; // 0 to 1
            scaleY = 1.0 - factor * 0.3;    // Squash to 0.7
            scaleX = 1.0 + factor * 0.2;    // Stretch wide
        } else if (t >= jumpStart && t < jumpEnd) {
            // Parabolic Arc: y = -4 * max_height * progress * (1 - progress)
            const progress = (t - jumpStart) / jumpDuration; // 0 to 1
            const maxHeight = Math.max(25, height * 0.4);
            const offset = maxHeight * 4 * progress * (1 - progress);
            charY = groundY - offset;

            armUp = true;
            if (progress < 0.2) {
                scaleY = 1.3; scaleX = 0.8; // Stretch up at start
            } else if (progress > 0.8) {
                scaleY = 1.1; scaleX = 0.9;
            } else {
                scaleY = 1.0; scaleX = 1.0;
            }
        } else if (t >= jumpEnd && t < jumpEnd + 150) {
            // Landing squash
            const progress = (t - jumpEnd) / 150; // 0 to 1
            scaleY = 1.0 - (1 - progress) * 0.25;
            scaleX = 1.0 + (1 - progress) * 0.15;
        } else {
            // IDLE / Standing
            scaleX = 1.0;
            scaleY = 1.0;
            armUp = false;
        }

        // Draw ground line
        ctx.fillStyle = '#555';
        ctx.fillRect(0, groundY, width, 2);

        // Draw stateless dust particles during landing squash phase (1100ms to 1250ms)
        if (t >= jumpEnd && t < jumpEnd + 150) {
            const dustProgress = (t - jumpEnd) / 150;
            const displacement = 18 * dustProgress;
            ctx.fillStyle = '#fff';
            // Left dust particle
            ctx.fillRect(width / 2 - displacement - 1, groundY - 2, 2, 2);
            // Right dust particle
            ctx.fillRect(width / 2 + displacement - 1, groundY - 2, 2, 2);
        }

        // Draw character in the center
        const charX = width / 2;
        const charSize = Math.max(10, height * 0.15);

        ctx.save();
        ctx.translate(charX, charY);
        ctx.scale(scaleX, scaleY);

        // Head and Cap
        ctx.fillStyle = '#e57373'; // Red Cap
        ctx.fillRect(-3, -charSize - 5, 6, 2); // Cap dome
        ctx.fillRect(-3, -charSize - 3, 8, 1); // Cap visor
        ctx.fillStyle = '#ffd54f'; // Face skin tone
        ctx.fillRect(-3, -charSize - 2, 6, 4);  // Face

        // Body
        ctx.fillStyle = '#1976d2'; // Blue overalls / body
        ctx.fillRect(-4, -charSize + 2, 8, charSize - 2);

        // Arms
        ctx.fillStyle = '#e57373'; // Red sleeves
        if (armUp) {
            // One arm raised high, other down
            ctx.fillRect(-6, -charSize + 2, 2, 4); // Left arm down
            ctx.fillRect(4, -charSize - 4, 2, 6);  // Right arm up
        } else {
            // Both arms down
            ctx.fillRect(-6, -charSize + 3, 2, 4);
            ctx.fillRect(4, -charSize + 3, 2, 4);
        }

        // Feet
        ctx.fillStyle = '#795548'; // Brown shoes
        ctx.fillRect(-4, 0, 3, 1);
        ctx.fillRect(1, 0, 3, 1);

        ctx.restore();
    }
}
