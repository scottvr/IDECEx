import test from 'node:test';
import assert from 'node:assert/strict';
import { variablesFor } from '../web/js/equation.js';
import { formatResult } from '../web/js/fields.js';

const defaults = {
    R_star: 1, f_p: 0.2, n_e: 1, f_l: 0.1, f_i: 0.01, f_c: 0.1, L: 1000, f_g: 0.1, f_pm: 0.1
};
const starts = {
    'the defaults': defaults,
    'a small N': { ...defaults, f_i: 0.0001, L: 1 },
    'awkward digits': {
        R_star: 1.7, f_p: 0.37, n_e: 2.3, f_l: 0.013, f_i: 0.0071, f_c: 0.19, L: 3331, f_g: 0.077, f_pm: 0.123
    },
    'a very small N': { ...defaults, f_l: 1e-9, f_i: 1e-9, f_c: 1e-9 },
    'a factor of zero': { ...defaults, f_l: 0 },
};

function assertClose(actual, expected, message) {
    assert.ok(Math.abs(actual - expected) <= 1e-12 * Math.abs(expected), `${message}: ${actual} is not ${expected}`);
}

// Runs the page's own script on a stand-in for the page. The bar chart is given
// the exact value of every variable, which the fields only show rounded.
let exact;
globalThis.Chart = class {
    constructor(_, { type, data }) {
        if (type === 'bar') {
            exact = Object.fromEntries(data.labels.map((label, i) => [label, data.datasets[0].data[i]]));
        }
    }
    destroy() {}
};
globalThis.Plotly = { newPlot() {}, purge() {} };
globalThis.setTimeout = () => {};
let startPage;
globalThis.document = { addEventListener: (_, listener) => { startPage = listener; } };
await import('../web/js/calc.js');

function openPage(model) {
    const elements = {};
    function element() {
        const listeners = {};
        let value = '';
        return {
            style: {}, checked: false,
            get value() { return value; },
            set value(v) { value = String(v); },
            addEventListener: (type, listener) => { listeners[type] = listener; },
            fire(type) { listeners[type].call(this, { target: this }); },
            appendChild() {}, getContext() {}, querySelector: () => element(),
        };
    }
    const byId = id => elements[id] ??= element();
    byId('solve-for-select').value = 'N';
    const modelSwitch = element();
    modelSwitch.value = model;
    Object.assign(globalThis.document, {
        getElementById: byId,
        createElement: element,
        querySelector: element,
        querySelectorAll: () => [modelSwitch],
    });
    startPage();
    modelSwitch.fire('change');
    return {
        text: v => byId(`${v}_input`).value,
        message: () => byId('message-container').textContent,
        click: id => byId(id).fire('click'),
        type(v, text) {
            byId(`${v}_input`).value = text;
            byId(`${v}_input`).fire('input');
        },
        solveFor(v) {
            byId('solve-for-select').value = v;
            byId('solve-for-select').fire('change');
        },
    };
}

for (const model of ['drake', 'rare-earth']) {
    const factors = variablesFor(model).filter(v => v !== 'N');

    for (const [name, start] of Object.entries(starts)) {
        test(`${model}: changing what is solved for keeps every value, from ${name}`, () => {
            const page = openPage(model);
            factors.forEach(v => page.type(v, String(start[v])));
            const n = factors.reduce((product, v) => product * start[v], 1);
            const expected = { ...start, N: n };
            const texts = variablesFor(model).map(page.text);

            for (const solveFor of [...factors, 'N', ...factors.toReversed(), 'N']) {
                page.solveFor(solveFor);
                variablesFor(model).forEach(v => assertClose(exact[v], expected[v], `${v}, solving for ${solveFor}`));
                assert.deepEqual(variablesFor(model).map(page.text), texts);
            }
        });
    }

    for (const solveFor of factors) {
        test(`${model}: a small result for ${solveFor} is shown, and is used exactly`, () => {
            const page = openPage(model);
            page.solveFor(solveFor);
            page.type('N', '1.23456789e-9');
            assert.notEqual(Number(page.text(solveFor)), 0);
            const result = exact[solveFor];

            page.solveFor('N');
            assertClose(exact[solveFor], result, solveFor);
            // Solves for N again, from the exact result.
            const other = solveFor === 'R_star' ? 'n_e' : 'R_star';
            page.type(other, '2');
            assertClose(exact.N, 2 * 1.23456789e-9, 'N');
        });
    }
}

test('a typed value is used as typed, even if it is the text that was shown', () => {
    const page = openPage('drake');
    page.solveFor('L');
    page.type('N', '0.0123456789');
    assertClose(exact.L, 617.283945, 'L');
    assert.equal(page.text('L'), '617.2839');

    page.solveFor('N');
    page.type('L', '617.2839');
    assert.equal(exact.L, 617.2839);
    page.type('L', '0.000123456789');
    assert.equal(exact.L, 0.000123456789);
    assert.equal(page.text('L'), '0.000123456789');
});

test('values the page sets itself are used', () => {
    const page = openPage('drake');
    page.solveFor('L');
    page.type('N', '7e-9');
    page.solveFor('N');
    page.click('randomize-button');
    variablesFor('drake').filter(v => v !== 'N').forEach(v => assert.equal(exact[v], Number(page.text(v))));
    page.click('reset-button');
    assert.equal(exact.L, 1000);
    assertClose(exact.N, 0.02, 'N');
});

test('a fraction that should come out as 1 is not refused as out of range', () => {
    const page = openPage('drake');
    page.solveFor('f_p');
    page.type('R_star', '1.3');
    page.type('f_l', '0.7');
    page.type('N', '0.91'); // 0.91 / (1.3 * 0.7 * 0.01 * 0.1 * 1000) is 1.0000000000000002
    assert.equal(exact.f_p, 1);
    page.solveFor('N');
    page.type('R_star', '2.6');
    assertClose(exact.N, 1.82, 'N');
});

test('a nonzero result is never shown as zero', () => {
    for (let exponent = -320; exponent <= 300; exponent++) {
        for (const digits of [1, 4.99999, 9.99999]) {
            const result = Number(`${digits}e${exponent}`);
            const shown = Number(formatResult(result));
            assert.ok(Math.abs(shown - result) <= 0.01 * result, `${result} is shown as ${shown}`);
        }
    }
    assert.equal(formatResult(0), '0.0000');
    assert.equal(formatResult(0.02), '0.0200');
    assert.equal(formatResult(0.00123456), '0.00123');
    assert.equal(formatResult(2e-7), '2.00e-7');
});
