import { AnimationBase } from '../animation_base.js';

/**
 * Aura Charge & Particle Spark
 * A powering-up dark silhouette with a pulsing core and emitting sparks.
 * 中央にかがんだ姿勢の暗い人のシルエットがあり、手元で青いエネルギー弾が拡大縮小（パルス）します。
 * 100msごとに、エネルギーの核から四角いスパーク粒子が斜め方向にランダムに飛び散り、フェードアウトします。
 */
export default class AuraCharge extends AnimationBase {
    static metadata = {
        specVersion: '1.0',
        name: {
            en: "Aura Charge & Particle Spark",
            ja: "オーラチャージ",
        },
        description: {
            en: "A dark silhouette powers up in the center. A cyan pixel orb pulses while sparks emit diagonally and fade out.",
            ja: "暗い人影がエネルギーを充填。手元の青い光が脈動し、四角いスパーク粒子が斜め外側へ飛び散ります。",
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
        this.sparks = [];
        this.lastSparkTime = 0;
    }

    setup(width, height) {
        this.width = width;
        this.height = height;
        this.sparks = [];
        this.lastSparkTime = 0;
    }

    draw(ctx, { elapsedMs = 0 } = {}) {
        const width = this.width;
        const height = this.height;
        const centerX = width / 2;
        const centerY = height / 2;

        // Handle time rewinding or jumping
        if (elapsedMs < this.lastSparkTime) {
            this.lastSparkTime = elapsedMs;
            this.sparks = [];
        }

        // 100ms interval for spawning new sparks
        if (elapsedMs - this.lastSparkTime > 100) {
            this.lastSparkTime = elapsedMs;
            // Generate 1-2 sparks diagonally outward
            const angles = [Math.PI/4, 3*Math.PI/4, 5*Math.PI/4, 7*Math.PI/4];
            const randAngle = angles[Math.floor(Math.random() * angles.length)] + (Math.random() - 0.5) * 0.3;
            const speed = 2.0 + Math.random() * 2.0;

            this.sparks.push({
                x: centerX,
                y: centerY + 5, // Close to character hands
                vx: Math.cos(randAngle) * speed,
                vy: Math.sin(randAngle) * speed,
                life: 300 // ms
            });
        }

        // Update sparks
        this.sparks = this.sparks.filter(s => s.life > 0);
        this.sparks.forEach(s => {
            s.x += s.vx;
            s.y += s.vy;
            s.life -= 16.67; // approx frame time
        });

        // Draw Sparks (yellow pixels with high Red channel)
        this.sparks.forEach(s => {
            const opacity = Math.max(0, s.life / 300);
            ctx.fillStyle = `rgba(255, 235, 59, ${opacity})`; // Vibrant Yellow
            ctx.fillRect(Math.round(s.x) - 2, Math.round(s.y) - 2, 5, 5); // Thicker 5x5 sparks
        });

        // Pulsing orb in character's hands (vibrant orange/red, Red: 255)
        const pulse = 1.0 + 0.25 * Math.sin((elapsedMs / 150) * Math.PI * 2);
        const orbRadius = Math.max(6, height * 0.08) * pulse; // Larger orb

        ctx.fillStyle = '#ff3d00'; // High Red vibrant orange-red
        ctx.beginPath();
        ctx.arc(centerX, centerY + 5, orbRadius, 0, Math.PI * 2);
        ctx.fill();

        // Inner core of the orb (pure white)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(centerX, centerY + 5, orbRadius * 0.5, 0, Math.PI * 2);
        ctx.fill();

        // Draw Powering-up Crouching Silhouette (White, Red: 255)
        ctx.fillStyle = '#ffffff';

        const charH = Math.max(24, height * 0.35); // Taller silhouette
        const headRadius = Math.max(4, charH * 0.2);

        ctx.save();
        ctx.translate(centerX, centerY + 15);

        // Head (crouched forward slightly)
        ctx.beginPath();
        ctx.arc(-2, -charH - headRadius, headRadius + 1, 0, Math.PI * 2);
        ctx.fill();

        // Crouched Torso (Thicker)
        ctx.fillRect(-6, -charH, 12, charH - 6);

        // Knees bent (legs) (Thicker)
        ctx.fillRect(-11, -6, 5, 6);
        ctx.fillRect(6, -6, 5, 6);

        // Arms clutching toward center hands (core) (Thicker)
        ctx.fillRect(-10, -charH + 4, 4, 6);
        ctx.fillRect(6, -charH + 4, 4, 6);

        ctx.restore();
    }
}
