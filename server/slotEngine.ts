import crypto from 'node:crypto';
import { PAYLINES_3X3, PAYLINES_5X3, PAYLINES_5X4 } from '../src/shared/gamesCatalog.ts';
import type {
  BonusResult,
  CascadeStep,
  GameMechanicType,
  JackpotTierDef,
  PaylineWin,
  ScatterWin,
  SlotGameConfig,
  SlotSymbol,
} from '../src/shared/types.ts';

function pickWeightedSymbol(symbols: SlotSymbol[], totalWeight: number): SlotSymbol {
  const roll = crypto.randomInt(0, totalWeight);
  let cursor = 0;
  for (const sym of symbols) {
    cursor += sym.weight;
    if (roll < cursor) return sym;
  }
  return symbols[symbols.length - 1];
}

function generateGrid(cols: number, rows: number, symbols: SlotSymbol[], totalWeight: number): string[][] {
  const grid: string[][] = [];
  for (let c = 0; c < cols; c += 1) {
    const col: string[] = [];
    for (let r = 0; r < rows; r += 1) {
      col.push(pickWeightedSymbol(symbols, totalWeight).id);
    }
    grid.push(col);
  }
  return grid;
}

export interface EvaluatedSpin {
  cols: number;
  rows: number;
  mechanic: GameMechanicType;
  grid: string[][];
  winningLines: PaylineWin[];
  scatterWin: ScatterWin | null;
  cascadeSteps: CascadeStep[];
  expandedReels: number[];
  wildOverlayPositions: Array<{ reel: number; row: number }>;
  multiplierApplied: number;
  freeSpinsAwarded: number;
  jackpotHit: JackpotTierDef | null;
  bonusResult: BonusResult | null;
  bonusLabel?: string;
  totalWin: number;
  winTier: 'loss' | 'win' | 'big' | 'mega' | 'jackpot';
}

function classifyTier(totalWin: number, bet: number, jackpotHit: JackpotTierDef | null): EvaluatedSpin['winTier'] {
  if (jackpotHit) return 'jackpot';
  if (totalWin <= 0) return 'loss';
  const mult = bet > 0 ? totalWin / bet : 0;
  if (mult >= 25) return 'jackpot';
  if (mult >= 10) return 'mega';
  if (mult >= 3) return 'big';
  return 'win';
}

function rollJackpot(game: SlotGameConfig, bet: number): { hit: JackpotTierDef | null; payout: number } {
  if (!game.hasJackpot || !game.jackpotTiers || game.jackpotTiers.length === 0) {
    return { hit: null, payout: 0 };
  }
  const r = crypto.randomInt(0, 10000);
  if (r < 1) {
    const hit = game.jackpotTiers.find((t) => t.id === 'grand') ?? game.jackpotTiers[game.jackpotTiers.length - 1];
    return { hit, payout: Math.round(bet * hit.multiplier) };
  }
  if (r < 4) {
    const hit = game.jackpotTiers.find((t) => t.id === 'major') ?? game.jackpotTiers[0];
    return { hit, payout: Math.round(bet * hit.multiplier) };
  }
  if (r < 12) {
    const hit = game.jackpotTiers.find((t) => t.id === 'minor') ?? game.jackpotTiers[0];
    return { hit, payout: Math.round(bet * hit.multiplier) };
  }
  if (r < 32) {
    const hit = game.jackpotTiers.find((t) => t.id === 'mini') ?? game.jackpotTiers[0];
    return { hit, payout: Math.round(bet * hit.multiplier) };
  }
  return { hit: null, payout: 0 };
}

function runClassic3x3(game: SlotGameConfig, bet: number): EvaluatedSpin {
  const symbols = game.symbols;
  const symbolMap = new Map(symbols.map((s) => [s.id, s]));
  const totalWeight = symbols.reduce((sum, s) => sum + s.weight, 0);
  const wildSymbol = symbols.find((s) => s.role === 'wild');

  const grid = generateGrid(3, 3, symbols, totalWeight);
  const lineBet = bet / 5;
  const winningLines: PaylineWin[] = [];

  for (let lineIdx = 0; lineIdx < PAYLINES_3X3.length; lineIdx += 1) {
    const pattern = PAYLINES_3X3[lineIdx];
    const lineIds = pattern.map((row, reel) => grid[reel][row]);
    let targetSym: SlotSymbol | undefined;
    for (const symId of lineIds) {
      const s = symbolMap.get(symId);
      if (s && s.role !== 'wild') {
        targetSym = s;
        break;
      }
    }
    if (!targetSym && wildSymbol) {
      targetSym = wildSymbol;
    }
    if (!targetSym) continue;
    const allMatch = lineIds.every((id) => {
      const s = symbolMap.get(id);
      return s && (s.id === targetSym!.id || s.role === 'wild');
    });
    if (allMatch) {
      const multBoost = game.bonusFeature === 'mechanical-bells' ? 3.1 : 1.7;
      const payout = Math.round(lineBet * targetSym.payouts[3] * multBoost);
      if (payout > 0) {
        winningLines.push({
          lineIndex: lineIdx,
          symbolId: targetSym.id,
          symbolLabel: targetSym.label,
          count: 3,
          payout,
          positions: pattern.map((row, reel) => ({ reel, row })),
        });
      }
    }
  }

  let totalWin = winningLines.reduce((sum, l) => sum + l.payout, 0);
  let multiplierApplied = 1;
  let bonusResult: BonusResult | null = null;
  let bonusLabel: string | undefined;

  if (game.bonusFeature === 'inferno-wheel' && totalWin > 0 && crypto.randomInt(0, 100) < 22) {
    const segments = game.wheelMultipliers ?? [2, 3, 5, 2, 10, 3, 4, 8];
    const winningIndex = crypto.randomInt(0, segments.length);
    const mult = segments[winningIndex];
    multiplierApplied = mult;
    const boostedWin = Math.round(totalWin * mult);
    bonusResult = {
      type: 'wheel',
      segments,
      winningIndex,
      multiplier: mult,
      payout: boostedWin - totalWin,
    };
    totalWin = boostedWin;
    bonusLabel = `Ateş Çarpan Çarkı: ${mult}×`;
  } else if (game.bonusFeature === 'mechanical-bells') {
    const bellLine = winningLines.find((w) => w.symbolId.includes('bell'));
    if (bellLine) {
      const extra = Math.round(bet * 4);
      totalWin += extra;
      bonusLabel = `Altın Çan Bonusu: +${extra} TL`;
    }
  }

  return {
    cols: 3,
    rows: 3,
    mechanic: 'classic-3x3',
    grid,
    winningLines,
    scatterWin: null,
    cascadeSteps: [],
    expandedReels: [],
    wildOverlayPositions: [],
    multiplierApplied,
    freeSpinsAwarded: 0,
    jackpotHit: null,
    bonusResult,
    bonusLabel,
    totalWin,
    winTier: classifyTier(totalWin, bet, null),
  };
}

function runClusterCascade(game: SlotGameConfig, bet: number): EvaluatedSpin {
  const { cols, rows } = game.grid; // 7x7
  const symbols = game.symbols;
  const symbolMap = new Map(symbols.map((s) => [s.id, s]));
  const totalWeight = symbols.reduce((sum, s) => sum + s.weight, 0);

  let workingGrid = generateGrid(cols, rows, symbols, totalWeight);
  const cascadeSteps: CascadeStep[] = [];
  let totalWin = 0;
  let lastMultiplier = 1;
  let scatterWin: ScatterWin | null = null;
  let bonusLabel: string | undefined;

  for (let step = 0; step < 6; step += 1) {
    const visited = Array.from({ length: cols }, () => Array<boolean>(rows).fill(false));
    const winningSet = new Set<string>();
    const cellMultipliers: Array<{ reel: number; row: number; value: number }> = [];
    let stepRawWin = 0;

    for (let c = 0; c < cols; c += 1) {
      for (let r = 0; r < rows; r += 1) {
        if (visited[c][r]) continue;
        const symId = workingGrid[c][r];
        const sym = symbolMap.get(symId);
        if (!sym || sym.role === 'scatter') {
          visited[c][r] = true;
          continue;
        }
        // BFS flood-fill for orthogonally connected identical symbols
        const cluster: Array<{ reel: number; row: number }> = [];
        const queue: Array<{ reel: number; row: number }> = [{ reel: c, row: r }];
        visited[c][r] = true;
        while (queue.length > 0) {
          const curr = queue.shift()!;
          cluster.push(curr);
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ];
          for (const [dc, dr] of dirs) {
            const nc = curr.reel + dc;
            const nr = curr.row + dr;
            if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && !visited[nc][nr]) {
              if (workingGrid[nc][nr] === symId) {
                visited[nc][nr] = true;
                queue.push({ reel: nc, row: nr });
              }
            }
          }
        }
        if (cluster.length >= 5) {
          cluster.forEach((p) => winningSet.add(`${p.reel}:${p.row}`));
          const scale = cluster.length >= 12 ? 1.55 : cluster.length >= 9 ? 0.9 : cluster.length >= 7 ? 0.48 : 0.24;
          stepRawWin += bet * (sym.payouts[3] / 10) * scale;
        }
      }
    }

    // Check scatter stars on first cascade step
    if (step === 0) {
      const scatSym = symbols.find((s) => s.role === 'scatter');
      if (scatSym) {
        const sPos: Array<{ reel: number; row: number }> = [];
        for (let c = 0; c < cols; c += 1) {
          for (let r = 0; r < rows; r += 1) {
            if (workingGrid[c][r] === scatSym.id) sPos.push({ reel: c, row: r });
          }
        }
        if (sPos.length >= 4) {
          const scPay = Math.round(bet * Math.min(5, sPos.length * 0.55));
          scatterWin = {
            symbolId: scatSym.id,
            symbolLabel: scatSym.label,
            count: sPos.length,
            payout: scPay,
            positions: sPos,
          };
          totalWin += scPay;
        }
      }
    }

    const winningPositions = Array.from(winningSet).map((key) => {
      const [reel, row] = key.split(':').map(Number);
      return { reel, row };
    });

    if (winningPositions.length === 0) {
      break;
    }

    let stepMult = 1;
    if (game.bonusFeature === 'cluster-multipliers') {
      // Fruit Party random multipliers on cluster cells
      for (const pos of winningPositions) {
        if (crypto.randomInt(0, 100) < 10) {
          const multChoice = [2, 2, 3, 4, 5, 8][crypto.randomInt(0, 6)];
          cellMultipliers.push({ reel: pos.reel, row: pos.row, value: multChoice });
          stepMult = Math.min(8, stepMult + multChoice - 1);
        }
      }
      if (stepMult > 1) bonusLabel = `Meyve Çarpanı: ${stepMult}×`;
    } else {
      // Magic Gems progressive arcane spell multiplier
      stepMult = [1, 1.5, 2, 3, 4, 5][Math.min(step, 5)];
      if (stepMult > 1) bonusLabel = `Büyü Sayacı: ${stepMult}×`;
    }

    lastMultiplier = Math.max(lastMultiplier, stepMult);
    const stepWin = Math.max(1, Math.round(stepRawWin * stepMult));
    totalWin += stepWin;

    cascadeSteps.push({
      grid: workingGrid.map((col) => [...col]),
      winningPositions,
      stepWin,
      multiplier: stepMult,
      cellMultipliers: cellMultipliers.length > 0 ? cellMultipliers : undefined,
    });

    // Drop remaining cells & refill from top
    const nextGrid: string[][] = Array.from({ length: cols }, () => []);
    for (let c = 0; c < cols; c += 1) {
      const survivors: string[] = [];
      for (let r = rows - 1; r >= 0; r -= 1) {
        if (!winningSet.has(`${c}:${r}`)) {
          survivors.push(workingGrid[c][r]);
        }
      }
      const missing = rows - survivors.length;
      const fresh: string[] = [];
      for (let i = 0; i < missing; i += 1) {
        fresh.push(pickWeightedSymbol(symbols, totalWeight).id);
      }
      nextGrid[c] = [...fresh, ...survivors.reverse()];
    }
    workingGrid = nextGrid;
  }

  return {
    cols,
    rows,
    mechanic: 'cluster-cascade',
    grid: workingGrid,
    winningLines: [],
    scatterWin,
    cascadeSteps,
    expandedReels: [],
    wildOverlayPositions: [],
    multiplierApplied: lastMultiplier,
    freeSpinsAwarded: 0,
    jackpotHit: null,
    bonusResult: null,
    bonusLabel,
    totalWin,
    winTier: classifyTier(totalWin, bet, null),
  };
}

function runWaysCascade(game: SlotGameConfig, bet: number): EvaluatedSpin {
  const { cols, rows } = game.grid; // 6x4
  const symbols = game.symbols;
  const symbolMap = new Map(symbols.map((s) => [s.id, s]));
  const totalWeight = symbols.reduce((sum, s) => sum + s.weight, 0);
  const wildSymbol = symbols.find((s) => s.role === 'wild');
  const scatterSymbol = symbols.find((s) => s.role === 'scatter');

  let workingGrid = generateGrid(cols, rows, symbols, totalWeight);
  const expandedReels: number[] = [];
  const wildOverlayPositions: Array<{ reel: number; row: number }> = [];
  const cascadeSteps: CascadeStep[] = [];
  let totalWin = 0;
  let lastMultiplier = 1;
  let freeSpinsAwarded = 0;
  let scatterWin: ScatterWin | null = null;
  let bonusLabel: string | undefined;

  // Optional wild feature BEFORE evaluation
  if (wildSymbol && (game.bonusFeature === 'stampede-expanding' || game.bonusFeature === 'safari-roar-wilds')) {
    if (crypto.randomInt(0, 100) < 12) {
      const targetReel = crypto.randomInt(1, Math.max(2, cols - 1));
      expandedReels.push(targetReel);
      for (let r = 0; r < rows; r += 1) {
        workingGrid[targetReel][r] = wildSymbol.id;
      }
      bonusLabel = game.bonusFeature === 'stampede-expanding' ? 'Bufalo Genişleyen Wild!' : 'Aslan Kükremesi Wild!';
    }
  } else if (wildSymbol && game.bonusFeature === 'warp-freespins' && crypto.randomInt(0, 100) < 15) {
    const count = crypto.randomInt(1, 3);
    for (let i = 0; i < count; i += 1) {
      const c = crypto.randomInt(0, cols);
      const r = crypto.randomInt(0, rows);
      workingGrid[c][r] = wildSymbol.id;
      wildOverlayPositions.push({ reel: c, row: r });
    }
    bonusLabel = `Meteor Wild (${wildOverlayPositions.length}×)`;
  }

  // Cascade avalanche loop (up to 4 steps)
  for (let step = 0; step < 4; step += 1) {
    const winningSet = new Set<string>();
    let stepRawWin = 0;

    // Ways-to-win left-to-right on every non-scatter symbol present in column 0
    const starterIds = new Set(workingGrid[0]);
    for (const symId of starterIds) {
      const sym = symbolMap.get(symId);
      if (!sym || sym.role === 'scatter') continue;
      const reelHits: number[][] = [];
      for (let c = 0; c < cols; c += 1) {
        const hitRows: number[] = [];
        for (let r = 0; r < rows; r += 1) {
          const cellSym = symbolMap.get(workingGrid[c][r]);
          if (cellSym && (cellSym.id === sym.id || cellSym.role === 'wild')) {
            hitRows.push(r);
          }
        }
        if (hitRows.length > 0) {
          reelHits.push(hitRows);
        } else {
          break;
        }
      }
      if (reelHits.length >= 3) {
        const ways = reelHits.reduce((prod, arr) => prod * arr.length, 1);
        const key = Math.min(5, reelHits.length) as 3 | 4 | 5;
        const pay = bet * (sym.payouts[key] / 118) * Math.min(ways, 8);
        stepRawWin += pay;
        reelHits.forEach((rowsList, cIdx) => {
          rowsList.forEach((rIdx) => winningSet.add(`${cIdx}:${rIdx}`));
        });
      }
    }

    if (step === 0 && scatterSymbol) {
      const sPos: Array<{ reel: number; row: number }> = [];
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          if (workingGrid[c][r] === scatterSymbol.id) sPos.push({ reel: c, row: r });
        }
      }
      if (sPos.length >= 3) {
        const capped = Math.min(5, sPos.length) as 3 | 4 | 5;
        const scPay = Math.round(bet * (scatterSymbol.payouts[capped] / 12));
        scatterWin = {
          symbolId: scatterSymbol.id,
          symbolLabel: scatterSymbol.label,
          count: sPos.length,
          payout: scPay,
          positions: sPos,
        };
        totalWin += scPay;
        if (sPos.length >= 4 && (game.bonusFeature === 'stampede-expanding' || game.bonusFeature === 'warp-freespins')) {
          freeSpinsAwarded = 5;
          bonusLabel = `${bonusLabel ? `${bonusLabel} · ` : ''}+5 Ücretsiz Dönüş!`;
        }
      }
    }

    const winningPositions = Array.from(winningSet).map((key) => {
      const [reel, row] = key.split(':').map(Number);
      return { reel, row };
    });

    if (winningPositions.length === 0) break;

    const mult = [1, 1.5, 2, 3][Math.min(step, 3)];
    lastMultiplier = mult;
    const stepWin = Math.max(1, Math.round(stepRawWin * mult));
    totalWin += stepWin;

    cascadeSteps.push({
      grid: workingGrid.map((col) => [...col]),
      winningPositions,
      stepWin,
      multiplier: mult,
    });

    // Drop cascade
    const nextGrid: string[][] = Array.from({ length: cols }, () => []);
    for (let c = 0; c < cols; c += 1) {
      const survivors: string[] = [];
      for (let r = rows - 1; r >= 0; r -= 1) {
        if (!winningSet.has(`${c}:${r}`)) {
          survivors.push(workingGrid[c][r]);
        }
      }
      const missing = rows - survivors.length;
      const fresh: string[] = [];
      for (let i = 0; i < missing; i += 1) {
        fresh.push(pickWeightedSymbol(symbols, totalWeight).id);
      }
      nextGrid[c] = [...fresh, ...survivors.reverse()];
    }
    workingGrid = nextGrid;
  }

  return {
    cols,
    rows,
    mechanic: 'ways-cascade',
    grid: workingGrid,
    winningLines: [],
    scatterWin,
    cascadeSteps,
    expandedReels,
    wildOverlayPositions,
    multiplierApplied: lastMultiplier,
    freeSpinsAwarded,
    jackpotHit: null,
    bonusResult: null,
    bonusLabel,
    totalWin,
    winTier: classifyTier(totalWin, bet, null),
  };
}

function runPaylinesGame(game: SlotGameConfig, bet: number): EvaluatedSpin {
  const { cols, rows } = game.grid;
  const symbols = game.symbols;
  const symbolMap = new Map(symbols.map((s) => [s.id, s]));
  const totalWeight = symbols.reduce((sum, s) => sum + s.weight, 0);
  const wildSymbol = symbols.find((s) => s.role === 'wild');
  const scatterSymbol = symbols.find((s) => s.role === 'scatter' || s.role === 'bonus');

  const grid = generateGrid(cols, rows, symbols, totalWeight);
  const expandedReels: number[] = [];
  const wildOverlayPositions: Array<{ reel: number; row: number }> = [];
  let bonusLabel: string | undefined;
  let multiplierApplied = 1;
  let freeSpinsAwarded = 0;
  let bonusResult: BonusResult | null = null;

  // Special wild mechanics per game
  if (wildSymbol && (game.bonusFeature === 'expanding-wild-freespins' || game.bonusFeature === 'baron-mega-wheel')) {
    // Expand at most one qualifying wild reel with balanced probability
    const wildReels: number[] = [];
    for (let c = 1; c < cols - 1; c += 1) {
      if (grid[c].some((id) => id === wildSymbol.id)) wildReels.push(c);
    }
    if (wildReels.length > 0 && crypto.randomInt(0, 100) < (game.bonusFeature === 'baron-mega-wheel' ? 36 : 45)) {
      const pickReel = wildReels[crypto.randomInt(0, wildReels.length)];
      expandedReels.push(pickReel);
      for (let r = 0; r < rows; r += 1) {
        grid[pickReel][r] = wildSymbol.id;
      }
      bonusLabel = 'Genişleyen Wild Makarası!';
    }
  } else if (wildSymbol && (game.bonusFeature === 'dragon-fire-wilds' || game.bonusFeature === 'neon-laser-wilds')) {
    if (crypto.randomInt(0, 100) < 18) {
      const drops = crypto.randomInt(1, 3);
      for (let i = 0; i < drops; i += 1) {
        const c = crypto.randomInt(0, cols);
        const r = crypto.randomInt(0, rows);
        grid[c][r] = wildSymbol.id;
        wildOverlayPositions.push({ reel: c, row: r });
      }
      bonusLabel =
        game.bonusFeature === 'dragon-fire-wilds'
          ? `Ejderha Ateşi Wild (${wildOverlayPositions.length}×)`
          : `Neon Lazer Wild (${wildOverlayPositions.length}×)`;
    }
  }

  const lineDefs = rows === 4 ? PAYLINES_5X4 : PAYLINES_5X3.slice(0, game.paylinesCount || 10);
  const lineDivisor =
    game.id === 'baron-mega-spin'
      ? 16
      : game.id === 'golden-pharaoh'
        ? 3.8
        : game.id === 'royal-777'
          ? 5.2
          : game.id === 'lucky-tiger'
            ? 5.5
            : game.id === 'mega-fortune'
              ? 10.5
              : game.id === 'pirate-treasure'
                ? 9.2
                : game.id === 'diamond-jackpot'
                  ? 8.2
                  : rows === 4
                    ? 7.2
                    : 3.6;
  const lineBet = bet / lineDivisor;
  const winningLines: PaylineWin[] = [];

  for (let lineIdx = 0; lineIdx < lineDefs.length; lineIdx += 1) {
    const pattern = lineDefs[lineIdx];
    const lineIds = pattern.map((row, reel) => grid[reel][row]);

    let targetSym: SlotSymbol | undefined;
    for (const symId of lineIds) {
      const s = symbolMap.get(symId);
      if (!s) continue;
      if (s.role === 'scatter' || s.role === 'bonus') {
        targetSym = undefined;
        break;
      }
      if (s.role !== 'wild') {
        targetSym = s;
        break;
      }
    }

    if (!targetSym && wildSymbol && lineIds[0] === wildSymbol.id) {
      let wildCount = 0;
      for (const symId of lineIds) {
        if (symId === wildSymbol.id) wildCount += 1;
        else break;
      }
      if (wildCount >= 3) {
        const key = wildCount as 3 | 4 | 5;
        const payout = Math.round(lineBet * wildSymbol.payouts[key]);
        if (payout > 0) {
          winningLines.push({
            lineIndex: lineIdx,
            symbolId: wildSymbol.id,
            symbolLabel: wildSymbol.label,
            count: wildCount,
            payout,
            positions: pattern.slice(0, wildCount).map((row, reel) => ({ reel, row })),
          });
        }
      }
      continue;
    }

    if (!targetSym) continue;

    let matchCount = 0;
    let usedWild = false;
    for (const symId of lineIds) {
      const s = symbolMap.get(symId);
      if (!s) break;
      if (s.id === targetSym.id || s.role === 'wild') {
        if (s.role === 'wild') usedWild = true;
        matchCount += 1;
      } else {
        break;
      }
    }

    if (matchCount >= 3) {
      const key = matchCount as 3 | 4 | 5;
      let linePay = lineBet * targetSym.payouts[key];
      if (usedWild && game.bonusFeature === 'wild-streak') {
        linePay *= 1.5;
      }
      const payout = Math.round(linePay);
      if (payout > 0) {
        winningLines.push({
          lineIndex: lineIdx,
          symbolId: targetSym.id,
          symbolLabel: targetSym.label,
          count: matchCount,
          payout,
          positions: pattern.slice(0, matchCount).map((row, reel) => ({ reel, row })),
        });
      }
    }
  }

  let linesTotal = winningLines.reduce((sum, w) => sum + w.payout, 0);

  // Tiger & Royal multiplier features
  if (
    linesTotal > 0 &&
    (game.bonusFeature === 'multiplier-respin' || game.bonusFeature === 'royal-multiplier') &&
    crypto.randomInt(0, 100) < 28
  ) {
    multiplierApplied = [2, 3, 5][crypto.randomInt(0, 3)];
    linesTotal = Math.round(linesTotal * multiplierApplied);
    bonusLabel = `${game.bonusFeature === 'multiplier-respin' ? 'Kaplan Çarpanı' : 'Saray Çarpanı'}: ${multiplierApplied}×`;
  }

  // Scatter / Bonus triggers
  let scatterWin: ScatterWin | null = null;
  if (scatterSymbol) {
    const positions: Array<{ reel: number; row: number }> = [];
    for (let reel = 0; reel < cols; reel += 1) {
      for (let row = 0; row < rows; row += 1) {
        if (grid[reel][row] === scatterSymbol.id) {
          positions.push({ reel, row });
        }
      }
    }
    if (positions.length >= 3) {
      const capped = Math.min(positions.length, 5) as 3 | 4 | 5;
      const scPay = Math.round(bet * (scatterSymbol.payouts[capped] / 3));
      scatterWin = {
        symbolId: scatterSymbol.id,
        symbolLabel: scatterSymbol.label,
        count: positions.length,
        payout: scPay,
        positions,
      };
      if (game.bonusFeature === 'book-freespins') {
        freeSpinsAwarded = 6;
        bonusLabel = '+6 Antik Kitap Ücretsiz Dönüş!';
      } else if (game.bonusFeature === 'expanding-wild-freespins' || game.bonusFeature === 'neon-laser-wilds') {
        freeSpinsAwarded = 5;
        bonusLabel = '+5 Ücretsiz Dönüş Kazanıldı!';
      }
    }

    // Trigger interactive Wheel Bonus (Mega Fortune / Baron Mega Spin)
    if (
      (game.bonusFeature === 'bonus-wheel' || game.bonusFeature === 'baron-mega-wheel') &&
      (positions.length >= 4 || crypto.randomInt(0, 1000) < 25)
    ) {
      const segments = [2, 3, 4, 5, 6, 8, 10, 15];
      const winningIndex = crypto.randomInt(0, segments.length);
      const mult = segments[winningIndex];
      const wheelPay = Math.round(bet * mult);
      bonusResult = {
        type: 'wheel',
        segments,
        winningIndex,
        multiplier: mult,
        payout: wheelPay,
      };
      bonusLabel = `${game.bonusFeature === 'baron-mega-wheel' ? 'Baron Mega Çark' : 'Bonus Çarkı'}: ${mult}×`;
    }

    // Trigger interactive Treasure Chest Pick Bonus (Pirate Treasure)
    if (
      game.bonusFeature === 'treasure-pick' &&
      (positions.length >= 4 || crypto.randomInt(0, 1000) < 38)
    ) {
      const chests = [
        [2, 5, 3],
        [3, 8, 4],
        [4, 2, 10],
        [6, 3, 5],
      ][crypto.randomInt(0, 4)];
      const winningIndex = crypto.randomInt(0, 3);
      const mult = chests[winningIndex];
      const pickPay = Math.round(bet * mult);
      bonusResult = {
        type: 'pick',
        chests,
        winningIndex,
        multiplier: mult,
        payout: pickPay,
      };
      bonusLabel = `Hazine Sandığı Bonusu: ${mult}×`;
    }
  }

  // Jackpot tier evaluation
  const { hit: jackpotHit, payout: jackpotPay } = rollJackpot(game, bet);
  if (jackpotHit) {
    bonusLabel = `${jackpotHit.label} JACKPOT! (+${jackpotPay.toLocaleString('tr-TR')})`;
  }

  const totalWin =
    linesTotal +
    (scatterWin?.payout ?? 0) +
    (bonusResult?.payout ?? 0) +
    jackpotPay;

  return {
    cols,
    rows,
    mechanic: 'paylines',
    grid,
    winningLines,
    scatterWin,
    cascadeSteps: [],
    expandedReels,
    wildOverlayPositions,
    multiplierApplied,
    freeSpinsAwarded,
    jackpotHit,
    bonusResult,
    bonusLabel,
    totalWin,
    winTier: classifyTier(totalWin, bet, jackpotHit),
  };
}

export function runSlotSpin(game: SlotGameConfig, bet: number): EvaluatedSpin {
  switch (game.mechanic) {
    case 'classic-3x3':
      return runClassic3x3(game, bet);
    case 'cluster-cascade':
      return runClusterCascade(game, bet);
    case 'ways-cascade':
      return runWaysCascade(game, bet);
    case 'paylines':
    default:
      return runPaylinesGame(game, bet);
  }
}
