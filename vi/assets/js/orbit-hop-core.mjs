const INNER = 132;
const OUTER = 190;
const STEP = .88;
export const SHIELD_STREAK = 4;

const INTRO = ['O', 'I', 'O!', 'I', '!', 'O'];
const SECTIONS = [
    [['O', 'I', 'O!', 'I'], ['I', 'I', 'O!', 'O'], ['O', '!', 'O', 'I!']],
    [['I!', 'O', 'I!', 'O'], ['O!', 'I', 'I!', 'O!'], ['!', 'I!', 'O!', 'O']],
    [['O!', 'I!', 'O!', 'I!'], ['O', 'O!', 'I!', 'O!'], ['I!', '!', 'O!', 'I!']],
];

export function speedAt(angle) {
    return Math.min(2.1, .78 + angle * .022);
}

export function makeCourse(random = Math.random) {
    return { random, index: 0, t: 0, pattern: [], mirrored: false, previous: -1 };
}

export function nextWave(course) {
    const index = course.index++;
    let token;
    let mirrored = false;
    if (index < INTRO.length) {
        token = INTRO[index];
    } else {
        if (!course.pattern.length) {
            const pool = SECTIONS[index < 18 ? 0 : index < 34 ? 1 : 2];
            let option = Math.floor(course.random() * pool.length);
            if (option === course.previous) option = (option + 1) % pool.length;
            course.previous = option;
            course.pattern = [...pool[option]];
            course.mirrored = course.random() < .5;
        }
        token = course.pattern.shift();
        mirrored = course.mirrored;
    }
    course.t += index === 0 ? .64 : index < 18 ? STEP : .78;
    const lane = (token[0] === 'I') !== mirrored ? INNER : OUTER;
    if (token === '!') return [{t:course.t, r:lane, danger:true}];
    const results = [{t:course.t, r:lane, danger:false}];
    if (token.endsWith('!')) results.push({t:course.t, r:INNER + OUTER - lane, danger:true});
    return results;
}

export function collectStar(run) {
    run.combo++;
    const mult = Math.min(5, run.combo);
    run.pts += mult;
    const charged = !run.shield && run.combo >= SHIELD_STREAK;
    if (charged) run.shield = true;
    return { mult, charged };
}

export function missStar(run) {
    const lost = run.combo > 0;
    run.combo = 0;
    return lost;
}

export function hitSpike(run) {
    if (!run.shield) return 'over';
    run.shield = false;
    run.combo = 0;
    return 'blocked';
}

export const DAILY_WAVES = 20;
const VIETNAM_OFFSET = 7 * 60 * 60 * 1000;

export function dailyKey(epoch = Date.now()) {
    return new Date(epoch + VIETNAM_OFFSET).toISOString().slice(0, 10);
}

export function makeDailyCourse(key) {
    let state = 0x811c9dc5;
    for (const ch of 'orbit-daily-v1:' + key) {
        state = Math.imul(state ^ ch.charCodeAt(0), 0x01000193) >>> 0;
    }
    // Separate seed stream so visuals, audio, and missed stars cannot change the layout.
    const random = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 0x100000000;
    };
    const course = makeCourse(random);
    return Array.from({length:DAILY_WAVES}, () => nextWave(course));
}

export function dailyProgress(waves, angle) {
    return waves.filter(wave => wave[0].t + .19 <= angle).length;
}

export function readDailyRecord(storage, key) {
    try {
        const record = JSON.parse(storage.getItem('orbit-daily-v1:' + key));
        if (record && Number.isSafeInteger(record.best) && record.best >= 0)
            return {best:record.best, cleared:record.cleared === true};
    } catch {}
    return {best:0, cleared:false};
}

export function saveDailyRecord(storage, key, score, cleared) {
    const old = readDailyRecord(storage, key);
    const record = {best:Math.max(old.best, score), cleared:old.cleared || cleared};
    try { storage.setItem('orbit-daily-v1:' + key, JSON.stringify(record)); } catch {}
    return record;
}

const ORIGINAL_LEVEL_COUNT = 4;
const FINALE_SAVE_KEY = 'orbit-finale-clear-v1';
const LEVEL_GAPS = [.92,.86,.84,.78,.78];
const LEVEL_START_SPEEDS = [.78,.95,1.13,1.40,1.52];
const LEVELS = [
    ['O','O','I','I','O','O!','I','O','I!','I','O','O!'],
    ['O','I','O','I','O!','I!','O!','I!','O','I','O!','I!','O','I'],
    ['O','I','O!','!','I!','O!','I','!','O!','I!','O','!','I!','O!','I'],
    ['O','I!','O!','I!','O!','I!','!','O!','I!','O!','I!','O!','I!','!','I!','O!'],
    ['O','O','I!','I','O!','I!','O!','O','I!','O!','I!','I','O!','I!','O!','O','I!','O!'],
];
export const LEVEL_COUNT = LEVELS.length;

export function makeLevel(index) {
    const pattern = LEVELS[index];
    if (!pattern) return [];
    let t = 0;
    return pattern.map((token,i) => {
        // A longer gap after each three-wave group breaks the fixed cadence in the finale.
        t += i === 0 ? .78 : index === ORIGINAL_LEVEL_COUNT && i % 3 === 0 ? 1.30 : LEVEL_GAPS[index];
        const r = token[0] === 'I' ? INNER : OUTER;
        if (token === '!') return [{t,r,danger:true}];
        const wave = [{t,r,danger:false}];
        if (token.endsWith('!')) wave.push({t,r:INNER+OUTER-r,danger:true});
        return wave;
    });
}

export function levelSpeed(index, angle) {
    return Math.min(2.1, LEVEL_START_SPEEDS[index] + .020*angle);
}

export function levelProgress(storage) {
    try {
        const value = Number(storage.getItem('orbit-levels-v1'));
        if (Number.isInteger(value) && value >= 0 && value <= ORIGINAL_LEVEL_COUNT) {
            if (value !== ORIGINAL_LEVEL_COUNT) return value;
            try { if (storage.getItem(FINALE_SAVE_KEY) === '1') return LEVEL_COUNT; } catch {}
            return value;
        }
    } catch {}
    return 0;
}

export function saveLevelClear(storage, index, previous) {
    const current = Math.max(levelProgress(storage), previous);
    const next = index >= 0 && index < LEVEL_COUNT && index <= current ? Math.max(current,index+1) : current;
    // Preserve a value old clients accept if this candidate is rolled back.
    try { storage.setItem('orbit-levels-v1',String(Math.min(next,ORIGINAL_LEVEL_COUNT))); } catch {}
    if (next === LEVEL_COUNT) {
        try { storage.setItem(FINALE_SAVE_KEY,'1'); } catch {}
    }
    return next;
}

// Each endless attempt can recreate its obstacle stream without replaying inputs or particles.
export function makeReplayCourse(seed) {
    let state = seed >>> 0;
    return makeCourse(() => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 0x100000000;
    });
}

export function spikeReplayFeedback(spike, targetLane) {
    return { t:spike.t, r:spike.r, track:spike.r === INNER ? 'inner' : 'outer',
        wasLeaving:targetLane !== spike.r };
}

export const CLEAR_TRACK_SECONDS = 3;
const CLEAR_WINDOW = .18;
const FIRST_CLEAR_WAVE = 6;
const CLEAR_WAVE_INTERVAL = 18;

export function nextClearTrackWave(course) {
    const normal = nextWave(course);
    const relative = course.index - 1 - FIRST_CLEAR_WAVE;
    if (relative < 0) return normal;
    const phase = relative % CLEAR_WAVE_INTERVAL;
    const t = normal[0].t;
    if (phase === 0) {
        const lane = normal.find(item => !item.danger)?.r ?? normal[0].r;
        course.clearPickupLane = lane;
        return [{t,r:lane,danger:false,clearTrack:true}];
    }
    if (phase <= 2) {
        const r = course.clearPickupLane;
        return [{t,r:INNER+OUTER-r,danger:false},{t,r,danger:true}];
    }
    return normal;
}

// Remove hazards only as they pass the ship's angle, so future spikes don't
// vanish beyond the duration. The protected lane never follows the player.
export function clearTrackSpikes(effect, items, angle) {
    if (!effect || effect.left <= 0) return [];
    return items.filter(o => o.danger && !o.gone && o.r === effect.lane
        && Math.abs(o.t-angle) <= CLEAR_WINDOW);
}

// Endless only: offer a safe gold or +3 purple after the blue star has expired.
export function nextForkWave(course) {
    const normal = nextClearTrackWave(course);
    const index = course.index - 1;
    if (index < FIRST_CLEAR_WAVE) return normal;
    const phase = (index - FIRST_CLEAR_WAVE) % CLEAR_WAVE_INTERVAL;
    const t = normal[0].t;
    if (phase === 12) {
        const r = normal.find(item => !item.danger)?.r ?? normal[0].r;
        const fork = { settled:false };
        course.forkRisk = INNER + OUTER - r;
        return [{t,r,danger:false,fork},{t,r:course.forkRisk,danger:false,fork,bonus:3}];
    }
    if (phase === 13) return [];
    if (phase === 14) {
        const r = course.forkRisk;
        return [{t,r:INNER+OUTER-r,danger:false},{t,r,danger:true}];
    }
    return normal;
}

export function settleFork(run, item, picked) {
    if (item.fork.settled) return null;
    item.fork.settled = true;
    if (!picked) return { lost:missStar(run) };
    const result = collectStar(run);
    run.pts += item.bonus ?? 0;
    return result;
}
