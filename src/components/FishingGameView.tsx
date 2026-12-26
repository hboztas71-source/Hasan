import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bomb, Coins, Crosshair, Flame, Sparkles, Volume2, VolumeX, Zap } from 'lucide-react';
import type { FishingShotResult, SpecialGameDef, UserPublic } from '../shared/types.ts';
import { api } from '../lib/api.ts';
import { audioEngine } from '../lib/audioEngine.ts';

interface FishingGameViewProps {
  game: SpecialGameDef;
  user: UserPublic | null;
  onBack: () => void;
  onUserUpdated: (user: UserPublic) => void;
  onRequireAuth: () => void;
  sfxMuted: boolean;
  onToggleSfx: () => void;
}

type WeaponKind = 'normal' | 'triple' | 'bomb';

interface FishEntity {
  id: number;
  kind: 'clownfish' | 'angelfish' | 'puffer' | 'turtle' | 'bomb_crab' | 'shark' | 'dragon';
  label: string;
  multLabel: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  color: string;
  accent: string;
  hitFlash: number;
}

interface BulletEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  weapon: WeaponKind;
  targetId: number;
  targetKind: FishEntity['kind'];
  pendingResult: FishingShotResult | null;
  done: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  ring?: boolean;
  coin?: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  life: number;
  text: string;
  color: string;
  big?: boolean;
}

const SPECIES: Array<{
  kind: FishEntity['kind'];
  label: string;
  multLabel: string;
  radius: number;
  speed: number;
  color: string;
  accent: string;
  weight: number;
}> = [
  { kind: 'clownfish', label: 'Palyaço', multLabel: '2×', radius: 22, speed: 78, color: '#fb923c', accent: '#fff7ed', weight: 30 },
  { kind: 'angelfish', label: 'Melek', multLabel: '3×', radius: 26, speed: 64, color: '#38bdf8', accent: '#fef08a', weight: 24 },
  { kind: 'puffer', label: 'Balon', multLabel: '4.5×', radius: 30, speed: 52, color: '#f472b6', accent: '#fce7f3', weight: 18 },
  { kind: 'turtle', label: 'Kaplumbağa', multLabel: '7×', radius: 34, speed: 40, color: '#10b981', accent: '#fde68a', weight: 12 },
  { kind: 'bomb_crab', label: 'Bomba Yengeç', multLabel: '9×', radius: 32, speed: 46, color: '#ef4444', accent: '#fde047', weight: 8 },
  { kind: 'shark', label: 'Köpekbalığı', multLabel: '16×', radius: 44, speed: 68, color: '#2563eb', accent: '#e0f2fe', weight: 5 },
  { kind: 'dragon', label: 'Altın Ejder', multLabel: '32×', radius: 48, speed: 58, color: '#eab308', accent: '#4ade80', weight: 3 },
];

const BET_STEPS = [1, 2, 5, 10, 25, 50, 100];

function pickSpecies() {
  const total = SPECIES.reduce((s, sp) => s + sp.weight, 0);
  let r = Math.random() * total;
  for (const sp of SPECIES) {
    if (r < sp.weight) return sp;
    r -= sp.weight;
  }
  return SPECIES[0];
}

export function FishingGameView({
  game,
  user,
  onBack,
  onUserUpdated,
  onRequireAuth,
  sfxMuted,
  onToggleSfx,
}: FishingGameViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [bet, setBet] = useState(5);
  const [weapon, setWeapon] = useState<WeaponKind>(game.id === 'bombing-fishing' ? 'bomb' : 'normal');
  const [statusBanner, setStatusBanner] = useState<string>('Denizaltındaki balıklara dokun ve ateş et!');
  const [sessionWon, setSessionWon] = useState(0);
  const [shootingBusy, setShootingBusy] = useState(false);

  const stateRef = useRef({
    bet,
    weapon,
    user,
    width: 800,
    height: 480,
    aimX: 400,
    aimY: 200,
    shake: 0,
    nextFishId: 1,
    fish: [] as FishEntity[],
    bullets: [] as BulletEntity[],
    particles: [] as Particle[],
    texts: [] as FloatingText[],
    bubbles: Array.from({ length: 24 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 2 + Math.random() * 5,
      s: 0.02 + Math.random() * 0.05,
    })),
    recoil: 0,
    hitCount: 0,
  });

  stateRef.current.bet = bet;
  stateRef.current.weapon = weapon;
  stateRef.current.user = user;

  const userUpdatedRef = useRef(onUserUpdated);
  userUpdatedRef.current = onUserUpdated;
  const requireAuthRef = useRef(onRequireAuth);
  requireAuthRef.current = onRequireAuth;

  const weaponCostMult = weapon === 'bomb' ? 3 : weapon === 'triple' ? 2 : 1;
  const shotCost = bet * weaponCostMult;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const st = stateRef.current;
    const spawnFish = (randomX = false) => {
      const sp = pickSpecies();
      const fromLeft = Math.random() > 0.5;
      const x = randomX ? 60 + Math.random() * (st.width - 120) : fromLeft ? -sp.radius - 20 : st.width + sp.radius + 20;
      const y = 70 + Math.random() * Math.max(120, st.height - 170);
      st.fish.push({
        id: st.nextFishId++,
        kind: sp.kind,
        label: sp.label,
        multLabel: sp.multLabel,
        x,
        y,
        vx: (fromLeft ? 1 : -1) * (sp.speed * (0.85 + Math.random() * 0.3)),
        vy: (Math.random() - 0.5) * 14,
        radius: sp.radius,
        phase: Math.random() * Math.PI * 2,
        color: sp.color,
        accent: sp.accent,
        hitFlash: 0,
      });
    };

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      st.width = Math.max(320, rect.width);
      st.height = Math.max(320, rect.height);
      canvas.width = Math.round(st.width * dpr);
      canvas.height = Math.round(st.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    if (st.fish.length === 0) {
      for (let i = 0; i < 11; i += 1) spawnFish(true);
    }

    const observer = new ResizeObserver(handleResize);
    observer.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();

    const drawFish = (f: FishEntity, nowSec: number) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      const facing = f.vx >= 0 ? 1 : -1;
      const pitch = Math.max(-0.22, Math.min(0.22, (f.vy + Math.cos(nowSec * 2 + f.phase) * 14) / 140));
      ctx.scale(facing, 1);
      ctx.rotate(pitch * facing);

      const wag = Math.sin(nowSec * 7.5 + f.phase) * 0.28;
      const finBeat = Math.sin(nowSec * 6.5 + f.phase) * 0.35;
      const flash = f.hitFlash > 0;
      if (flash) {
        const sq = 1 + f.hitFlash * 0.14;
        ctx.scale(sq, 2 - sq);
      }

      // Soft contact shadow under fish for depth
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.ellipse(-4, f.radius * 0.95, f.radius * 0.85, f.radius * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Fast aura glow for bosses (avoids expensive per-frame shadowBlur)
      if (f.kind === 'dragon' || f.kind === 'shark' || f.kind === 'bomb_crab') {
        ctx.save();
        ctx.globalAlpha = 0.22 + Math.sin(nowSec * 3.5 + f.phase) * 0.08;
        ctx.fillStyle = f.kind === 'dragon' ? '#fde047' : f.kind === 'bomb_crab' ? '#ef4444' : '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(0, 0, f.radius * 1.45, f.radius * 0.96, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Tail fin
      ctx.save();
      ctx.translate(-f.radius * 0.85, 0);
      ctx.rotate(wag);
      ctx.fillStyle = flash ? '#ffffff' : f.accent;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-f.radius * 0.72, -f.radius * 0.56);
      ctx.lineTo(-f.radius * 0.52, 0);
      ctx.lineTo(-f.radius * 0.72, f.radius * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Pectoral side fin flap
      ctx.save();
      ctx.translate(-f.radius * 0.05, f.radius * 0.2);
      ctx.rotate(finBeat);
      ctx.fillStyle = flash ? '#fff7ed' : f.accent;
      ctx.globalAlpha = flash ? 0.9 : 0.72;
      ctx.beginPath();
      ctx.ellipse(-f.radius * 0.14, f.radius * 0.16, f.radius * 0.28, f.radius * 0.14, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Body
      ctx.fillStyle = flash ? '#ffffff' : f.color;
      ctx.beginPath();
      if (f.kind === 'puffer') {
        ctx.arc(0, 0, f.radius * 0.88, 0, Math.PI * 2);
      } else if (f.kind === 'shark' || f.kind === 'dragon') {
        ctx.ellipse(0, 0, f.radius * 1.15, f.radius * 0.58, 0, 0, Math.PI * 2);
      } else {
        ctx.ellipse(0, 0, f.radius * 0.92, f.radius * 0.68, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // Stripes / accents
      ctx.fillStyle = flash ? '#fff7ed' : f.accent;
      if (f.kind === 'clownfish') {
        ctx.fillRect(-f.radius * 0.2, -f.radius * 0.56, f.radius * 0.24, f.radius * 1.12);
      } else if (f.kind === 'bomb_crab') {
        ctx.beginPath();
        ctx.arc(0, -f.radius * 0.15, f.radius * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'shark') {
        ctx.beginPath();
        ctx.moveTo(-f.radius * 0.1, -f.radius * 0.52);
        ctx.lineTo(-f.radius * 0.45, -f.radius * 1.02);
        ctx.lineTo(f.radius * 0.22, -f.radius * 0.48);
        ctx.closePath();
        ctx.fillStyle = '#1d4ed8';
        ctx.fill();
      }

      // Dorsal / pectoral detail
      if (f.kind === 'puffer') {
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 8; i += 1) {
          const ang = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * f.radius * 0.92, Math.sin(ang) * f.radius * 0.92, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(f.radius * 0.42, -f.radius * 0.16, Math.max(4, f.radius * 0.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(f.radius * 0.46, -f.radius * 0.16, Math.max(2, f.radius * 0.1), 0, Math.PI * 2);
      ctx.fill();

      // Multiplier label above fish
      ctx.scale(facing, 1);
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(-20, -f.radius - 18, 40, 14);
      ctx.fillStyle = f.kind === 'dragon' || f.kind === 'bomb_crab' ? '#fde047' : '#e0f2fe';
      ctx.fillText(f.multLabel, 0, -f.radius - 7);

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const nowSec = now / 1000;

      // Update shake & recoil
      st.shake = Math.max(0, st.shake - dt * 24);
      st.recoil = Math.max(0, st.recoil - dt * 6);

      // Background ocean gradient matched per fishing game
      const bg = ctx.createLinearGradient(0, 0, 0, st.height);
      if (game.id === 'one-shot-fishing') {
        bg.addColorStop(0, '#0c4a6e');
        bg.addColorStop(0.55, '#0f766e');
        bg.addColorStop(1, '#042f2e');
      } else if (game.id === 'jackpot-fishing') {
        bg.addColorStop(0, '#1e3a8a');
        bg.addColorStop(0.55, '#0f172a');
        bg.addColorStop(1, '#451a03');
      } else {
        bg.addColorStop(0, '#0369a1');
        bg.addColorStop(0.55, '#0c4a6e');
        bg.addColorStop(1, '#082f49');
      }

      ctx.save();
      if (st.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * st.shake * 2, (Math.random() - 0.5) * st.shake * 2);
      }

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, st.width, st.height);

      // Animated sunbeams from surface
      for (let i = 0; i < 5; i += 1) {
        const bx = st.width * (0.1 + i * 0.21) + Math.sin(nowSec * 0.65 + i * 1.2) * 32;
        const beam = ctx.createLinearGradient(bx, 0, bx + 48, st.height * 0.88);
        beam.addColorStop(0, 'rgba(186,230,253,0.18)');
        beam.addColorStop(0.55, 'rgba(125,211,252,0.06)');
        beam.addColorStop(1, 'rgba(186,230,253,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(bx - 28, 0);
        ctx.lineTo(bx + 34, 0);
        ctx.lineTo(bx + 118, st.height);
        ctx.lineTo(bx - 64, st.height);
        ctx.closePath();
        ctx.fill();
      }

      // Undulating seabed caustic light shimmer
      ctx.save();
      ctx.strokeStyle = 'rgba(186,230,253,0.09)';
      ctx.lineWidth = 2;
      for (let c = 0; c < 3; c += 1) {
        const baseY = st.height - 54 + c * 18;
        ctx.beginPath();
        for (let sx = 0; sx <= st.width; sx += 28) {
          const sy = baseY + Math.sin(sx * 0.025 + nowSec * 1.8 + c * 2) * 7;
          if (sx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Rising bubbles
      ctx.fillStyle = 'rgba(224,242,254,0.28)';
      for (const b of st.bubbles) {
        b.y -= b.s * dt;
        if (b.y < -0.05) {
          b.y = 1.05;
          b.x = Math.random();
        }
        const px = b.x * st.width + Math.sin(nowSec * 2 + b.r) * 6;
        const py = b.y * st.height;
        ctx.beginPath();
        ctx.arc(px, py, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Maintain fish population
      while (st.fish.length < 11) spawnFish(false);

      // Update & draw fish
      for (let i = st.fish.length - 1; i >= 0; i -= 1) {
        const f = st.fish[i];
        f.x += f.vx * dt;
        f.y += Math.sin(nowSec * 2 + f.phase) * 14 * dt + f.vy * dt;
        if (f.y < 60) f.vy = Math.abs(f.vy);
        if (f.y > st.height - 95) f.vy = -Math.abs(f.vy);
        f.hitFlash = Math.max(0, f.hitFlash - dt * 5);
        if (f.x < -120 || f.x > st.width + 120) {
          st.fish.splice(i, 1);
          continue;
        }
        drawFish(f, nowSec);
      }

      // Update & draw bullets
      for (let i = st.bullets.length - 1; i >= 0; i -= 1) {
        const b = st.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const target = st.fish.find((f) => f.id === b.targetId);
        const hitDist = target ? Math.hypot(b.x - target.x, b.y - target.y) : 999;
        const outOfBounds = b.x < -40 || b.x > st.width + 40 || b.y < -40 || b.y > st.height + 40;

        if (hitDist < (target?.radius ?? 26) + 18 || outOfBounds) {
          const ex = target ? target.x : b.x;
          const ey = target ? target.y : b.y;
          const res = b.pendingResult;

          if (b.weapon === 'bomb' || res?.jackpotHit || res?.caught) {
            st.particles.push({ x: ex, y: ey, vx: 0, vy: 0, life: 0.48, maxLife: 0.48, size: 12, color: b.weapon === 'bomb' ? '#fde047' : '#38bdf8', ring: true });
            if (b.weapon === 'bomb' || res?.jackpotHit) {
              st.shake = Math.max(st.shake, res?.jackpotHit ? 12 : 9);
            }
          }

          const count = b.weapon === 'bomb' ? 24 : res?.caught ? 18 : 8;
          for (let p = 0; p < count; p += 1) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 65 + Math.random() * (b.weapon === 'bomb' ? 200 : 125);
            const isCoin = Boolean(res?.caught) && p % 2 === 0;
            st.particles.push({
              x: ex,
              y: ey,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - (isCoin ? 55 : 0),
              life: isCoin ? 0.95 + Math.random() * 0.25 : 0.45 + Math.random() * 0.35,
              maxLife: isCoin ? 1.2 : 0.8,
              size: isCoin ? 5 + Math.random() * 2.5 : 3 + Math.random() * 4.5,
              color: res?.caught ? (isCoin ? '#fde047' : '#f59e0b') : '#bae6fd',
              coin: isCoin,
            });
          }

          if (target) {
            target.hitFlash = 1;
            if (res?.caught) {
              const idx = st.fish.findIndex((f) => f.id === target.id);
              if (idx >= 0) st.fish.splice(idx, 1);
            }
          }

          if (res) {
            if (res.caught) {
              st.texts.push({
                x: ex,
                y: ey - 10,
                vy: -55,
                life: 1.25,
                text: res.jackpotHit ? `JACKPOT +${res.payout} TL!` : `+${res.payout} TL`,
                color: res.jackpotHit ? '#fde047' : '#4ade80',
                big: true,
              });
            } else {
              st.texts.push({ x: ex, y: ey, vy: -35, life: 0.75, text: 'KAÇTI', color: '#cbd5e1' });
            }
          }

          st.bullets.splice(i, 1);
          continue;
        }

        // Glowing wake trail behind projectile
        const bAngle = Math.atan2(b.vy, b.vx);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(bAngle);
        const trail = ctx.createLinearGradient(-34, 0, 0, 0);
        trail.addColorStop(0, 'rgba(253,224,71,0)');
        trail.addColorStop(1, b.weapon === 'bomb' ? 'rgba(249,115,22,0.75)' : b.weapon === 'triple' ? 'rgba(56,189,248,0.8)' : 'rgba(253,224,71,0.8)');
        ctx.strokeStyle = trail;
        ctx.lineWidth = b.weapon === 'bomb' ? 7 : 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-34, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        if (b.weapon === 'bomb') {
          ctx.fillStyle = '#1f2937';
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(5, -7, 4, 0, Math.PI * 2);
          ctx.fill();
        } else if (b.weapon === 'triple') {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(0, 0, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(0, 0, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Particles
      for (let i = st.particles.length - 1; i >= 0; i -= 1) {
        const p = st.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          st.particles.splice(i, 1);
          continue;
        }
        const alpha = Math.max(0, p.life / p.maxLife);
        if (p.ring) {
          const rad = 18 + (1 - alpha) * 116;
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 5 * alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (p.coin) {
          // Homing coin arc smoothly curving toward the bottom-center player cannon
          const tx = st.width / 2;
          const ty = st.height - 20;
          p.vx += (tx - p.x) * dt * 4.5;
          p.vy += (ty - p.y) * dt * 4.5 + 110 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const spinScale = Math.abs(Math.cos(nowSec * 12 + p.size));
          ctx.save();
          ctx.globalAlpha = Math.min(1, alpha * 1.3);
          ctx.translate(p.x, p.y);
          ctx.scale(Math.max(0.28, spinScale), 1);
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // Floating texts
      for (let i = st.texts.length - 1; i >= 0; i -= 1) {
        const t = st.texts[i];
        t.life -= dt;
        if (t.life <= 0) {
          st.texts.splice(i, 1);
          continue;
        }
        t.y += t.vy * dt;
        ctx.font = t.big ? '900 18px system-ui, sans-serif' : '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 4;
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }

      // Cannon turret origin and aim angle
      const cx = st.width / 2;
      const cy = st.height - 22;
      const angle = Math.atan2(st.aimY - cy, st.aimX - cx);

      // Subtle laser sightline from cannon barrel to crosshair
      ctx.save();
      ctx.setLineDash([8, 9]);
      ctx.lineDashOffset = -nowSec * 36;
      ctx.strokeStyle =
        st.weapon === 'bomb'
          ? 'rgba(248,113,113,0.42)'
          : st.weapon === 'triple'
            ? 'rgba(56,189,248,0.45)'
            : 'rgba(253,224,71,0.36)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * 44, cy + Math.sin(angle) * 44);
      ctx.lineTo(st.aimX, st.aimY);
      ctx.stroke();
      ctx.restore();

      // Cannon turret anchored bottom center
      ctx.save();
      ctx.translate(cx, cy);
      // Base mount
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 6, 36, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#f5c542';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Barrel
      ctx.rotate(angle);
      const recoilPx = st.recoil * 12;
      ctx.fillStyle = st.weapon === 'bomb' ? '#ef4444' : st.weapon === 'triple' ? '#38bdf8' : '#f5c542';
      ctx.fillRect(-recoilPx, -12, 48, 24);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(34 - recoilPx, -15, 10, 30);

      // Muzzle flash burst on fire
      if (st.recoil > 0.35) {
        const flashAlpha = Math.min(1, (st.recoil - 0.35) / 0.65);
        ctx.save();
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(48 - recoilPx, 0, 14 + flashAlpha * 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Crosshair reticle
      ctx.save();
      ctx.translate(st.aimX, st.aimY);
      ctx.rotate(nowSec * 0.6);
      ctx.strokeStyle = 'rgba(253,224,71,0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-9, 0);
      ctx.moveTo(9, 0);
      ctx.lineTo(22, 0);
      ctx.moveTo(0, -22);
      ctx.lineTo(0, -9);
      ctx.moveTo(0, 9);
      ctx.lineTo(0, 22);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [game.id]);

  const fireAt = async (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const st = stateRef.current;
    st.aimX = x;
    st.aimY = y;

    if (!st.user) {
      requireAuthRef.current();
      return;
    }

    if (shootingBusy) return;

    // Pick closest fish to tap (or random visible fish if tapped open water)
    let closest: FishEntity | null = null;
    let bestDist = Infinity;
    for (const f of st.fish) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bestDist) {
        bestDist = d;
        closest = f;
      }
    }
    const target = closest && bestDist < 140 ? closest : closest ?? null;
    const targetKind = target?.kind ?? 'clownfish';

    setShootingBusy(true);
    st.recoil = 1;
    audioEngine.playClick();

    const cx = st.width / 2;
    const cy = st.height - 22;
    const tx = target ? target.x : x;
    const ty = target ? target.y : y;
    const angle = Math.atan2(ty - cy, tx - cx);
    const speed = st.weapon === 'bomb' ? 680 : 860;

    try {
      const res = await api.fishingShoot(game.id, {
        bet: st.bet,
        weapon: st.weapon,
        targetKind,
      });
      userUpdatedRef.current(res.user);

      st.bullets.push({
        x: cx + Math.cos(angle) * 40,
        y: cy + Math.sin(angle) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        weapon: st.weapon,
        targetId: target?.id ?? -1,
        targetKind,
        pendingResult: res.result,
        done: false,
      });

      if (res.result.caught) {
        setSessionWon((w) => w + res.result.payout);
        setStatusBanner(
          res.result.jackpotHit
            ? `JACKPOT! ${res.result.targetLabel} vuruldu: +${res.result.payout.toLocaleString('tr-TR')} TL`
            : `${res.result.targetLabel} vuruldu! +${res.result.payout.toLocaleString('tr-TR')} TL (${res.result.multiplierApplied}×)`
        );
        if (res.result.jackpotHit || res.result.bonusTriggered) {
          audioEngine.playBonus();
        } else {
          audioEngine.playWin();
        }
      } else {
        setStatusBanner(`${res.result.targetLabel} kaçtı! Tekrar dene.`);
      }
    } catch (err) {
      setStatusBanner(err instanceof Error ? err.message : 'Atış gerçekleştirilemedi.');
    } finally {
      setShootingBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-10">
      {/* Compact Game Top Bar */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] px-3.5 rounded-xl bg-[#0e1428] border border-white/15 hover:border-[#f5c542]/60 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Lobiye Dön
        </button>

        <div className="text-center min-w-0">
          <h1 className="font-display text-base sm:text-xl font-extrabold text-gold-gradient truncate">
            {game.name}
          </h1>
          <p className="text-[11px] text-[#94a3b8] truncate">Balık Avı · Hem eğlen hem kazan</p>
        </div>

        <button
          type="button"
          onClick={onToggleSfx}
          aria-label={sfxMuted ? 'Sesi aç' : 'Sesi kapat'}
          className="min-h-[42px] min-w-[42px] rounded-xl bg-[#0e1428] border border-white/15 flex items-center justify-center text-[#fde68a] cursor-pointer"
        >
          {sfxMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Fishing Canvas Frame */}
      <div className="relative rounded-2xl overflow-hidden border-2 border-[#38bdf8]/45 shadow-2xl bg-[#062238]">
        {/* Top Overlay Status Pill */}
        <div className="pointer-events-none absolute top-3 inset-x-3 z-10 flex items-center justify-between gap-2">
          <div className="px-3 py-1.5 rounded-lg bg-black/65 border border-[#38bdf8]/35 text-[11px] sm:text-xs font-semibold text-[#e0f2fe] truncate max-w-[68%]">
            {statusBanner}
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-black/65 border border-[#f5c542]/45 text-[11px] sm:text-xs font-mono-num font-bold text-[#f5c542] flex items-center gap-1.5 shrink-0">
            <Coins className="w-3.5 h-3.5" />
            {user ? `${user.chips.toLocaleString('tr-TR')} TL` : 'Giriş Yap'}
          </div>
        </div>

        <canvas
          ref={canvasRef}
          data-testid="fishing-canvas"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            stateRef.current.aimX = e.clientX - rect.left;
            stateRef.current.aimY = e.clientY - rect.top;
          }}
          onPointerDown={(e) => {
            void fireAt(e.clientX, e.clientY);
          }}
          className="w-full h-[380px] sm:h-[470px] block cursor-crosshair touch-none"
        />

        {!user && (
          <div className="absolute inset-0 bg-black/35 flex items-center justify-center p-4">
            <div className="bg-[#0e1428]/95 border border-[#f5c542]/45 rounded-2xl p-5 text-center max-w-xs shadow-2xl">
              <Sparkles className="w-7 h-7 text-[#f5c542] mx-auto mb-2" />
              <p className="text-sm font-semibold text-white mb-1">{game.name}</p>
              <p className="text-xs text-[#cbd5e1] mb-4">
                Hem eğlen hem kazan! Ateş etmek için hesabına giriş yap veya ücretsiz üye ol.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#fde68a] to-[#f5c542] text-[#171003] font-bold text-sm cursor-pointer"
              >
                Giriş Yap / Üye Ol
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Weapon & Bet Control Dock */}
      <div className="mt-3 rounded-2xl bg-[#0e1428] border border-white/10 p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
        <div className="md:col-span-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8] mb-2">Silah Seç</p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'normal', label: 'Normal', mult: '1×', icon: Crosshair, activeCls: 'bg-[#f5c542] text-[#171003] border-[#fde68a]' },
                { id: 'triple', label: 'Üçlü', mult: '2×', icon: Zap, activeCls: 'bg-[#38bdf8] text-[#082f49] border-[#bae6fd]' },
                { id: 'bomb', label: 'Bomba', mult: '3×', icon: Bomb, activeCls: 'bg-[#ef4444] text-white border-[#fca5a5]' },
              ] as const
            ).map((w) => {
              const Icon = w.icon;
              const active = weapon === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWeapon(w.id)}
                  className={`min-h-[44px] px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    active ? w.activeCls : 'bg-[#080b16] text-[#cbd5e1] border-white/10 hover:border-white/30'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{w.label}</span>
                  <span className="opacity-75 text-[10px]">{w.mult}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="md:col-span-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8] mb-2">
            Atış Tutarı (Toplam: <span className="text-[#f5c542] font-mono-num">{shotCost} TL</span>)
          </p>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {BET_STEPS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setBet(val)}
                className={`min-h-[40px] min-w-[46px] px-2.5 rounded-xl border text-xs font-mono-num font-bold shrink-0 cursor-pointer transition ${
                  bet === val
                    ? 'bg-[#7c3aed] text-white border-[#c084fc]'
                    : 'bg-[#080b16] text-[#cbd5e1] border-white/10 hover:border-[#f5c542]/45'
                }`}
              >
                {val}
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-2 text-left md:text-right">
          <p className="text-[11px] text-[#94a3b8]">Tur Kazancı</p>
          <p className="font-mono-num text-lg font-extrabold text-[#4ade80] flex md:justify-end items-center gap-1">
            <Flame className="w-4 h-4 text-[#fb923c]" />
            +{sessionWon.toLocaleString('tr-TR')} TL
          </p>
        </div>
      </div>
    </div>
  );
}
