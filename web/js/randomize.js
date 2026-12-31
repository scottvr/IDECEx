// What "Randomize Unlocked!" puts in the inputs. Nothing here may touch the
// page, so that the tests can import it in Node.

import { variablesFor } from './equation.js';

// The values each input accepts.
export const allowedRanges = {
    R_star: [0, Infinity], f_p: [0, 1], n_e: [0, Infinity],
    f_l: [0, 1], f_i: [0, 1], f_c: [0, 1], L: [0, Infinity],
    N: [0, Infinity], f_g: [0, 1], f_pm: [0, 1]
};

// The part of them that random values come from. None includes 0, because
// solving for a factor divides by the others.
export const randomRanges = {
    R_star: [1, 10], f_p: [0.1, 1], n_e: [0.1, 5], f_l: [0.01, 1],
    f_i: [0.01, 1], f_c: [0.01, 1], L: [100, 10000], N: [1, 1000000],
    f_g: [0.05, 0.2], f_pm: [0.05, 0.2]
};

// A random multiple of `step` within the variable's random range, as text with
// as many decimals as `step` has. `step` is the text of the input's attribute,
// or empty if it has none, which browsers treat as 1.
export function randomValue(variable, step, random = Math.random) {
    const [min, max] = randomRanges[variable];
    const stepText = step || '1';
    const decimals = (stepText.split('.')[1] || '').length;
    // Count in whole steps. The small margin is for quotients such as
    // 0.07 / 0.01, which come out just beside the whole number.
    const first = Math.ceil(min / Number(stepText) - 1e-6);
    const last = Math.floor(max / Number(stepText) + 1e-6);
    const count = first + Math.floor(random() * (last - first + 1));
    return (count * Number(stepText)).toFixed(decimals);
}

// New values for all the model's variables except the one being solved for and
// those for which `isLocked` is true. `stepOf` gives the step of a variable's input.
export function randomizeValues(model, solveFor, isLocked, stepOf, random = Math.random) {
    const values = {};
    variablesFor(model).forEach(variable => {
        if (variable !== solveFor && !isLocked(variable)) {
            values[variable] = randomValue(variable, stepOf(variable), random);
        }
    });
    return values;
}
