import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { solveEquation, variablesFor } from '../web/js/equation.js';
import { allowedRanges, randomRanges, randomizeValues } from '../web/js/randomize.js';

const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');

// The attributes of a variable's input, as the page has them.
function field(variable) {
    const tag = html.match(new RegExp(`<input[^>]*\\bid="${variable}_input"[^>]*>`))[0];
    const attribute = name => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? '';
    return { step: attribute('step'), min: attribute('min'), max: attribute('max'), value: attribute('value') };
}

const stepOf = variable => field(variable).step;
const none = () => false;

function assertAccepted(variable, text) {
    const { step, min, value: initial } = field(variable);
    const [low, high] = allowedRanges[variable];
    const value = Number(text);
    assert.ok(text !== '' && value >= low && value <= high, `${variable}: ${text} is out of range`);
    // Browsers count steps from `min`, or else from the `value` attribute, or else from 0.
    const steps = (value - Number(min || initial || 0)) / Number(step || 1);
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6, `${variable}: ${text} is not on step ${step || 1}`);
}

const draws = [
    ['the lowest draw', () => 0, 1],
    ['the highest draw', () => 1 - 2 ** -53, 1],
    ['random draws', Math.random, 500],
];

for (const model of ['drake', 'rare-earth']) {
    for (const solveFor of variablesFor(model)) {
        const others = variablesFor(model).filter(v => v !== solveFor);

        for (const [name, random, times] of draws) {
            test(`${model}, solving for ${solveFor}: inputs accept ${name}`, () => {
                for (let i = 0; i < times; i++) {
                    const values = randomizeValues(model, solveFor, none, stepOf, random);
                    assert.deepEqual(Object.keys(values).sort(), [...others].sort());
                    others.forEach(v => assertAccepted(v, values[v]));
                    const numbers = Object.fromEntries(others.map(v => [v, Number(values[v])]));
                    assert.ok(Number.isFinite(solveEquation(model, solveFor, numbers)));
                }
            });
        }

        test(`${model}, solving for ${solveFor}: leaves locked values alone`, () => {
            others.forEach(locked => {
                const values = randomizeValues(model, solveFor, v => v === locked, stepOf);
                assert.deepEqual(Object.keys(values).sort(), others.filter(v => v !== locked).sort());
            });
            assert.deepEqual(randomizeValues(model, solveFor, () => true, stepOf), {});
        });
    }
}

test('random values reach both ends of their range', () => {
    const lowest = randomizeValues('rare-earth', '', none, stepOf, () => 0);
    const highest = randomizeValues('rare-earth', '', none, stepOf, () => 1 - 2 ** -53);
    for (const [variable, [min, max]] of Object.entries(randomRanges)) {
        assert.equal(Number(lowest[variable]), min);
        assert.equal(Number(highest[variable]), max);
    }
});
