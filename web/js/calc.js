import { 
    createOrUpdateComparativeBarChart, 
    createOrUpdateVariableRelationshipGraph,
    createOrUpdateProbabilityDistributionCurve,
    createOrUpdateGalaxyDensityHeatmap,
    clearAllCharts
} from './visualizations.js';
import { drakeVariables, rareEarthVariables, variablesFor } from './equation.js';
import { createExactValues, solveOrKeep } from './fields.js';
import { inputProblem, resultProblem } from './messages.js';
import { randomizeValues } from './randomize.js';

document.addEventListener("DOMContentLoaded", function () {
    let allVariables = [...drakeVariables, ...rareEarthVariables];

    const inputs = {};
    const locks = {};
    const divs = {};
    const exactValues = createExactValues();
    let currentSolveFor = "N";
    let currentModel = "drake";
    // What the result field held before it was blanked, or null if it is not blank.
    let blankedText = null;
    // Why the last calculation has no valid result, and why no trace could be started.
    let valueProblems = [];
    let traceProblem = null;

    allVariables.forEach(variable => {
        inputs[variable] = document.getElementById(`${variable}_input`);
        locks[variable] = document.getElementById(`${variable}_lock`);
        divs[variable] = document.getElementById(`${variable}_div`);
        if (inputs[variable]) {
            inputs[variable].addEventListener("input", () => {
                exactValues.forget(variable);
                acceptAsStep(variable);
                calculate();
            });
        }
        if (locks[variable]) {
            locks[variable].addEventListener("change", updateLockToolTip);
        }
    });

    const solveForSelect = document.getElementById("solve-for-select");
    const traceSelect = document.getElementById('trace-select');
    const modelSwitches = document.querySelectorAll('input[name="equation-model"]');
    const rareEarthFactorsDiv = document.querySelector('.rare-earth-factors');

    // Event Listeners
    solveForSelect.addEventListener("change", updateSolveForVariable);
    document.getElementById('reset-button').addEventListener('click', resetToDefaults);
    document.getElementById('randomize-button').addEventListener('click', randomizeUnlocked);
    document.getElementById('new-trace-button').addEventListener('click', startNewTrace);
    document.getElementById('clear-trace-button').addEventListener('click', clearCurrentTrace);
    traceSelect.addEventListener('change', (e) => switchTrace(parseInt(e.target.value)));
    modelSwitches.forEach(radio => radio.addEventListener('change', switchModel));

    let calculationHistory = {
       traces: [],
       currentTraceIndex: 0
    };
    const maxTraces = 5;

    function initializeApp() {
        addTrace();
        resetToDefaults();
    }

    function updateLockToolTip() {
        this.title = this.checked ? "Unlock this value" : "Lock this value";
    }
    
    function switchModel(event) {
        currentModel = event.target.value;
        const isRareEarth = currentModel === 'rare-earth';
        rareEarthFactorsDiv.style.display = isRareEarth ? 'flex' : 'none';
        
        // Add/remove rare earth options from "Solve For" dropdown
        rareEarthVariables.forEach(variable => {
            const option = solveForSelect.querySelector(`option[value="${variable}"]`);
            if (option) {
                option.disabled = !isRareEarth;
            }
        });
        
        if (!isRareEarth && rareEarthVariables.includes(currentSolveFor)) {
            solveForSelect.value = "N";
            updateSolveForVariable();
        } else {
            calculate();
        }
    }

    function updateSolveForVariable() {
        const previousSolveFor = currentSolveFor;
        currentSolveFor = solveForSelect.value;

        // A blanked result becomes an input again, with the value it had.
        // Otherwise looking through the list would empty one field after another.
        if (previousSolveFor !== currentSolveFor && blankedText !== null) {
            if (inputs[previousSolveFor].value === '') {
                setField(previousSolveFor, blankedText);
            }
            blankedText = null;
        }
        
        // Update UI for all variables to reset their state
        allVariables.forEach(variable => {
            if (divs[variable]) {
                divs[variable].className = 'variable-group';
                inputs[variable].readOnly = false;
            }
            if (locks[variable]) {
                locks[variable].style.display = "inline";
            }
        });

        // Update UI for new solve-for variable
        divs[currentSolveFor].className = 'variable-group result input';
        inputs[currentSolveFor].readOnly = true;
        if (locks[currentSolveFor]) {
            locks[currentSolveFor].style.display = "none";
            locks[currentSolveFor].checked = false;
        }

        calculate();
    }

    function setField(variable, text) {
        inputs[variable].value = text;
        acceptAsStep(variable);
    }

    // Browsers count a field's steps from its `value` attribute. Moving that
    // along with the value lets the field hold any number without a "nearest
    // valid values" hint, while the arrows still go up and down by its step.
    function acceptAsStep(variable) {
        inputs[variable].defaultValue = inputs[variable].value;
    }

    function blankResult() {
        if (blankedText === null) {
            blankedText = inputs[currentSolveFor].value;
        }
        setField(currentSolveFor, '');
    }

    function calculate() {
        const values = {};
        const activeVariables = getActiveVariables();

        activeVariables.forEach(variable => {
            values[variable] = exactValues.read(variable, inputs[variable].value);
        });
        valueProblems = activeVariables
            .filter(variable => variable !== currentSolveFor)
            .map(variable => inputProblem(variable, values[variable]))
            .filter(problem => problem !== null);

        let result = null;
        if (valueProblems.length === 0) {
            result = solveOrKeep(currentModel, currentSolveFor, values);
            const problem = resultProblem(currentSolveFor, result);
            if (problem !== null) {
                valueProblems.push(problem);
            }
        }
        showMessages();

        if (result === null || !Number.isFinite(result)) {
            blankResult();
            return;
        }
        blankedText = null;
        if (result !== values[currentSolveFor]) {
            setField(currentSolveFor, exactValues.show(currentSolveFor, result));
        }

        const calculationResult = { ...values, [currentSolveFor]: result, timestamp: Date.now() };
        addCalculationToCurrentTrace(calculationResult);
        updateVisualizations();
    }

    function addCalculationToCurrentTrace(calculationResult) {
        const currentTrace = calculationHistory.traces[calculationHistory.currentTraceIndex];
        if(currentTrace) {
            currentTrace.calculations.push(calculationResult);
        }
    }

    function getActiveVariables() {
        return variablesFor(currentModel);
    }

    function resetToDefaults() {
        const defaults = {
            R_star: 1, f_p: 0.2, n_e: 1, f_l: 0.1, f_i: 0.01, f_c: 0.1, L: 1000, f_g: 0.1, f_pm: 0.1
        };
        allVariables.forEach(v => {
            if (inputs[v]) {
                setField(v, defaults[v] || 0);
            }
            if(locks[v]) {
               locks[v].checked = false;
            }
        });
        
        solveForSelect.value = "N";
        updateSolveForVariable();
    }

    function randomizeUnlocked() {
        const values = randomizeValues(
            currentModel,
            currentSolveFor,
            variable => locks[variable].checked,
            variable => inputs[variable].step
        );
        Object.entries(values).forEach(([variable, value]) => {
            setField(variable, value);
        });
        calculate();
    }
    
    function startNewTrace() {
        if (calculationHistory.traces.length >= maxTraces) {
            traceProblem = `There is only room for ${maxTraces} traces. To reuse one, select it and clear it.`;
            showMessages();
            return;
        }
        addTrace();
        updateVisualizations();
        calculate();
    }

    function addTrace() {
        const newTraceId = calculationHistory.traces.length + 1;
        calculationHistory.traces.push({
            id: newTraceId,
            name: `Trace ${newTraceId}`,
            calculations: []
        });
        calculationHistory.currentTraceIndex = calculationHistory.traces.length - 1;
        updateTraceSelector();
    }
    
    function clearCurrentTrace() {
        traceProblem = null;
        const currentTrace = calculationHistory.traces[calculationHistory.currentTraceIndex];
        if(currentTrace) {
            currentTrace.calculations = [];
            updateVisualizations();
            // Add a single calculation to restart the trace visually
            calculate();
        }
    }
    
    function switchTrace(index) {
        if (index >= 0 && index < calculationHistory.traces.length) {
            calculationHistory.currentTraceIndex = index;
            traceProblem = null;
            showMessages();
            clearAllCharts();
            updateVisualizations();
        }
    }

    function updateTraceSelector() {
        traceSelect.innerHTML = '';
        calculationHistory.traces.forEach((trace, index) => {
            const option = document.createElement('option');
            option.value = index;
            option.textContent = trace.name;
            traceSelect.appendChild(option);
        });
        traceSelect.value = calculationHistory.currentTraceIndex;
    }
    
    function updateVisualizations() {
        const currentTrace = calculationHistory.traces[calculationHistory.currentTraceIndex];
        if (!currentTrace || currentTrace.calculations.length === 0) {
            clearAllCharts();
            // The other charts have nothing to show without a calculation.
            createOrUpdateProbabilityDistributionCurve(processDataForDistributionCurve({ calculations: [] }));
            return;
        };
       
        createOrUpdateComparativeBarChart(processDataForBarChart(currentTrace));
        createOrUpdateVariableRelationshipGraph(processDataForRelationshipGraph(currentTrace));
        createOrUpdateProbabilityDistributionCurve(processDataForDistributionCurve(currentTrace));
        createOrUpdateGalaxyDensityHeatmap(processDataForHeatmap(currentTrace));
    }
    
    // Each message stays for as long as its problem does.
    function showMessages() {
        const problems = traceProblem === null ? valueProblems : [...valueProblems, traceProblem];
        const messageContainer = document.getElementById("message-container");
        messageContainer.textContent = problems.join('\n');
        messageContainer.className = problems.length > 0 ? "error" : "";
    }
    
    // Data processing functions for visualizations
    function processDataForBarChart(trace) {
        const latestResult = trace.calculations[trace.calculations.length - 1];
        const activeVariables = getActiveVariables();
        const labels = activeVariables.filter(key => key !== 'timestamp' && latestResult.hasOwnProperty(key));
        const values = labels.map(key => latestResult[key]);
        return { labels, values };
    }

    function processDataForRelationshipGraph(trace) {
        return {
            xValues: trace.calculations.map(calc => calc.R_star),
            yValues: trace.calculations.map(calc => calc.N),
            xLabel: 'R* (Rate of star formation)',
            yLabel: 'N (Number of detectable civilizations)'
        };
    }

    function processDataForDistributionCurve(trace) {
        const names = {
            label: 'Distribution of N',
            xLabel: 'N (Number of detectable civilizations)',
            yLabel: 'Number of calculations'
        };
        const nValues = trace.calculations.map(calc => calc.N).filter(n => n !== undefined);
        if (nValues.length === 0) return { ...names, xValues: [], yValues: [] };

        const min = Math.min(...nValues);
        const max = Math.max(...nValues);
        const range = max - min;
        if (range === 0) return { ...names, xValues: [min.toPrecision(3)], yValues: [nValues.length] };

        const bucketCount = 10;
        const bucketSize = range / bucketCount;
        const distribution = Array(bucketCount).fill(0);
        nValues.forEach(n => {
            let bucketIndex = Math.floor((n - min) / bucketSize);
            if (bucketIndex === bucketCount) bucketIndex--; // Include max value in last bucket
            distribution[bucketIndex]++;
        });

        return {
            ...names,
            xValues: Array(bucketCount).fill(0).map((_, i) => (min + (i + 0.5) * bucketSize).toPrecision(3)),
            yValues: distribution
        };
    }

    function processDataForHeatmap(trace) {
        const gridSize = 10;
        const heatmapData = Array(gridSize).fill().map(() => Array(gridSize).fill(0));

        trace.calculations.forEach(calc => {
            if (calc.f_i !== undefined && calc.f_c !== undefined) {
                const xIndex = Math.min(Math.floor(calc.f_i * gridSize), gridSize - 1);
                const yIndex = Math.min(Math.floor(calc.f_c * gridSize), gridSize - 1);
                heatmapData[yIndex][xIndex]++;
            }
        });

        return { densityValues: heatmapData };
    }

    // Initialize the application
    initializeApp();
});