import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { variablesFor } from '../web/js/equation.js';

// Runs the page's own script on a stand-in for the page, whose fields start with
// the values and steps in index.html, as a browser's do. It keeps what the
// charts on screen were last given.
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const attributes = {};
for (const [tag, id] of html.matchAll(/<input type="number" id="(\w+)"[^>]*>/g)) {
    attributes[id] = {
        value: tag.match(/ value="([^"]*)"/)?.[1] ?? '',
        step: tag.match(/ step="([^"]*)"/)?.[1] ?? '',
    };
}

let onScreen;
globalThis.Chart = class {
    constructor(canvas, config) {
        this.canvas = canvas;
        assert.equal(onScreen[canvas], undefined, `${canvas} is drawn over another chart`);
        onScreen[canvas] = config;
    }
    destroy() { delete onScreen[this.canvas]; }
};
globalThis.Plotly = {
    newPlot(id, data) { onScreen[id] = data; },
    purge(id) { delete onScreen[id]; },
};
globalThis.setTimeout = () => {};
let startPage;
globalThis.document = { addEventListener: (_, listener) => { startPage = listener; } };
await import('../web/js/calc.js');

function openPage() {
    onScreen = {};
    const elements = {};
    function element(id) {
        const listeners = {};
        let value = attributes[id]?.value ?? '';
        return {
            style: {}, checked: false, step: attributes[id]?.step ?? '',
            get value() { return value; },
            set value(v) { value = String(v); },
            addEventListener: (type, listener) => { listeners[type] = listener; },
            fire(type) { listeners[type].call(this, { target: this }); },
            appendChild() {}, getContext: () => id, querySelector: () => element(),
        };
    }
    const byId = id => elements[id] ??= element(id);
    byId('solve-for-select').value = 'N';
    const modelSwitch = element();
    Object.assign(globalThis.document, {
        getElementById: byId,
        createElement: () => element(),
        querySelector: () => element(),
        querySelectorAll: () => [modelSwitch],
    });
    startPage();
    return {
        // How many calculations the current trace holds, as the charts show it.
        recorded: () => onScreen.variableRelationshipGraph?.[0].x.length ?? 0,
        distribution: () => onScreen.probabilityDistributionCurve,
        click: id => byId(id).fire('click'),
        type(v, text) {
            byId(`${v}_input`).value = text;
            byId(`${v}_input`).fire('input');
        },
        solveFor(v) {
            byId('solve-for-select').value = v;
            byId('solve-for-select').fire('change');
        },
        solvingFor: () => byId('solve-for-select').value,
        switchModel(model) {
            modelSwitch.value = model;
            modelSwitch.fire('change');
        },
        switchTrace(index) {
            byId('trace-select').value = index;
            byId('trace-select').fire('change');
        },
    };
}

function assertDistribution(page, count, message) {
    const chart = page.distribution();
    assert.ok(chart, `${message}: there is a chart`);
    const { data: { labels, datasets }, options: { scales } } = chart;
    assert.equal(datasets.length, 1);
    assert.equal(datasets[0].label, 'Distribution of N', message);
    assert.equal(scales.x.title.text, 'N (Number of detectable civilizations)', message);
    assert.equal(scales.y.title.text, 'Number of calculations', message);
    assert.ok(scales.x.title.display && scales.y.title.display);
    assert.equal(labels.length, datasets[0].data.length);
    assert.equal(datasets[0].data.reduce((sum, n) => sum + n, 0), count, `${message}: calculations counted`);
}

// Does something and checks how many calculations it recorded.
function assertAdds(page, count, message, action) {
    const before = page.recorded();
    action();
    assert.equal(page.recorded() - before, count, message);
}

test('opening the page records one calculation', () => {
    assert.equal(openPage().recorded(), 1);
});

for (const model of ['drake', 'rare-earth']) {
    const factors = variablesFor(model).filter(v => v !== 'N');

    test(`${model}: the distribution chart is labelled for any number of calculations`, () => {
        const page = openPage();
        page.switchModel(model);
        page.click('clear-trace-button');
        assertDistribution(page, 1, 'one');

        page.solveFor('L');
        page.solveFor('N');
        assertDistribution(page, 3, 'several with the same N');

        page.type('L', '2000');
        page.type('L', '5000');
        assertDistribution(page, 5, 'several with different N');

        page.type('L', '-1');
        page.click('clear-trace-button');
        assertDistribution(page, 0, 'zero, after clearing');

        page.type('L', '1000');
        assertDistribution(page, 1, 'one, after zero');

        page.type('L', '-1');
        page.click('new-trace-button');
        assertDistribution(page, 0, 'zero, in a new trace');
        page.switchTrace(0);
        assertDistribution(page, 1, 'one, in the first trace');
        page.switchTrace(1);
        assertDistribution(page, 0, 'zero, after switching back');
    });

    test(`${model}: each action records one calculation, or none if a field is invalid`, () => {
        const page = openPage();
        assertAdds(page, 1, 'change of model', () => page.switchModel(model));
        for (const solveFor of [...factors, 'N']) {
            const other = solveFor === 'L' ? 'R_star' : 'L';
            const during = `while solving for ${solveFor}`;
            assertAdds(page, 1, `solving for ${solveFor}`, () => page.solveFor(solveFor));
            assertAdds(page, 1, `edit ${during}`, () => page.type(other, '20'));
            assertAdds(page, 0, `invalid edit ${during}`, () => page.type(other, '-1'));
            assertAdds(page, 1, `randomize ${during}`, () => page.click('randomize-button'));
            assertAdds(page, 1, `reset ${during}`, () => page.click('reset-button'));
            assert.equal(page.solvingFor(), 'N');
        }
    });
}

test('leaving the Rare Earth model while solving for one of its factors records one calculation', () => {
    for (const solveFor of ['f_g', 'f_pm']) {
        const page = openPage();
        page.switchModel('rare-earth');
        page.solveFor(solveFor);
        assertAdds(page, 1, solveFor, () => page.switchModel('drake'));
        assert.equal(page.solvingFor(), 'N');
    }
});

test('traces can be started, cleared and switched', () => {
    const page = openPage();
    page.type('L', '2000');
    page.type('L', '3000');
    assert.equal(page.recorded(), 3);

    page.click('new-trace-button');
    assert.equal(page.recorded(), 1);
    page.type('L', '4000');
    assert.equal(page.recorded(), 2);

    page.switchTrace(0);
    assert.equal(page.recorded(), 3);
    page.switchTrace(1);
    assert.equal(page.recorded(), 2);

    page.click('clear-trace-button');
    assert.equal(page.recorded(), 1);
    page.switchTrace(0);
    assert.equal(page.recorded(), 3);
});
