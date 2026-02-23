import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  GAME_WIDTH, 
  GAME_HEIGHT, 
  ROCKET_SPEED_MIN, 
  ROCKET_SPEED_MAX, 
  MISSILE_SPEED, 
  EXPLOSION_MAX_RADIUS, 
  EXPLOSION_GROWTH_RATE, 
  SCORE_PER_KILL, 
  WINNING_SCORE, 
  BATTERY_CONFIGS, 
  CITY_POSITIONS, 
  COLORS 
} from '../constants';
import { Rocket, Missile, Explosion, Battery, City, Debris } from '../types';

interface GameCanvasProps {
  onGameEnd: (score: number, won: boolean) => void;
  level: number;
}

const GameCanvas: React.FC<GameCanvasProps> = ({ onGameEnd, level }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  
  // Audio Engine
  const playSound = useCallback((type: 'launch' | 'explosion') => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioCtxRef.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === 'launch') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(100, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(10, ctx.currentTime + 0.5);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (type === 'launch' ? 0.2 : 0.5));
  }, []);

  // Game State Refs (to avoid closure issues in loop)
  const stateRef = useRef({
    score: 0,
    rockets: [] as Rocket[],
    missiles: [] as Missile[],
    explosions: [] as Explosion[],
    debris: [] as Debris[],
    batteries: [] as Battery[],
    cities: [] as City[],
    stars: [] as { x: number, y: number, size: number, opacity: number }[],
    lastRocketSpawn: 0,
    rocketSpawnInterval: 1200,
    isGameOver: false,
    isWon: false,
    frameId: 0,
    scale: 1
  });

  const [uiScore, setUiScore] = useState(0);
  const [uiAmmo, setUiAmmo] = useState<number[]>([]);

  // Initialize Game
  useEffect(() => {
    const state = stateRef.current;
    state.score = 0;
    state.rockets = [];
    state.missiles = [];
    state.explosions = [];
    state.debris = [];
    state.isGameOver = false;
    state.isWon = false;
    
    // Difficulty scaling based on level
    // Base interval is 1200ms, decreases as level increases
    state.rocketSpawnInterval = Math.max(400, 1200 - (level - 1) * 150);
    
    // Generate Stars
    state.stars = Array.from({ length: 150 }, () => ({
      x: Math.random() * GAME_WIDTH,
      y: Math.random() * (GAME_HEIGHT - 100),
      size: Math.random() * 2,
      opacity: 0.2 + Math.random() * 0.8
    }));

    // Dynamic Batteries based on level
    const batteryPositions = level >= 10 
      ? [40, 220, 400, 580, 760] 
      : [40, 400, 760];

    state.batteries = batteryPositions.map((x, i) => ({
      id: i,
      pos: { x, y: GAME_HEIGHT - 35 },
      ammo: 999, // Unlimited ammo as requested previously
      maxAmmo: 999,
      isDestroyed: false
    }));

    state.cities = CITY_POSITIONS.map((x, i) => ({
      id: i,
      pos: { x, y: GAME_HEIGHT - 30 },
      isDestroyed: false
    }));

    setUiAmmo(state.batteries.map(b => b.ammo));
    
    return () => {
      cancelAnimationFrame(stateRef.current.frameId);
    };
  }, [level]);

  const handleResize = useCallback(() => {
    if (!containerRef.current || !canvasRef.current) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    
    const { width, height } = container.getBoundingClientRect();
    const scaleX = width / GAME_WIDTH;
    const scaleY = height / GAME_HEIGHT;
    const scale = Math.min(scaleX, scaleY);
    
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;
    stateRef.current.scale = scale;
  }, []);

  useEffect(() => {
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [handleResize]);

  const spawnRocket = useCallback((time: number) => {
    const state = stateRef.current;
    if (time - state.lastRocketSpawn < state.rocketSpawnInterval) return;
    
    state.lastRocketSpawn = time;
    // Speed up spawning over time within the level
    state.rocketSpawnInterval = Math.max(300, state.rocketSpawnInterval * 0.99);

    const startX = Math.random() * GAME_WIDTH;
    
    // Pick a target (living city or battery)
    const targets = [
      ...state.cities.filter(c => !c.isDestroyed).map(c => c.pos),
      ...state.batteries.filter(b => !b.isDestroyed).map(b => b.pos)
    ];
    
    if (targets.length === 0) return;
    
    const target = targets[Math.floor(Math.random() * targets.length)];
    
    // Speed scales slightly with level
    const levelSpeedBonus = (level - 1) * 0.05;
    const speed = ROCKET_SPEED_MIN + levelSpeedBonus + Math.random() * (ROCKET_SPEED_MAX - ROCKET_SPEED_MIN);

    const colors = ['#FF0000', '#FF8800', '#FF00FF', '#00FF00', '#FFFF00'];
    const shapes: ('cylinder' | 'triangle' | 'diamond')[] = ['cylinder', 'triangle', 'diamond'];

    state.rockets.push({
      id: Math.random().toString(36).substr(2, 9),
      pos: { x: startX, y: 0 },
      start: { x: startX, y: 0 },
      target,
      speed,
      progress: 0,
      color: colors[Math.floor(Math.random() * colors.length)],
      shape: shapes[Math.floor(Math.random() * shapes.length)]
    });
  }, [level]);

  const fireMissile = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const state = stateRef.current;
    if (state.isGameOver || state.isWon) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    const targetX = (clientX - rect.left) * (GAME_WIDTH / rect.width);
    const targetY = (clientY - rect.top) * (GAME_HEIGHT / rect.height);
    
    // Don't fire below ground
    if (targetY > GAME_HEIGHT - 30) return;

    // Multi-shot logic for level 5+
    const shotCount = level >= 5 ? 3 : 1;
    const offsets = level >= 5 ? [-20, 0, 20] : [0];

    offsets.forEach(offset => {
      // Find nearest battery for each shot (or just use the same one)
      let nearestBattery = -1;
      let minDist = Infinity;

      state.batteries.forEach((b, i) => {
        if (b.isDestroyed) return;
        const dist = Math.abs(b.pos.x - (targetX + offset));
        if (dist < minDist) {
          minDist = dist;
          nearestBattery = i;
        }
      });

      if (nearestBattery !== -1) {
        const battery = state.batteries[nearestBattery];
        
        playSound('launch');

        state.missiles.push({
          id: Math.random().toString(36).substr(2, 9),
          pos: { ...battery.pos },
          start: { ...battery.pos },
          target: { x: targetX + offset, y: targetY },
          speed: MISSILE_SPEED,
          progress: 0,
          batteryIndex: nearestBattery
        });
      }
    });
  }, [playSound, level]);

  const update = useCallback((time: number) => {
    const state = stateRef.current;
    if (state.isGameOver || state.isWon) return;

    spawnRocket(time);

    // Update Rockets
    state.rockets = state.rockets.filter(rocket => {
      rocket.progress += (rocket.speed / 1000) * 16; // Approx 60fps
      rocket.pos.x = rocket.start.x + (rocket.target.x - rocket.start.x) * rocket.progress;
      rocket.pos.y = rocket.start.y + (rocket.target.y - rocket.start.y) * rocket.progress;

      if (rocket.progress >= 1) {
        // Hit target
        playSound('explosion');
        state.cities.forEach(city => {
          if (!city.isDestroyed && Math.abs(city.pos.x - rocket.target.x) < 5) {
            city.isDestroyed = true;
          }
        });
        state.batteries.forEach(battery => {
          if (!battery.isDestroyed && Math.abs(battery.pos.x - rocket.target.x) < 5) {
            battery.isDestroyed = true;
          }
        });

        // Check Game Over
        if (state.batteries.every(b => b.isDestroyed)) {
          state.isGameOver = true;
          onGameEnd(state.score, false);
        }
        return false;
      }
      return true;
    });

    // Update Missiles
    state.missiles = state.missiles.filter(missile => {
      const dx = missile.target.x - missile.start.x;
      const dy = missile.target.y - missile.start.y;
      const totalDist = Math.sqrt(dx * dx + dy * dy);
      
      missile.progress += (missile.speed / totalDist) * 16;
      missile.pos.x = missile.start.x + dx * missile.progress;
      missile.pos.y = missile.start.y + dy * missile.progress;

      if (missile.progress >= 1) {
        playSound('explosion');
        state.explosions.push({
          id: Math.random().toString(36).substr(2, 9),
          pos: { ...missile.target },
          radius: 0,
          maxRadius: EXPLOSION_MAX_RADIUS,
          growthRate: EXPLOSION_GROWTH_RATE,
          isShrinking: false
        });
        return false;
      }
      return true;
    });

    // Update Explosions
    state.explosions = state.explosions.filter(explosion => {
      if (!explosion.isShrinking) {
        explosion.radius += explosion.growthRate;
        if (explosion.radius >= explosion.maxRadius) {
          explosion.isShrinking = true;
        }
      } else {
        explosion.radius -= explosion.growthRate * 0.5;
      }

      // Check collision with rockets
      state.rockets = state.rockets.filter(rocket => {
        const dx = rocket.pos.x - explosion.pos.x;
        const dy = rocket.pos.y - explosion.pos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < explosion.radius) {
          state.score += SCORE_PER_KILL;
          setUiScore(state.score);
          
          // Spawn Debris
          for (let i = 0; i < 8; i++) {
            state.debris.push({
              id: Math.random().toString(36).substr(2, 9),
              pos: { ...rocket.pos },
              vel: { 
                x: (Math.random() - 0.5) * 4, 
                y: (Math.random() - 0.5) * 4 
              },
              life: 1.0,
              color: COLORS.ROCKET,
              size: 1 + Math.random() * 2
            });
          }

          if (state.score >= WINNING_SCORE) {
            state.isWon = true;
            onGameEnd(state.score, true);
          }
          return false;
        }
        return true;
      });

      return explosion.radius > 0;
    });

    // Update Debris
    state.debris = state.debris.filter(d => {
      d.pos.x += d.vel.x;
      d.pos.y += d.vel.y;
      d.vel.y += 0.05; // Gravity
      d.life -= 0.02;
      return d.life > 0;
    });
  }, [onGameEnd, spawnRocket, playSound]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const state = stateRef.current;

    // Clear
    ctx.fillStyle = COLORS.BACKGROUND;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Draw Stars
    state.stars.forEach(star => {
      ctx.fillStyle = `rgba(255, 255, 255, ${star.opacity})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw Horizon Glow
    const horizonGlow = ctx.createLinearGradient(0, GAME_HEIGHT - 100, 0, GAME_HEIGHT - 30);
    horizonGlow.addColorStop(0, 'rgba(0, 0, 50, 0)');
    horizonGlow.addColorStop(1, 'rgba(0, 0, 100, 0.3)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, GAME_HEIGHT - 100, GAME_WIDTH, 70);

    // Draw Ground
    ctx.fillStyle = '#050515';
    ctx.fillRect(0, GAME_HEIGHT - 30, GAME_WIDTH, 30);

    // Draw Cities (Detailed)
    state.cities.forEach(city => {
      if (!city.isDestroyed) {
        ctx.fillStyle = COLORS.CITY;
        // Main building block
        ctx.fillRect(city.pos.x - 20, city.pos.y - 25, 40, 25);
        // Roof detail
        ctx.fillRect(city.pos.x - 10, city.pos.y - 35, 20, 10);
        // Windows
        ctx.fillStyle = '#fdfd96';
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 3; col++) {
            if (Math.random() > 0.1) {
              ctx.fillRect(city.pos.x - 15 + col * 12, city.pos.y - 20 + row * 6, 4, 3);
            }
          }
        }
      } else {
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath();
        ctx.moveTo(city.pos.x - 25, city.pos.y);
        ctx.lineTo(city.pos.x + 25, city.pos.y);
        ctx.lineTo(city.pos.x + 15, city.pos.y - 5);
        ctx.lineTo(city.pos.x - 15, city.pos.y - 5);
        ctx.closePath();
        ctx.fill();
      }
    });

    // Draw Batteries (Detailed)
    state.batteries.forEach(battery => {
      if (!battery.isDestroyed) {
        ctx.fillStyle = COLORS.BATTERY;
        // Base
        ctx.beginPath();
        ctx.moveTo(battery.pos.x - 25, battery.pos.y + 5);
        ctx.lineTo(battery.pos.x + 25, battery.pos.y + 5);
        ctx.lineTo(battery.pos.x + 15, battery.pos.y - 15);
        ctx.lineTo(battery.pos.x - 15, battery.pos.y - 15);
        ctx.closePath();
        ctx.fill();
        
        // Turret
        ctx.fillStyle = '#5A5A6A';
        ctx.beginPath();
        ctx.arc(battery.pos.x, battery.pos.y - 15, 12, Math.PI, 0);
        ctx.fill();

        // Barrel (pointing towards mouse or just up)
        ctx.strokeStyle = '#5A5A6A';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(battery.pos.x, battery.pos.y - 20);
        ctx.lineTo(battery.pos.x, battery.pos.y - 35);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(battery.pos.x - 20, battery.pos.y - 5, 40, 5);
      }
    });

    // Draw Rockets (Diverse Shapes)
    state.rockets.forEach(rocket => {
      // Rocket trail
      const trail = ctx.createLinearGradient(rocket.start.x, rocket.start.y, rocket.pos.x, rocket.pos.y);
      trail.addColorStop(0, 'rgba(255, 255, 255, 0)');
      trail.addColorStop(1, `${rocket.color}66`);
      ctx.strokeStyle = trail;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rocket.start.x, rocket.start.y);
      ctx.lineTo(rocket.pos.x, rocket.pos.y);
      ctx.stroke();
      
      const angle = Math.atan2(rocket.target.y - rocket.start.y, rocket.target.x - rocket.start.x);
      ctx.save();
      ctx.translate(rocket.pos.x, rocket.pos.y);
      ctx.rotate(angle);
      
      ctx.fillStyle = rocket.color;
      ctx.shadowBlur = 10;
      ctx.shadowColor = rocket.color;

      if (rocket.shape === 'cylinder') {
        // Body
        ctx.fillStyle = '#888';
        ctx.fillRect(-8, -3, 16, 6);
        // Nose cone
        ctx.fillStyle = rocket.color;
        ctx.beginPath();
        ctx.moveTo(8, -3);
        ctx.lineTo(14, 0);
        ctx.lineTo(8, 3);
        ctx.closePath();
        ctx.fill();
        // Fins
        ctx.fillStyle = '#444';
        ctx.fillRect(-8, -5, 4, 2);
        ctx.fillRect(-8, 3, 4, 2);
      } else if (rocket.shape === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-8, -6);
        ctx.lineTo(-8, 6);
        ctx.closePath();
        ctx.fill();
        // Engine
        ctx.fillStyle = '#FFF';
        ctx.fillRect(-10, -2, 2, 4);
      } else if (rocket.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(0, -5);
        ctx.lineTo(-10, 0);
        ctx.lineTo(0, 5);
        ctx.closePath();
        ctx.fill();
        // Core
        ctx.fillStyle = '#FFF';
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      
      // Engine glow
      ctx.fillStyle = '#FF4400';
      ctx.beginPath();
      ctx.arc(-8, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
      ctx.shadowBlur = 0;
    });

    // Draw Missiles
    state.missiles.forEach(missile => {
      ctx.strokeStyle = COLORS.MISSILE;
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(missile.start.x, missile.start.y);
      ctx.lineTo(missile.pos.x, missile.pos.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Crosshair at target
      ctx.strokeStyle = COLORS.CROSSHAIR;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(missile.target.x - 8, missile.target.y - 8);
      ctx.lineTo(missile.target.x + 8, missile.target.y + 8);
      ctx.moveTo(missile.target.x + 8, missile.target.y - 8);
      ctx.lineTo(missile.target.x - 8, missile.target.y + 8);
      ctx.stroke();
    });

    // Draw Explosions (Enhanced & Dazzling)
    state.explosions.forEach(explosion => {
      const gradient = ctx.createRadialGradient(
        explosion.pos.x, explosion.pos.y, 0,
        explosion.pos.x, explosion.pos.y, explosion.radius
      );
      gradient.addColorStop(0, '#FFFFFF');
      gradient.addColorStop(0.1, '#FFFFAA');
      gradient.addColorStop(0.3, COLORS.EXPLOSION[1]);
      gradient.addColorStop(0.6, COLORS.EXPLOSION[2]);
      gradient.addColorStop(1, 'rgba(139, 0, 0, 0)');
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(explosion.pos.x, explosion.pos.y, explosion.radius, 0, Math.PI * 2);
      ctx.fill();

      // Dazzling Sparkles
      if (!explosion.isShrinking) {
        for (let i = 0; i < 5; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.random() * explosion.radius;
          const sx = explosion.pos.x + Math.cos(angle) * dist;
          const sy = explosion.pos.y + Math.sin(angle) * dist;
          ctx.fillStyle = '#FFF';
          ctx.fillRect(sx, sy, 2, 2);
        }
      }

      // Inner flash
      if (!explosion.isShrinking) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(explosion.pos.x, explosion.pos.y, explosion.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Draw Debris
    state.debris.forEach(d => {
      ctx.fillStyle = d.color;
      ctx.globalAlpha = d.life;
      ctx.fillRect(d.pos.x, d.pos.y, d.size, d.size);
    });
    ctx.globalAlpha = 1.0;

    state.frameId = requestAnimationFrame((t) => {
      update(t);
      draw();
    });
  }, [update]);


  useEffect(() => {
    stateRef.current.frameId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(stateRef.current.frameId);
  }, [draw]);

  return (
    <div ref={containerRef} className="w-full h-full relative cursor-crosshair touch-none">
      <canvas 
        ref={canvasRef}
        onMouseDown={fireMissile}
        onTouchStart={fireMissile}
        className="block w-full h-full"
      />
      
      {/* HUD Overlay */}
      <div className="absolute top-4 left-4 right-4 flex justify-between pointer-events-none">
        <div className="bg-black/50 backdrop-blur-sm border border-white/10 px-4 py-2 rounded-lg">
          <div className="text-[10px] text-neutral-400 uppercase tracking-widest font-bold">Score</div>
          <div className="text-2xl font-mono font-bold text-emerald-500">{uiScore.toString().padStart(4, '0')}</div>
        </div>
      </div>

      {/* Target Indicator */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-emerald-500/10 border border-emerald-500/20 px-4 py-1 rounded-full pointer-events-none">
        <div className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest">Goal: {WINNING_SCORE}</div>
      </div>
    </div>
  );
};

export default GameCanvas;
