// ====== GLOBAL STATE ======
let UNIT_DATA = [];
const appState = {
  currentPage: 'home',
  currentUnitId: null,
  mode: 'normal',
  flashcardIndex: 0,
  viewedFlashcards: new Set(),
  questionIndex: 0,
  userInteracted: false,
  currentOptions: [],
  currentCorrectIndex: -1,
  
  scriptAnswers: {},
  activeScriptKey: null,
  activeBlankElement: null,
  conversationAnswers: {}
};

// ====== DOM ELEMENTS ======
const screens = {
  home: document.getElementById('screen-home'),
  flashcards: document.getElementById('screen-flashcards'),
  game: document.getElementById('screen-game'),
  quiz: document.getElementById('screen-quiz'),
  script: document.getElementById('screen-script'),
  conversation: document.getElementById('screen-conversation')
};

const titleText = document.getElementById('titleText');
const backBtn = document.getElementById('backBtn');
const homeBtn = document.getElementById('homeBtn');
const unitGrid = document.getElementById('unitGrid');
const loadError = document.getElementById('loadError');

// Flashcards
const flashcardImage = document.getElementById('flashcardImage');
const flashcardWordEl = document.getElementById('flashcardWord');
const flashcardProgressEl = document.getElementById('flashcardProgress');
const flashcardPlayBtn = document.getElementById('flashcardPlayBtn');
const flashcardPrevBtn = document.getElementById('flashcardPrevBtn');
const flashcardNextBtn = document.getElementById('flashcardNextBtn');
const flashcardStartGameBtn = document.getElementById('flashcardStartGameBtn');

// Game
const gameQuestionCounterEl = document.getElementById('gameQuestionCounter');
const gamePlaySentenceBtn = document.getElementById('gamePlaySentenceBtn');
const gameOptionsGrid = document.getElementById('gameOptionsGrid');
const gameFeedbackEl = document.getElementById('gameFeedback');
const gameNextPhaseBtn = document.getElementById('gameNextPhaseBtn');
const gamePromptEl = document.getElementById('gamePrompt');

// Quiz Elements
const quizImageContainer = document.getElementById('quizImageContainer');
const quizQuestionList = document.getElementById('quizQuestionList');
const quizNextBtn = document.getElementById('quizNextBtn');
const quizHintBox = document.getElementById('quizHintBox');
const quizHintText = document.getElementById('quizHintText');

// Script / Conversation Containers
const scriptContainer = document.getElementById('scriptContainer');
const conversationContainer = document.getElementById('conversationContainer');
const choiceRow = document.getElementById('choiceRow');
const scriptNextBtn = document.getElementById('scriptNextBtn');
const editScriptBtn = document.getElementById('editScriptBtn');
const backToHomeBtn = document.getElementById('backToHomeBtn');

// Script/Conversation Images
const scriptImageWrapper = document.getElementById('scriptImageWrapper');
const scriptImage = document.getElementById('scriptImage');
const conversationImageWrapper = document.getElementById('conversationImageWrapper');
const conversationImage = document.getElementById('conversationImage');

// Audio (reused)
const wordAudio = new Audio();
const sentenceAudio = new Audio();

// ====== HELPERS ======
function getCurrentUnit() {
  return UNIT_DATA.find((u) => u.id === appState.currentUnitId);
}

function setScreen(page) {
  Object.values(screens).forEach((el) => el.classList.remove('active'));
  screens[page].classList.add('active');
  appState.currentPage = page;

  // Header controls
  if (page === 'home') {
    backBtn.style.visibility = 'hidden';
  } else {
    backBtn.style.visibility = 'visible';
  }

  if (page === 'home') {
    homeBtn.style.visibility = 'hidden';
  } else {
    homeBtn.style.visibility = 'visible';
    homeBtn.textContent = 'ホーム';
  }

  // Title
  if (page === 'home') {
    titleText.textContent = 'Everyday Words';
  } else {
    const unit = getCurrentUnit();
    titleText.textContent = unit ? `Unit ${unit.id}: ${unit.name}` : 'Everyday Words';
  }
}

function navigateBack() {
  const page = appState.currentPage;
  if (page === 'flashcards') {
    setScreen('home');
  } else if (page === 'game') {
    setScreen('flashcards');
  } else if (page === 'quiz') { 
    setScreen('game');
  } else if (page === 'script') {
    setScreen('quiz');        
  } else if (page === 'conversation') {
    setScreen('script');
  } else {
    setScreen('home');
  }
}

function markUserInteraction() {
  appState.userInteracted = true;
}

function safePlay(audioElement) {
  if (!audioElement || !audioElement.src) return;
  audioElement.currentTime = 0;
  const playPromise = audioElement.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {});
  }
}

// ====== HOME / UNITS ======
function renderUnitGrid() {
  unitGrid.innerHTML = '';
  UNIT_DATA.forEach((unit) => {
    const card = document.createElement('div');
    card.className = 'unit-card';

    // 1. Create a "Header" container
    const header = document.createElement('div');
    header.className = 'unit-header'; 

    // 2. Create Icon
    const icon = document.createElement('div');
    icon.className = 'unit-card-icon';
    icon.textContent = unit.icon || '📚';

    // 3. Create Title
    const title = document.createElement('div');
    title.className = 'unit-card-title';
    title.textContent = `Unit ${unit.id}: ${unit.name}`;

    // 4. Put Icon and Title into the Header (Side-by-Side)
    header.appendChild(icon);
    header.appendChild(title);

    // 5. Create Buttons (Bottom Row)
    const btnContainer = document.createElement('div');
    btnContainer.className = 'unit-buttons';

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'btn btn-primary';
    startBtn.textContent = 'レッスンをはじめる';
    startBtn.addEventListener('click', () => {
      markUserInteraction();
      appState.mode = 'normal';
      startUnit(unit.id);
    });

    const reviewBtn = document.createElement('button');
    reviewBtn.type = 'button';
    reviewBtn.className = 'btn btn-secondary';
    reviewBtn.textContent = '復習する';
    reviewBtn.addEventListener('click', () => {
      markUserInteraction();
      appState.mode = 'review';
      startUnit(unit.id);
    });

    btnContainer.appendChild(startBtn);
    btnContainer.appendChild(reviewBtn);

    // 6. Add everything to the Card
    card.appendChild(header);      // Top Row
    card.appendChild(btnContainer); // Bottom Row

    unitGrid.appendChild(card);
  });
}

function startUnit(unitId) {
  appState.currentUnitId = unitId;
  appState.flashcardIndex = 0;
  appState.viewedFlashcards = new Set();
  appState.questionIndex = 0;
  appState.scriptAnswers = {}; 
  appState.activeScriptKey = null;

  updateFlashcardScreen(true);
  setScreen('flashcards');
}

// ====== FLASHCARDS ======
function updateFlashcardScreen(autoPlay) {
  const unit = getCurrentUnit();
  if (!unit || !unit.optionBank) return;

  const cards = unit.optionBank;
  const index = appState.flashcardIndex;
  
  if (index >= cards.length) {
    appState.flashcardIndex = 0;
    return;
  }

  const card = cards[index];
  const word = card.word || card.label.split(' ')[0]; 
  
  flashcardImage.src = card.image;
  flashcardImage.alt = word;
  flashcardWordEl.textContent = word;
  flashcardProgressEl.textContent = `Word ${index + 1} of ${cards.length}`;
  
  // 1. Lock navigation initially
  flashcardNextBtn.disabled = true;

  // 2. Hide "Start Game" button by default (unless we unlock it below)
  flashcardStartGameBtn.style.display = 'none';

  if (card.wordAudio) {
    wordAudio.src = card.wordAudio;
    
    // 3. Audio Ended Listener
    wordAudio.onended = () => {
      // Unlock Next Button
      flashcardNextBtn.disabled = false;

      // Check if this is the FINAL card
      const isLastCard = (index === cards.length - 1);
      if (isLastCard) {
        flashcardStartGameBtn.style.display = 'inline-flex';
        flashcardStartGameBtn.disabled = false;
      }
    };
    
    wordAudio.onerror = () => {
      console.warn("Audio failed to load");
      flashcardNextBtn.disabled = false;
    };

  } else {
    wordAudio.src = '';
    flashcardNextBtn.disabled = false;
    
    if (index === cards.length - 1) {
      flashcardStartGameBtn.style.display = 'inline-flex';
      flashcardStartGameBtn.disabled = false;
    }
  }

  appState.viewedFlashcards.add(index);

  if (autoPlay && appState.userInteracted && wordAudio.src) {
    safePlay(wordAudio);
  }
}

function changeFlashcard(delta) {
  const unit = getCurrentUnit();
  if (!unit || !unit.optionBank) return;
  
  const cards = unit.optionBank;
  let newIndex = appState.flashcardIndex + delta;
  if (newIndex < 0) newIndex = 0;
  if (newIndex >= cards.length) newIndex = cards.length - 1;
  appState.flashcardIndex = newIndex;
  updateFlashcardScreen(true);
}

function checkFlashcardsCompletion() {
  const unit = getCurrentUnit();
  if (!unit || !unit.optionBank) return;
  
  const cards = unit.optionBank;
  const allViewed = appState.viewedFlashcards.size >= cards.length;
  flashcardStartGameBtn.disabled = !allViewed;
}

// ====== GAME PHASE ======
function getQuestionWithRandomOptions(unit, question) {
  const allOptions = unit.optionBank || [];
  const correct = allOptions.find((o) => o.id === question.correctOptionId);
  if (!correct) return { options: [], correctIndex: -1 };

  const distractors = allOptions.filter((o) => o.id !== correct.id);
  const shuffledDistractors = [...distractors].sort(() => Math.random() - 0.5);
  const selectedDistractors = shuffledDistractors.slice(0, 3);
  const combined = [correct, ...selectedDistractors];

  const shuffledCombined = combined
    .map((opt) => ({ opt, sortKey: Math.random() }))
    .sort((a, b) => a.sortKey - b.sortKey)
    .map((x) => x.opt);

  const correctIndex = shuffledCombined.findIndex((o) => o.id === correct.id);
  return { options: shuffledCombined, correctIndex };
}

function startGamePhase() {
  appState.questionIndex = 0;
  renderGameQuestion();
  setScreen('game');
}

function renderGameQuestion() {
  const unit = getCurrentUnit();
  if (!unit) return;

  const rawQuestion = unit.questions[appState.questionIndex];
  const { options, correctIndex } = getQuestionWithRandomOptions(unit, rawQuestion);

  appState.currentOptions = options;
  appState.currentCorrectIndex = correctIndex;

  gameQuestionCounterEl.textContent =
    `Question ${appState.questionIndex + 1} of ${unit.questions.length}`;
  gamePromptEl.textContent = '音声を聞いて、正しい絵をえらびましょう.';
  gameFeedbackEl.textContent = '';
  gameFeedbackEl.className = 'feedback';

  sentenceAudio.src = rawQuestion.sentenceAudio;

  gameOptionsGrid.innerHTML = '';
  options.forEach((opt, i) => {
    const optionCard = document.createElement('button');
    optionCard.type = 'button';
    optionCard.className = 'option-card';

    const img = document.createElement('img');
    img.src = opt.image;
    img.alt = opt.label;

    const label = document.createElement('div');
    label.className = 'option-card-label';
    label.textContent = opt.word;

    optionCard.appendChild(img);
    optionCard.appendChild(label);

    optionCard.addEventListener('click', () => {
      markUserInteraction();
      handleGameOptionClick(i);
    });

    gameOptionsGrid.appendChild(optionCard);
  });

  gameNextPhaseBtn.style.display = 'none';

  if (appState.userInteracted) {
    safePlay(sentenceAudio);
  }
}

function handleGameOptionClick(clickedIndex) {
  const unit = getCurrentUnit();
  if (!unit) return;

  const correct = clickedIndex === appState.currentCorrectIndex;

  if (correct) {
    gameFeedbackEl.textContent = 'Correct!';
    gameFeedbackEl.className = 'feedback correct';
    disableOptionsTemporarily();

    const isLast = appState.questionIndex >= unit.questions.length - 1;
    
    if (isLast) {
      // --- END OF GAME LOGIC ---
      setTimeout(() => {
        gameFeedbackEl.textContent = 'Good job!';
        
        if (appState.mode === 'review') {
          gameNextPhaseBtn.textContent = "おわる";
        } else {
          gameNextPhaseBtn.textContent = "つぎ→";
        }

        gameNextPhaseBtn.style.display = 'inline-flex';
        enableOptions();
      }, 500);
      
    } else {
      // --- NEW: MISSING LOGIC TO GO TO NEXT QUESTION ---
      setTimeout(() => {
        appState.questionIndex++; // Go to next index
        renderGameQuestion();     // Render the next question
        enableOptions();          // Unlock buttons
      }, 1000); // Wait 1 second so user sees "Correct!"
    }

  } else {
    gameFeedbackEl.textContent = 'Try again!';
    gameFeedbackEl.className = 'feedback wrong';
  }
}

function disableOptionsTemporarily() {
  Array.from(gameOptionsGrid.children).forEach((btn) => btn.classList.add('disabled'));
}
function enableOptions() {
  Array.from(gameOptionsGrid.children).forEach((btn) => btn.classList.remove('disabled'));
}

// ====== QUIZ PHASE ======

function startQuizPhase() {
  const unit = getCurrentUnit();
  
  if (!unit || !unit.quizPhase) {
    startScriptPhase(); 
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  
  const box = document.createElement('div');
  box.className = 'modal-box';
  
  box.innerHTML = `
    <span class="modal-icon">🙋</span>
    <div class="modal-text">コーチをよぼう！</div>
    <button class="btn btn-primary" id="modalOkBtn" style="width: 100%;">
      OK
    </button>
  `;

  overlay.appendChild(box);
  document.body.appendChild(overlay);

  const okBtn = box.querySelector('#modalOkBtn');
  okBtn.addEventListener('click', () => {
    document.body.removeChild(overlay);
    
    setScreen('quiz');
    
    quizImageContainer.innerHTML = '';
    quizImageContainer.className = 'quiz-image-container';

    let images = [];
    if (Array.isArray(unit.quizPhase.images)) {
      images = unit.quizPhase.images;
    } else if (unit.quizPhase.image) {
      images = [unit.quizPhase.image]; 
    }

    if (images.length > 1) {
      quizImageContainer.classList.add('multi-grid');
    }

    images.forEach((src, index) => {
      const card = document.createElement('div');
      card.className = 'quiz-image-card';

      const label = document.createElement('div');
      label.className = 'quiz-label';
      label.textContent = `Picture ${index + 1}`;

      const img = document.createElement('img');
      img.src = src;
      img.alt = `Quiz Image ${index + 1}`;

      card.appendChild(label);
      card.appendChild(img);
      quizImageContainer.appendChild(card);
    });
    
    quizQuestionList.innerHTML = '';
    unit.quizPhase.questions.forEach(qText => {
      const li = document.createElement('li');
      li.textContent = qText;
      quizQuestionList.appendChild(li);
    });

    if (unit.quizPhase.hint) {
    quizHintText.textContent = unit.quizPhase.hint;
    quizHintBox.style.display = 'flex';
  } else {
    quizHintBox.style.display = 'none';
  }

  });
}

// ====== DYNAMIC SCRIPT PHASE ======

function startScriptPhase() {
  const unit = getCurrentUnit();
  if (!unit || !unit.conversation) return;

  setScreen('script');
  
  if (unit.conversation.image) {
    scriptImage.src = unit.conversation.image;
    scriptImageWrapper.style.display = 'block';
  } else {
    scriptImageWrapper.style.display = 'none';
  }

  appState.activeScriptKey = null;
  renderScriptLines(unit.conversation.script, scriptContainer, 'edit');
  choiceRow.innerHTML = '';
  updateScriptNextButton();
}

function startConversationPhase() {
  const unit = getCurrentUnit();
  if (!unit || !unit.conversation) return;

  setScreen('conversation');

  if (unit.conversation.image) {
    conversationImage.src = unit.conversation.image;
    conversationImageWrapper.style.display = 'block';
  } else {
    conversationImageWrapper.style.display = 'none';
  }

  renderScriptLines(unit.conversation.script, conversationContainer, 'view');
}

function renderScriptLines(script, container, mode) {
  container.innerHTML = '';

  script.forEach((line, lineIndex) => {
    const row = document.createElement('div');
    row.className = 'script-row';

    // 1. Name Tag (e.g. "Coach:")
    const avatar = document.createElement('div');
    avatar.className = 'script-avatar';
    if (line.speaker === 'Student' || line.speaker === 'Me') {
        avatar.classList.add('student');
    }
    // Add the colon here
    avatar.textContent = line.speaker + ":"; 
    
    const bubble = document.createElement('div');
    bubble.className = 'script-bubble';

    // 2. Parse text for [blanks]
    const parts = line.text.split(/(\[.*?\])/g);
    let blankIndex = 0;

    parts.forEach(part => {
      if (part.startsWith('[') && part.endsWith(']')) {
        const key = part.slice(1, -1);
        const uniqueId = `${lineIndex}-${blankIndex}`;
        blankIndex++;

        if (mode === 'edit') {
          // --- EDIT MODE: Input Box + Clear Button ---
          
          const wrapper = document.createElement('div');
          wrapper.className = 'script-input-wrapper';

          // A. The Input Field
          const input = document.createElement('input');
          input.type = 'text';
          input.className = 'script-input-dynamic';
          input.dataset.key = key;
          input.dataset.uniqueId = uniqueId;
          
          // Load saved answer
          if (appState.conversationAnswers[uniqueId]) {
             input.value = appState.conversationAnswers[uniqueId];
          }

          // EVENT: When clicking/focusing, show the options below
          input.addEventListener('focus', () => {
             appState.activeBlankElement = input; // Track this input
             handleBlankClick(input, key);
          });

          // EVENT: As user types, save the text immediately
          input.addEventListener('input', (e) => {
             appState.conversationAnswers[uniqueId] = e.target.value;
             updateScriptNextButton();
          });

          // B. The Red X Button
          const clearBtn = document.createElement('button');
          clearBtn.className = 'blank-clear';
          clearBtn.textContent = '✕';
          clearBtn.type = 'button';
          
          // Clear Logic
          clearBtn.addEventListener('click', (e) => {
            e.preventDefault(); // prevent losing focus immediately
            input.value = '';
            delete appState.conversationAnswers[uniqueId];
            updateScriptNextButton();
            input.focus(); // keep focus so options stay
          });

          wrapper.appendChild(input);
          wrapper.appendChild(clearBtn);
          bubble.appendChild(wrapper);
          
        } else {
          // --- VIEW MODE (Final Page) ---
          // Just show the text underlined or highlighted
          const span = document.createElement('span');
          span.style.fontWeight = "bold";
          span.style.color = "#1c5fd9";
          span.style.textDecoration = "underline";
          
          const savedAnswer = appState.conversationAnswers[uniqueId];
          span.textContent = savedAnswer || '______';
          
          bubble.appendChild(span);
        }

      } else {
        bubble.appendChild(document.createTextNode(part));
      }
    });

    row.appendChild(avatar);
    row.appendChild(bubble);
    container.appendChild(row);
  });
}

function handleBlankClick(element, key) {
  const unit = getCurrentUnit();
  if (!unit || !unit.conversation) return;

  appState.activeBlankElement = element; 
  appState.activeScriptKey = key;

  const options = unit.conversation.answerBanks[key] || [];

  choiceRow.innerHTML = '';
  options.forEach(optText => {
    const btn = document.createElement('div');
    btn.className = 'choice-btn';
    
    // 1. Try to find an image for this word
    const imgSrc = findImageForWord(optText);
    if (imgSrc) {
      const img = document.createElement('img');
      img.src = imgSrc;
      btn.appendChild(img);
    }

    // 2. Add the text
    const span = document.createElement('span');
    span.textContent = optText;
    btn.appendChild(span);
    
    btn.addEventListener('click', () => handleScriptOptionClick(optText));
    choiceRow.appendChild(btn);
  });
}

function handleScriptOptionClick(text) {
  const element = appState.activeBlankElement; // This is now an <input>
  
  if (element) {
    // 1. Update Input Value
    element.value = text;
    
    // 2. Save to State
    const uniqueId = element.dataset.uniqueId;
    if (uniqueId) {
      appState.conversationAnswers[uniqueId] = text;
    }

    // 3. Clear buttons? 
    // Usually nice to keep them open in case they want to switch, 
    // but clearing them is cleaner UI.
    choiceRow.innerHTML = '';
    
    updateScriptNextButton();
  }
}

function setActiveScriptKey(key, choices) {
  appState.activeScriptKey = key;

  document.querySelectorAll('.script-blank').forEach(el => el.classList.remove('focused'));
  const activeBlank = document.getElementById(`blank-${key}`);
  if (activeBlank) activeBlank.classList.add('focused');

  renderChoices(key, choices);
}

function renderChoices(key, choices) {
  choiceRow.innerHTML = '';
  if (!choices) return;

  const unit = getCurrentUnit();

  choices.forEach(choiceItem => {
    const text = (typeof choiceItem === 'object') ? choiceItem.text : choiceItem;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-btn';
    
    let imageSrc = null;
    
    if (unit.optionBank) {
      const match = unit.optionBank.find(opt => 
        opt.word.toLowerCase() === text.toLowerCase() || 
        opt.label.toLowerCase() === text.toLowerCase()
      );
      if (match) {
        imageSrc = match.image;
      }
    }

    if (imageSrc) {
      const img = document.createElement('img');
      img.src = imageSrc;
      img.alt = text;
      btn.appendChild(img);
    } 

    const span = document.createElement('span');
    span.textContent = text;
    btn.appendChild(span);
    
    if (appState.scriptAnswers[key] === text) {
      btn.classList.add('selected');
    }

    btn.addEventListener('click', () => {
      markUserInteraction();
      appState.scriptAnswers[key] = text;
      
      const input = document.getElementById(`input-${key}`);
      const wrapper = document.getElementById(`wrapper-${key}`);
      
      if (input) input.value = text;
      if (wrapper) wrapper.classList.add('has-value');

      renderChoices(key, choices);
      updateScriptNextButton();
    });

    choiceRow.appendChild(btn);
  });
}

function highlightMatchingChoice(typedValue) {
  Array.from(choiceRow.children).forEach(btn => {
    if (btn.textContent === typedValue) {
      btn.classList.add('selected');
    } else {
      btn.classList.remove('selected');
    }
  });
}

function updateScriptNextButton() {
  const allBlanks = document.querySelectorAll('.script-input');
  
  let allFilled = true;
  allBlanks.forEach(b => {
    if (!b.classList.contains('filled')) {
      allFilled = false;
    }
  });

  scriptNextBtn.disabled = !allFilled;
}

function findImageForWord(word) {
  const unit = getCurrentUnit();
  if (!unit || !unit.optionBank) return null;
  
  const match = unit.optionBank.find(opt => 
    opt.word.toLowerCase() === word.toLowerCase() || 
    opt.label.toLowerCase() === word.toLowerCase()
  );
  
  return match ? match.image : null;
}

// ====== EVENT LISTENERS ======
backBtn.addEventListener('click', () => { markUserInteraction(); navigateBack(); });
homeBtn.addEventListener('click', () => { markUserInteraction(); setScreen('home'); });

flashcardPlayBtn.addEventListener('click', () => { markUserInteraction(); safePlay(wordAudio); });
flashcardPrevBtn.addEventListener('click', () => { markUserInteraction(); changeFlashcard(-1); });
flashcardNextBtn.addEventListener('click', () => { markUserInteraction(); changeFlashcard(1); });
flashcardStartGameBtn.addEventListener('click', () => { markUserInteraction(); startGamePhase(); });

gamePlaySentenceBtn.addEventListener('click', () => { markUserInteraction(); safePlay(sentenceAudio); });
gameNextPhaseBtn.addEventListener('click', () => { 
  markUserInteraction(); 
  if (appState.mode === 'review') {
    setScreen('home');
  } else {
    startQuizPhase(); 
  }
});
quizNextBtn.addEventListener('click', () => { markUserInteraction(); startScriptPhase();});

scriptNextBtn.addEventListener('click', () => { markUserInteraction(); startConversationPhase(); });
editScriptBtn.addEventListener('click', () => { markUserInteraction(); setScreen('script'); });
backToHomeBtn.addEventListener('click', () => { markUserInteraction(); setScreen('home'); });

// ====== LOAD JSON & INIT ======
async function loadUnits() {
  try {
    const res = await fetch('units.json');
    if (!res.ok) throw new Error('Network response was not ok');
    const data = await res.json();
    UNIT_DATA = data.units || [];
    renderUnitGrid();
    setScreen('home');
  } catch (err) {
    console.error('Error loading units.json:', err);
    loadError.style.display = 'block';
  }
}

loadUnits();