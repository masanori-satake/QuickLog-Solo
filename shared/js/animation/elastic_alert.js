import { AnimationBase } from '../animation_base.js';

/**
 * Elastic Alert Pop-Up
 * Stealth-action exclamation alert mark hovering loop.
 * 鮮やかな赤色のドット絵「！」マークが、中央上部付近に突如として出現します。
 * 出現時はサイズ0から1.2まで一瞬で拡大し、ゴムのような弾力（ばね運動）で1.0に落ち着きます。
 * その後は、上下に数ピクセル揺れながらホバーし続け、一定時間でループ（リセット）します。
 */
export default class ElasticAlert extends AnimationBase {
    static metadata = {
        specVersion: '1.0',
        name: {
            en: "Elastic Alert Pop-Up",
            ja: "発見アラート",
        },
        description: {
            en: "A red pixel exclamation mark '!' pops up with a spring-like dampening motion, hovering gently.",
            ja: "赤い「！」マークが弾むように現れ、上下にふわふわと浮遊するループを繰り返します。",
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
    }

    setup(width, height) {
        this.width = width;
        this.height = height;
    }

    draw(ctx, { elapsedMs = 0 } = {}) {
        const width = this.width;
        const height = this.height;
        const centerX = width / 2;
        // Position centerY in the upper portion of the panel to ensure full visibility
        // above the centered category text and timer band
        const centerY = Math.max(16, height * 0.25);

        // 3.5s total loop cycle
        const loopMs = 3500;
        const t = elapsedMs % loopMs;

        let scale = 1.0;
        let hoverY = 0;

        const popDuration = 400; // ms

        if (t < popDuration) {
            // Spring-like elastic scaling up: 0 -> overshoot -> 1.0
            // x = t / popDuration (0 to 1)
            const x = t / popDuration;
            // formula for elastic overshoot: 1 - cos(x * PI * 2.5) * (1 - x)
            scale = 1.0 - 1.0 * Math.cos(x * Math.PI * 2.5) * (1 - x);
            scale = Math.max(0, scale);
        } else {
            // Gentle float bobbing (sine wave)
            const floatPeriod = 1500;
            const floatT = (t - popDuration) % floatPeriod;
            hoverY = Math.sin((floatT / floatPeriod) * Math.PI * 2) * 5;
        }

        // Exclamation mark drawing
        ctx.save();
        ctx.translate(centerX, centerY + hoverY);
        ctx.scale(scale, scale);

        ctx.fillStyle = '#ff1744'; // Bright red exclamation color (Red: 255)

        // Bolder, thicker Exclamation mark layout
        // Top bar (thicker: 8px wide, responsive height)
        const barH = height >= 80 ? 20 : 12;
        const barY = height >= 80 ? -24 : -14;
        ctx.fillRect(-4, barY, 8, barH);
        // Bottom dot (thicker: responsive size)
        const dotSize = height >= 80 ? 8 : 5;
        ctx.fillRect(-4, 2, dotSize, dotSize);

        ctx.restore();
    }
}
