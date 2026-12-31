import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
let startPage;
globalThis.document = { addEventListener: (_, listener) => { startPage = listener; } };
await import('../web/js/calc.js');

function openPage(model) {
    const elements = {};
    function element() {
        const listeners = {};
        let value = '';
        return {
            style: {}, checked: false, textContent: '', className: '',
            get value() { return value; },
            set value(v) { value = String(v); },
            addEventListener: (type, listener) => { listeners[type] = listener; },
            fire(type) { listeners[type].call(this, { target: this }); },
            appendChild() {}, getContext() {}, querySelector: () => element(),
        };
    }
    // Fields have the step and the initial value that the page gives them.
    function field(id) {
        const attribute = name => html.match(new RegExp(`<input[^>]*\\bid="${id}"[^>]*?\\s${name}="([^"]*)"`))?.[1] ?? '';
        const input = element();
        input.step = attribute('step');
        input.value = input.defaultValue = attribute('value');
        return input;
    }
    const byId = id => elements[id] ??= id.endsWith('_input') ? field(id) : element();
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
        messageStyle: () => byId('message-container').className,
        // Whether the browser would say "nearest valid values". Its steps start
        // at the `value` attribute, as the fields have no `min`.
        hasHint(v) {
            const { value, defaultValue, step } = byId(`${v}_input`);
            const steps = (Number(value) - Number(defaultValue)) / Number(step || 1);
            return Math.abs(steps - Math.round(steps)) > 1e-6;
        },
        lock: v => { byId(`${v}_lock`).checked = true; },
        switchModel(name) {
            modelSwitch.value = name;
            modelSwitch.fire('change');
        },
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

for (const model of ['drake', 'rare-earth']) {
    const variables = variablesFor(model);
    const factors = variables.filter(v => v !== 'N');
    const nameOf = v => v === 'R_star' ? 'R*' : v;

    test(`${model}: a solved value that is out of range is shown, with a message until it fits`, () => {
        for (const solveFor of factors.filter(v => v.startsWith('f_'))) {
            const page = openPage(model);
            page.solveFor(solveFor);
            assert.equal(page.message(), '');
            page.type('N', '1000');
            // The defaults give 0.02, or 0.0002 with the Rare Earth factors.
            const expected = 1000 * defaults[solveFor] / (model === 'drake' ? 0.02 : 0.0002);
            assertClose(Number(page.text(solveFor)), expected, solveFor);
            const message = `No valid value of ${solveFor} fits the other values: it would have to be more than 1.`;
            assert.equal(page.message(), message);
            assert.equal(page.messageStyle(), 'error');

            page.type('L', '2000');
            assert.equal(page.message(), message);
            page.type('N', '0.0002');
            assert.equal(page.message(), '');
            assert.equal(page.messageStyle(), '');
        }
    });

    for (const solveFor of variables) {
        test(`${model}, solving for ${solveFor}: an empty or invalid field is named, and the result is blank`, () => {
            const page = openPage(model);
            page.solveFor(solveFor);
            for (const v of variables.filter(v => v !== solveFor)) {
                const [good, result] = [page.text(v), page.text(solveFor)];
                assert.notEqual(result, '');
                const bad = { '': `Enter a number for ${nameOf(v)}.` };
                if (v.startsWith('f_')) {
                    bad['1.5'] = `${v} must be between 0 and 1, not 1.5.`;
                    bad['-1'] = `${v} must be between 0 and 1, not -1.`;
                } else {
                    bad['-1'] = `${nameOf(v)} must be 0 or more, not -1.`;
                }
                for (const [text, message] of Object.entries(bad)) {
                    page.type(v, text);
                    assert.equal(page.message(), message);
                    assert.equal(page.messageStyle(), 'error');
                    assert.equal(page.text(solveFor), '');
                }
                page.type(v, good);
                assert.equal(page.message(), '');
                assert.equal(page.messageStyle(), '');
                assertClose(Number(page.text(solveFor)), Number(result), solveFor);
            }
        });
    }

    test(`${model}: each message goes when its own cause does`, () => {
        const page = openPage(model);
        page.type('f_l', '');
        page.type('f_c', '2');
        assert.equal(page.message(), 'Enter a number for f_l.\nf_c must be between 0 and 1, not 2.');
        page.type('f_l', '0.1');
        assert.equal(page.message(), 'f_c must be between 0 and 1, not 2.');
        assert.equal(page.text('N'), '');
        page.click('reset-button');
        assert.equal(page.message(), '');
        assert.notEqual(page.text('N'), '');
    });

    test(`${model}: there is no result and a message when a factor is zero`, () => {
        const page = openPage(model);
        page.solveFor('L');
        page.type('f_l', '0');
        assert.match(page.message(), /^Cannot solve for L, /);
        assert.equal(page.text('L'), '');
        page.type('f_l', '0.1');
        assert.equal(page.message(), '');
        assertClose(exact.L, 1000, 'L');
    });

    test(`${model}: a result too large for a number is not shown`, () => {
        const page = openPage(model);
        page.type('R_star', '1e200');
        page.type('L', '1e200');
        assert.equal(page.message(), 'N is too large to calculate.');
        assert.equal(page.text('N'), '');
    });

    test(`${model}: looking through what can be solved for loses no value`, () => {
        const page = openPage(model);
        page.solveFor('f_p');
        page.type('N', '1000');
        const texts = variables.map(page.text);
        for (const solveFor of variables.filter(v => v !== 'f_p')) {
            page.solveFor(solveFor);
            assert.match(page.message(), /^f_p must be between 0 and 1, not /);
            assert.equal(page.text(solveFor), '');
        }
        page.solveFor('f_p');
        assert.deepEqual(variables.map(page.text), texts);
    });

    test(`${model}: an emptied field can be solved for`, () => {
        const page = openPage(model);
        const n = page.text('N');
        page.type('L', '');
        page.solveFor('L');
        assert.equal(page.message(), '');
        assert.equal(page.text('N'), n);
        assertClose(exact.L, 1000, 'L');
    });

    test(`${model}: no value gets the browser's hint, whether calculated, typed, random or a default`, () => {
        const page = openPage(model);
        const assertNoHints = () => variables.forEach(v => assert.ok(!page.hasHint(v), `${v}: ${page.text(v)}`));
        for (const solveFor of [...factors, 'N']) {
            page.solveFor(solveFor);
            assertNoHints();
            page.type(solveFor === 'L' ? 'N' : 'L', '617.2839');
            assertNoHints();
            page.click('randomize-button');
            assertNoHints();
        }
        page.click('reset-button');
        assertNoHints();
    });

    test(`${model}: randomizing keeps a locked bad value, and its message`, () => {
        const page = openPage(model);
        page.type('f_i', '3');
        page.lock('f_i');
        page.click('randomize-button');
        assert.equal(page.message(), 'f_i must be between 0 and 1, not 3.');
        assert.equal(page.text('N'), '');
    });
}

test('a problem with a Rare Earth factor does not matter to the Drake equation', () => {
    const page = openPage('rare-earth');
    page.type('f_g', '');
    assert.equal(page.message(), 'Enter a number for f_g.');
    page.switchModel('drake');
    assert.equal(page.message(), '');
    assert.equal(page.text('N'), '0.0200');
    page.switchModel('rare-earth');
    assert.equal(page.message(), 'Enter a number for f_g.');
    assert.equal(page.text('N'), '');
});

test('the message about the number of traces stays until one is cleared', () => {
    const page = openPage('drake');
    for (let i = 0; i < 4; i++) {
        page.click('new-trace-button');
    }
    assert.equal(page.message(), '');
    page.click('new-trace-button');
    assert.match(page.message(), /^There is only room for 5 traces\./);
    page.type('L', '');
    assert.match(page.message(), /^Enter a number for L\.\nThere is only room/);
    page.type('L', '500');
    assert.match(page.message(), /^There is only room/);
    page.click('clear-trace-button');
    assert.equal(page.message(), '');
});

test('the page has one message area', () => {
    assert.equal(html.match(/id="message-container"/g).length, 1);
});
