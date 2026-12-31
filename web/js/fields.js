// How the numbers in the fields relate to the numbers calculated with.
// Nothing here may touch the page, so that the tests can import it in Node.

import { solveEquation, variablesFor } from './equation.js';

// The text to show for a result. Short enough for the field, and never zero
// unless the result is.
export function formatResult(result) {
    const size = Math.abs(result);
    if (size === 0 || size >= 0.01) {
        return result.toFixed(4);
    }
    return size >= 0.001 ? String(Number(result.toPrecision(3))) : result.toExponential(2);
}

// Remembers the exact results behind the rounded text shown in the fields.
export function createExactValues() {
    const shown = {};
    return {
        // Remember a result, and return the text to show for it.
        show(variable, result) {
            const text = formatResult(result);
            shown[variable] = { text, result };
            return text;
        },
        // The number a field stands for: the exact result if the field still
        // shows it, and otherwise what its text says.
        read(variable, text) {
            const last = shown[variable];
            return last && last.text === text ? last.result : parseFloat(text);
        },
        // Call this when the user edits a field, because they may type the
        // very text that was shown for a result.
        forget(variable) {
            delete shown[variable];
        },
    };
}

// Solve for `solveFor`, unless `values`, which here includes its current
// value, already satisfies the equation. Then that value is kept, so changing
// only what is solved for changes nothing, even if a factor is zero.
// Returns null if there is no solution.
export function solveOrKeep(model, solveFor, values) {
    const product = variablesFor(model).filter(v => v !== 'N').reduce((p, v) => p * values[v], 1);
    // False if the current value is missing (NaN).
    if (Math.abs(product - values.N) <= 1e-14 * Math.abs(values.N)) {
        return values[solveFor];
    }
    const result = solveEquation(model, solveFor, values);
    // Drop floating-point noise, or a fraction that should be 1 could come out
    // just above it, and be refused as out of range.
    return result === null ? null : Number(result.toPrecision(15));
}
