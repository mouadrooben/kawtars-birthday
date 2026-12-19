const themeColors = {
    paper: '#faf7f2',
    rose: '#fbf1f2',
    night: '#191923'
};

document.querySelectorAll('[data-theme-choice]').forEach(function (button) {
    button.addEventListener('click', function () {
        const theme = button.dataset.themeChoice;
        document.body.dataset.theme = theme;
        document.querySelector('meta[name="theme-color"]').setAttribute('content', themeColors[theme]);

        document.querySelectorAll('[data-theme-choice]').forEach(function (option) {
            option.setAttribute('aria-pressed', String(option === button));
        });
    });
});

const cards = Array.from(document.querySelectorAll('.memory-card'));
const pairCount = document.getElementById('pairCount');
const moveCount = document.getElementById('moveCount');
const resetButton = document.getElementById('resetButton');
const prizeDialog = document.getElementById('prizeDialog');
const closeDialog = document.getElementById('closeDialog');
const prizeStep = document.getElementById('prizeStep');
const letterStep = document.getElementById('letterStep');
const reclaimButton = document.getElementById('reclaimButton');
const backgroundMusic = document.getElementById('backgroundMusic');
const musicToggle = document.getElementById('musicToggle');
const MUSIC_START_TIME = 8.3;

const symbols = ['🎂', '🎂', '🎁', '🎁', '🌷', '🌷'];
let firstCard = null;
let secondCard = null;
let matchedPairs = 0;
let moves = 0;
let boardLocked = false;
let mismatchTimeout = null;
let musicEnabled = true;

function updateMusicButton(enabled, label) {
    musicToggle.setAttribute('aria-pressed', String(enabled));
    musicToggle.textContent = label;
}

function startBackgroundMusic() {
    musicEnabled = true;
    backgroundMusic.currentTime = MUSIC_START_TIME;

    backgroundMusic.play().then(function () {
        if (musicEnabled) {
            updateMusicButton(true, '♪ Turn music off');
        } else {
            backgroundMusic.pause();
        }
    }).catch(function (error) {
        if (!musicEnabled) return;

        const autoplayBlocked = error.name === 'NotAllowedError';
        musicEnabled = false;
        updateMusicButton(false, autoplayBlocked ? '♪ Play music' : 'Music unavailable');
        musicToggle.disabled = !autoplayBlocked;
    });
}

function startMusicOnFirstInteraction(event) {
    if (musicToggle.contains(event.target)) return;

    document.removeEventListener('click', startMusicOnFirstInteraction, true);
    startBackgroundMusic();
}

backgroundMusic.volume = 0.25;
backgroundMusic.addEventListener('loadedmetadata', function () {
    if (backgroundMusic.currentTime < MUSIC_START_TIME) {
        backgroundMusic.currentTime = Math.min(MUSIC_START_TIME, backgroundMusic.duration);
    }
});
backgroundMusic.addEventListener('ended', function () {
    if (musicEnabled) startBackgroundMusic();
});
backgroundMusic.addEventListener('error', function () {
    musicEnabled = false;
    updateMusicButton(false, 'Music unavailable');
    musicToggle.disabled = true;
});
musicToggle.addEventListener('click', function () {
    document.removeEventListener('click', startMusicOnFirstInteraction, true);

    if (musicEnabled) {
        musicEnabled = false;
        backgroundMusic.pause();
        updateMusicButton(false, '♪ Turn music on');
        return;
    }

    startBackgroundMusic();
});

function playWinChime() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return;

    const audioContext = new AudioContextConstructor();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const startTime = audioContext.currentTime;

    notes.forEach(function (frequency, index) {
        const oscillator = audioContext.createOscillator();
        const volume = audioContext.createGain();
        const noteStart = startTime + index * 0.12;

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, noteStart);
        volume.gain.setValueAtTime(0.0001, noteStart);
        volume.gain.exponentialRampToValueAtTime(0.12, noteStart + 0.02);
        volume.gain.exponentialRampToValueAtTime(0.0001, noteStart + 0.34);
        oscillator.connect(volume);
        volume.connect(audioContext.destination);
        oscillator.start(noteStart);
        oscillator.stop(noteStart + 0.35);
    });

    window.setTimeout(function () {
        audioContext.close();
    }, 1200);
}

function shuffleCards() {
    const shuffledSymbols = symbols.slice();

    for (let index = shuffledSymbols.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        const value = shuffledSymbols[index];
        shuffledSymbols[index] = shuffledSymbols[randomIndex];
        shuffledSymbols[randomIndex] = value;
    }

    cards.forEach(function (card, index) {
        card.dataset.symbol = shuffledSymbols[index];
        card.querySelector('span').textContent = '?';
        card.classList.remove('is-open', 'is-matched');
        card.setAttribute('aria-label', 'Hidden birthday card');
        card.setAttribute('aria-pressed', 'false');
        card.disabled = false;
    });
}

function flipCard(card) {
    card.classList.add('is-open');
    card.querySelector('span').textContent = card.dataset.symbol;
    card.setAttribute('aria-label', 'Birthday card: ' + card.dataset.symbol);
    card.setAttribute('aria-pressed', 'true');
}

function hideCard(card) {
    card.classList.remove('is-open');
    card.querySelector('span').textContent = '?';
    card.setAttribute('aria-label', 'Hidden birthday card');
    card.setAttribute('aria-pressed', 'false');
}

function showPrize() {
    prizeStep.classList.remove('hidden');
    letterStep.classList.add('hidden');
    prizeDialog.setAttribute('aria-labelledby', 'prizeTitle');
    prizeDialog.showModal();
    reclaimButton.focus();
}

cards.forEach(function (card) {
    card.addEventListener('click', function () {
        if (boardLocked || card.classList.contains('is-open') || card.classList.contains('is-matched')) {
            return;
        }

        flipCard(card);

        if (!firstCard) {
            firstCard = card;
            return;
        }

        secondCard = card;
        moves += 1;
        moveCount.textContent = String(moves);

        if (firstCard.dataset.symbol === secondCard.dataset.symbol) {
            firstCard.classList.add('is-matched');
            secondCard.classList.add('is-matched');
            firstCard.setAttribute('aria-label', 'Matched birthday card: ' + firstCard.dataset.symbol);
            secondCard.setAttribute('aria-label', 'Matched birthday card: ' + secondCard.dataset.symbol);
            firstCard.disabled = true;
            secondCard.disabled = true;
            matchedPairs += 1;
            pairCount.textContent = matchedPairs + ' of 3 pairs';
            firstCard = null;
            secondCard = null;

            if (matchedPairs === 3) {
                playWinChime();
                showPrize();
            }
            return;
        }

        boardLocked = true;
        mismatchTimeout = window.setTimeout(function () {
            hideCard(firstCard);
            hideCard(secondCard);
            firstCard = null;
            secondCard = null;
            boardLocked = false;
            mismatchTimeout = null;
        }, 800);
    });
});

reclaimButton.addEventListener('click', function () {
    prizeStep.classList.add('hidden');
    letterStep.classList.remove('hidden');
    prizeDialog.setAttribute('aria-labelledby', 'letterTitle');
    window.requestAnimationFrame(function () {
        letterStep.classList.add('is-open');
    });
    closeDialog.focus();
});

closeDialog.addEventListener('click', function () {
    prizeDialog.close();
});

prizeDialog.addEventListener('close', function () {
    prizeStep.classList.remove('hidden');
    letterStep.classList.add('hidden');
    letterStep.classList.remove('is-open');
    prizeDialog.setAttribute('aria-labelledby', 'prizeTitle');
});

resetButton.addEventListener('click', function () {
    window.clearTimeout(mismatchTimeout);
    firstCard = null;
    secondCard = null;
    matchedPairs = 0;
    moves = 0;
    boardLocked = false;
    pairCount.textContent = '0 of 3 pairs';
    moveCount.textContent = '0';
    shuffleCards();
});

document.addEventListener('click', startMusicOnFirstInteraction, true);
shuffleCards();
