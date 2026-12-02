/* ==============================================================
   Timed Typing Test App
   - Minute/second/hundredths timer
   - Live input validation with color-coded border feedback
   - Live WPM and error tracking
   - Random paragraph on every "Start over"
   - Top 3 scores saved in localStorage
   ============================================================== */

// ---------- DOM references ----------
const testWrapper = document.querySelector(".test-wrapper");
const testArea = document.querySelector("#test-area");
const originTextElement = document.querySelector("#origin-text p");
const resetButton = document.querySelector("#reset");
const theTimer = document.querySelector(".timer");
const wpmDisplay = document.querySelector("#wpm");
const errorDisplay = document.querySelector("#errors");
const scoreList = document.querySelector("#score-list");

// ---------- Settings ----------
const STORAGE_KEY = "typingTestTopScores";
const MAX_SCORES = 3;

// Border colors for each state of the test
const BORDER_COLORS = {
    idle: "grey",        // nothing typed yet
    typing: "#3A7BD5",   // blue: typing and matching so far
    error: "#E95D0F",    // orange/red: typo detected
    complete: "#2E9E4F"  // green: text matched exactly
};

// Paragraphs to test with. One is picked at random on load and on every reset.
const paragraphs = [
    "The quick brown fox jumps over the lazy dog. This sentence uses every letter of the alphabet, which is why typists have practiced with it for more than a century.",
    "Camping under a clear night sky is a great way to slow down. Away from city lights, you can see thousands of stars and even the faint band of the Milky Way.",
    "JavaScript runs in every modern web browser. It lets developers respond to clicks, key presses, and other events so that a page can change without reloading.",
    "Good habits are built one small step at a time. Showing up every day, even for a few minutes, matters more than waiting for the perfect moment to begin.",
    "Local storage lets a website save small pieces of data in the browser. The data stays there after the page is refreshed, so it is useful for things like high scores.",
    "A healthy breakfast gives your body the energy it needs to start the day. Eggs, fruit, and whole grains are simple choices that keep you full until lunch."
];

// ---------- State for the current session ----------
let originText = "";          // the paragraph the user must type
let currentParagraphIndex = -1;
let timerInterval = null;     // id returned by setInterval
let timerRunning = false;
let startTime = 0;            // Date.now() when typing started
let elapsedMs = 0;            // time elapsed in milliseconds
let errorCount = 0;           // number of typos made this session
let hasTypo = false;          // true while the input currently contains a typo
let testComplete = false;


// Add leading zero to numbers 9 or below (purely for aesthetics):
function leadingZero(number) {
    return number <= 9 ? "0" + number : String(number);
}

// Convert milliseconds into a "mm:ss:hh" string (minutes:seconds:hundredths)
function formatTime(milliseconds) {
    const totalHundredths = Math.floor(milliseconds / 10);
    const minutes = Math.floor(totalHundredths / 6000);
    const seconds = Math.floor((totalHundredths % 6000) / 100);
    const hundredths = totalHundredths % 100;
    return leadingZero(minutes) + ":" + leadingZero(seconds) + ":" + leadingZero(hundredths);
}


// Run a standard minute/second/hundredths timer:
// Elapsed time is measured from the real start time, so the clock stays
// accurate even if the browser delays some interval ticks.
function runTimer() {
    elapsedMs = Date.now() - startTime;
    theTimer.textContent = formatTime(elapsedMs);
    updateWpm();
}


// WPM formula from the assignment: (Total Characters / 5) / (Total Seconds / 60)
function calculateWpm(totalCharacters, milliseconds) {
    const totalSeconds = milliseconds / 1000;
    if (totalSeconds <= 0) {
        return 0;
    }
    return Math.round((totalCharacters / 5) / (totalSeconds / 60));
}

function updateWpm() {
    wpmDisplay.textContent = calculateWpm(testArea.value.length, elapsedMs);
}


// Change the border color of the test area
function setBorderColor(color) {
    testWrapper.style.borderColor = color;
}


// Match the text entered with the provided text on the page:
function checkInput() {
    if (testComplete) {
        return;
    }

    const textEntered = testArea.value;
    const originTextMatch = originText.substring(0, textEntered.length);

    if (textEntered === originText) {
        // Exact match: the test is done
        completeTest();
    } else if (textEntered === originTextMatch) {
        // Everything typed so far is correct
        hasTypo = false;
        setBorderColor(textEntered.length === 0 ? BORDER_COLORS.idle : BORDER_COLORS.typing);
    } else {
        // Typo detected. Count it once, when the input first goes wrong,
        // not again for every extra key pressed before it is fixed.
        if (!hasTypo) {
            errorCount++;
            errorDisplay.textContent = errorCount;
        }
        hasTypo = true;
        setBorderColor(BORDER_COLORS.error);
    }
}


// Start the timer:
// Runs on the first character typed. Later input does nothing here.
function startTimer() {
    if (timerRunning || testComplete || testArea.value.length === 0) {
        return;
    }
    timerRunning = true;
    startTime = Date.now();
    timerInterval = setInterval(runTimer, 10);
}


// Stop the clock, lock the text area, show green, and save the score
function completeTest() {
    clearInterval(timerInterval);
    timerRunning = false;
    testComplete = true;

    // Final, exact numbers
    elapsedMs = Date.now() - startTime;
    theTimer.textContent = formatTime(elapsedMs);
    updateWpm();

    setBorderColor(BORDER_COLORS.complete);
    testArea.readOnly = true;

    const newScore = {
        id: Date.now(),
        time: elapsedMs,
        wpm: calculateWpm(originText.length, elapsedMs),
        errors: errorCount,
        date: new Date().toLocaleDateString()
    };
    const topScores = saveScore(newScore);
    renderScores(topScores, newScore.id);
}


// ---------- Local Storage: Top 3 scores ----------

// Read saved scores. Returns an empty list if nothing is saved or the data is bad.
function loadScores() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch (error) {
        return [];
    }
}

// Add a score, keep only the top three, save them, and return the list.
// Ranked by WPM (highest first) because paragraphs have different lengths;
// a tie goes to the faster time.
function saveScore(newScore) {
    const scores = loadScores();
    scores.push(newScore);
    scores.sort((a, b) => b.wpm - a.wpm || a.time - b.time);
    const topScores = scores.slice(0, MAX_SCORES);

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(topScores));
    } catch (error) {
        // Storage can be blocked (e.g. some private browsing modes); the app still works.
    }
    return topScores;
}

// Show the scores on the page. The score just earned is highlighted.
function renderScores(scores, newScoreId) {
    scoreList.innerHTML = "";

    if (scores.length === 0) {
        const emptyItem = document.createElement("li");
        emptyItem.className = "empty";
        emptyItem.textContent = "No scores yet. Finish a test to set one!";
        scoreList.appendChild(emptyItem);
        return;
    }

    scores.forEach((score) => {
        const listItem = document.createElement("li");
        const errorLabel = score.errors === 1 ? "error" : "errors";
        listItem.textContent =
            score.wpm + " WPM · " + formatTime(score.time) + " · " +
            score.errors + " " + errorLabel + " · " + score.date;
        if (score.id === newScoreId) {
            listItem.classList.add("new-score");
        }
        scoreList.appendChild(listItem);
    });
}


// ---------- Random paragraph ----------

// Put a random paragraph on the page, never the same one twice in a row
function loadRandomParagraph() {
    let newIndex;
    do {
        newIndex = Math.floor(Math.random() * paragraphs.length);
    } while (paragraphs.length > 1 && newIndex === currentParagraphIndex);

    currentParagraphIndex = newIndex;
    originText = paragraphs[newIndex];
    originTextElement.textContent = originText;
}


// Reset everything:
function resetTest() {
    clearInterval(timerInterval);
    timerInterval = null;
    timerRunning = false;
    testComplete = false;
    hasTypo = false;
    errorCount = 0;
    elapsedMs = 0;
    startTime = 0;

    testArea.value = "";
    testArea.readOnly = false;
    theTimer.textContent = "00:00:00";
    wpmDisplay.textContent = "0";
    errorDisplay.textContent = "0";
    setBorderColor(BORDER_COLORS.idle);

    loadRandomParagraph();
    renderScores(loadScores());
    testArea.focus();
}


// Handle each change to the text area: start the clock, then check the text
function handleInput() {
    startTimer();
    checkInput();
}


// Event listeners for keyboard input and the reset button:
testArea.addEventListener("input", handleInput);
resetButton.addEventListener("click", resetTest);

// Block pasting and drag-and-drop so the test can't be skipped
testArea.addEventListener("paste", (event) => event.preventDefault());
testArea.addEventListener("drop", (event) => event.preventDefault());


// ---------- First load ----------
loadRandomParagraph();
renderScores(loadScores());
