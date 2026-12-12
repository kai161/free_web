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
