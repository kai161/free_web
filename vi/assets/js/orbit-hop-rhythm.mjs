export const RHYTHM_SPEED = 1.60;
export const RHYTHM_BEAT = 60 / 112;
export const RHYTHM_PASS = 12;
const LEAD = .38;
export const COUNT_IN = [LEAD, LEAD + RHYTHM_BEAT].map(t => t * RHYTHM_SPEED);

const MOTIF = [64, 71, 67, 69, 62, 65, 69, 67, 64, 72, 71, 67, 69, 65, 62, 60];
const INNER_NOTES = new Set([2,3,5,8,10,11,13,15]);

export function makeRhythmCourse() {
    return MOTIF.map((pitch,index) => [{
        t:(LEAD+(index+2)*RHYTHM_BEAT)*RHYTHM_SPEED,
        r:INNER_NOTES.has(index)?132:190,
        frequency:440 * 2 ** ((pitch-69)/12),
        length:index===7||index===15?.37:.22,
    }]);
}

export function playRhythmBeat(run, note, radius) {
    const hit = Math.abs(radius-note.r) <= 20;
    run.played++;
    if (hit) run.hits++;
    return hit ? note.frequency : null;
}

const BASS = [40,40,47,40,38,38,45,38,36,36,43,36,38,45,38,36];
export function makeRhythmBacking() {
    return makeRhythmCourse().flat().flatMap((note,index) => [
        {
            t:note.t,
            bass:440 * 2 ** ((BASS[index]-69)/12),
            accent:index % 4 === 0,
        },
        {t:note.t+RHYTHM_SPEED*RHYTHM_BEAT*.5},
    ]);
}

export function rhythmBeatPhase(angle, nextAngle) {
    if (!Number.isFinite(nextAngle)) return 0;
    return Math.min(1, Math.max(0, 1-(nextAngle-angle)/(RHYTHM_SPEED*RHYTHM_BEAT)));
}
