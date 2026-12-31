// The math behind the calculator. Nothing here may touch the page, so that
// the tests can import it in Node.

export const drakeVariables = ["R_star", "f_p", "n_e", "f_l", "f_i", "f_c", "L", "N"];
export const rareEarthVariables = ["f_g", "f_pm"];

export function variablesFor(model) {
    return model === 'rare-earth' ? [...drakeVariables, ...rareEarthVariables] : [...drakeVariables];
}

// Solve N = (product of all the model's other variables) for `solveFor`.
// `values` holds every other variable of the model, by name.
// Returns null if that would mean dividing by zero.
export function solveEquation(model, solveFor, values) {
    let product = 1;
    variablesFor(model).forEach(v => {
        if (v !== 'N' && v !== solveFor) {
            product *= values[v];
        }
    });

    if (solveFor === "N") {
        return product;
    }
    return product === 0 ? null : values.N / product;
}
