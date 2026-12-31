// What the page says when the values do not make sense. Nothing here may touch
// the page, so that the tests can import it in Node.

import { allowedRanges } from './randomize.js';

function nameOf(variable) {
    return variable === 'R_star' ? 'R*' : variable;
}

// What is wrong with a value the user gave, or null. An empty field is NaN.
export function inputProblem(variable, value) {
    const [min, max] = allowedRanges[variable];
    if (Number.isNaN(value)) {
        return `Enter a number for ${nameOf(variable)}.`;
    }
    if (value < min || value > max) {
        const range = max === Infinity ? `${min} or more` : `between ${min} and ${max}`;
        return `${nameOf(variable)} must be ${range}, not ${value}.`;
    }
    return Number.isFinite(value) ? null : `${nameOf(variable)} is too large.`;
}

// What is wrong with a solved value, or null. `result` is null if solving
// would mean dividing by zero. It is never negative, as no valid input is.
export function resultProblem(variable, result) {
    const name = nameOf(variable);
    if (result === null) {
        return `Cannot solve for ${name}, because the values it depends on multiply to 0. Change the ones that are 0.`;
    }
    if (!Number.isFinite(result)) {
        return `${name} is too large to calculate.`;
    }
    const max = allowedRanges[variable][1];
    return result > max
        ? `No valid value of ${name} fits the other values: it would have to be more than ${max}.`
        : null;
}
