import test from 'node:test';
import assert from 'node:assert/strict';
import { solveEquation, variablesFor } from '../web/js/equation.js';

// Worked out by hand, with a different value for every variable, so that
// leaving out or mixing up a factor changes the answer.
// Drake: 2 * 0.5 * 3 * 0.25 * 0.2 * 0.1 * 4000 = 60
// Rare Earth: 60 * 0.4 * 0.05 = 1.2
const drake = { R_star: 2, f_p: 0.5, n_e: 3, f_l: 0.25, f_i: 0.2, f_c: 0.1, L: 4000, N: 60 };
const solutions = {
    'drake': drake,
    'rare-earth': { ...drake, f_g: 0.4, f_pm: 0.05, N: 1.2 },
};

function assertClose(actual, expected) {
    assert.ok(Math.abs(actual - expected) <= 1e-12 * Math.abs(expected), `${actual} is not ${expected}`);
}

for (const [model, solution] of Object.entries(solutions)) {
    test(`${model}: has the expected variables`, () => {
        assert.deepEqual(variablesFor(model).sort(), Object.keys(solution).sort());
    });

    for (const solveFor of Object.keys(solution)) {
        test(`${model}: solves for ${solveFor}`, () => {
            const { [solveFor]: expected, ...others } = solution;
            assertClose(solveEquation(model, solveFor, others), expected);
        });

        if (solveFor !== 'N') {
            test(`${model}: solving for ${solveFor} never divides by zero`, () => {
                const { [solveFor]: _, ...others } = solution;
                const zeroed = Object.keys(others).find(v => v !== 'N');
                assert.equal(solveEquation(model, solveFor, { ...others, [zeroed]: 0 }), null);
            });
        }
    }
}

test('drake: ignores the Rare Earth factors', () => {
    assertClose(solveEquation('drake', 'N', { ...drake, f_g: 0.4, f_pm: 0.05 }), 60);
});
