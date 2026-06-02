(function() {
    'use strict';

    // ======================== STATE ========================

    const state = {
        skill: 5,
        score: 0,
        total: 0,
        correct: 0,
        streak: 0,
        maxStreak: 0,
        answered: false,
        currentQuestion: null,
    };

    // ======================== DOM REFS ========================

    const $ = id => document.getElementById(id);
    const equationDisplay = $('equationDisplay');
    const optionsContainer = $('optionsContainer');
    const feedback = $('feedback');
    const nextBtn = $('nextBtn');
    const resetBtn = $('resetBtn');
    const diffLabel = $('diffLabel');
    const diffDots = $('diffDots');
    const streakDisplay = $('streakDisplay');
    const scoreDisplay = $('scoreDisplay');
    const totalDisplay = $('totalDisplay');
    const correctPct = $('correctPct');
    const questionCounter = $('questionCounter');
    const typeBadge = $('typeBadge');
    const questionText = $('questionText');

    // ======================== HELPERS ========================

    function randInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function randBool() {
        return Math.random() < 0.5;
    }

    function shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = randInt(0, i);
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function fmtNumber(n) {
        return n < 0 ? `\u2212${Math.abs(n)}` : `${n}`;
    }

    function formatEquation(a, b, c) {
        const parts = [];

        if (a === 1) parts.push('x\u00B2');
        else if (a === -1) parts.push('\u2212x\u00B2');
        else parts.push(`${a}x\u00B2`);

        if (b !== 0) {
            const absB = Math.abs(b);
            const bStr = absB === 1 ? 'x' : `${absB}x`;
            if (b > 0) parts.push(`+ ${bStr}`);
            else parts.push(`\u2212 ${bStr}`);
        }

        if (c !== 0) {
            if (c > 0) parts.push(`+ ${c}`);
            else parts.push(`\u2212 ${Math.abs(c)}`);
        }

        return parts.join(' ') + ' = 0';
    }

    // ======================== BASE EQUATION GENERATOR ========================

    function baseEquation(skill, opts = {}) {
        const {
            sameParity = false,
            allowNegativeA = false,
            minRoot = -9,
            maxRoot = 9,
        } = opts;

        if (skill <= 3) {
            const r = randInt(2, 8);
            let a = 1;
            if (allowNegativeA && randBool()) a = -1;
            return { a, b: 0, c: -r * r, roots: [-r, r].sort((x, y) => x - y) };
        }

        let r1, r2;
        do {
            r1 = randInt(minRoot, maxRoot);
            r2 = randInt(minRoot, maxRoot);
        } while (
            r1 === 0 || r2 === 0 || r1 === r2 ||
            r1 + r2 === 0 ||
            (sameParity && (r1 % 2 !== r2 % 2))
        );

        let a;
        if (skill <= 6) a = 1;
        else if (skill <= 8) a = randInt(2, 3);
        else a = randInt(2, 5);

        if (allowNegativeA && randBool()) a = -a;

        const [lo, hi] = r1 < r2 ? [r1, r2] : [r2, r1];
        return { a, b: -a * (r1 + r2), c: a * r1 * r2, roots: [lo, hi] };
    }

    // ======================== DISTRACTORS ========================

    function singleDistractors(correct, count = 3) {
        const seen = new Set([correct]);
        const res = [];
        const candidates = [
            -correct, correct + 1, correct - 1,
            correct + 2, correct - 2,
            correct + 3, correct - 3,
            correct + 5, correct - 5,
            -(correct + 1), -(correct - 1),
        ];
        for (const v of candidates) {
            if (!seen.has(v) && v !== 0) {
                seen.add(v);
                res.push(v);
            }
            if (res.length >= count) break;
        }
        while (res.length < count) {
            const v = correct + randInt(-10, 10);
            if (!seen.has(v) && v !== 0) { seen.add(v); res.push(v); }
        }
        return res;
    }

    function pairDistractors(correctPair) {
        const [x, y] = correctPair;
        const seen = new Set([`${x},${y}`]);
        const res = [];
        const candidates = [
            [-x, y], [x, -y], [-x, -y],
            [x + 1, y], [x - 1, y],
            [x, y + 1], [x, y - 1],
            [x + 1, y - 1], [x - 1, y + 1],
            [x + 2, y], [x, y + 2],
        ];
        for (const [a, b] of candidates) {
            const key = `${a},${b}`;
            if (!seen.has(key)) { seen.add(key); res.push([a, b]); }
            if (res.length >= 3) break;
        }
        while (res.length < 3) {
            const a = x + randInt(-5, 5);
            const b = y + randInt(-5, 5);
            const key = `${a},${b}`;
            if (!seen.has(key) && a !== 0 && b !== 0) { seen.add(key); res.push([a, b]); }
        }
        return res;
    }

    function rootDistractors(roots) {
        const [r1, r2] = roots;
        const correctKey = `${r1},${r2}`;
        const seen = new Set([correctKey]);
        const res = [];
        const candidates = [
            [-r1, -r2], [-r2, -r1],
            [r1 + 1, r2 - 1], [r1 - 1, r2 + 1],
            [r1 + 2, r2 - 1], [r1 - 2, r2 + 2],
            [r1 + 1, r2], [r1, r2 + 1],
            [r1 - 1, r2], [r1, r2 - 1],
            [-r1, r2], [r1, -r2],
            [r1 + 2, r2], [r1, r2 + 2],
        ];
        for (const [a, b] of candidates) {
            const [lo, hi] = a <= b ? [a, b] : [b, a];
            const key = `${lo},${hi}`;
            if (!seen.has(key) && lo !== hi && lo !== 0 && hi !== 0) {
                seen.add(key);
                res.push([lo, hi]);
            }
            if (res.length >= 3) break;
        }
        while (res.length < 3) {
            const a = randInt(-9, 9);
            const b = randInt(-9, 9);
            const [lo, hi] = a <= b ? [a, b] : [b, a];
            const key = `${lo},${hi}`;
            if (!seen.has(key) && lo !== hi && lo !== 0 && hi !== 0) {
                seen.add(key);
                res.push([lo, hi]);
            }
        }
        return res;
    }

    // ======================== QUESTION GENERATORS ========================

    const TYPE_NAMES = {
        solve: '\u0423\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u0435',
        'vieta-sum': '\u0422\u0435\u043E\u0440\u0435\u043C\u0430 \u0412\u0438\u0435\u0442\u0430',
        'vieta-prod': '\u0422\u0435\u043E\u0440\u0435\u043C\u0430 \u0412\u0438\u0435\u0442\u0430',
        discriminant: '\u0414\u0438\u0441\u043A\u0440\u0438\u043C\u0438\u043D\u0430\u043D\u0442',
        vertex: '\u041F\u0430\u0440\u0430\u0431\u043E\u043B\u0430',
        branches: '\u041F\u0430\u0440\u0430\u0431\u043E\u043B\u0430',
    };

    function genSolve(skill) {
        const eq = baseEquation(skill);
        const dist = rootDistractors(eq.roots);
        const opts = [{ d: `${fmtNumber(eq.roots[0])}; ${fmtNumber(eq.roots[1])}`, c: true }];
        dist.forEach(d => opts.push({ d: `${fmtNumber(d[0])}; ${fmtNumber(d[1])}`, c: false }));
        return { type: 'solve', equation: eq, question: '\u0420\u0435\u0448\u0438\u0442\u0435 \u0443\u0440\u0430\u0432\u043D\u0435\u043D\u0438\u0435:', options: shuffle(opts) };
    }

    function genVietaSum(skill) {
        const eq = baseEquation(skill);
        const sum = -eq.b / eq.a;
        const dist = singleDistractors(sum);
        const opts = [{ d: fmtNumber(sum), c: true }];
        dist.forEach(v => opts.push({ d: fmtNumber(v), c: false }));
        return { type: 'vieta-sum', equation: eq, question: '\u041D\u0430\u0439\u0434\u0438\u0442\u0435 \u0441\u0443\u043C\u043C\u0443 \u043A\u043E\u0440\u043D\u0435\u0439 (\u043F\u043E \u0442\u0435\u043E\u0440\u0435\u043C\u0435 \u0412\u0438\u0435\u0442\u0430):', options: shuffle(opts) };
    }

    function genVietaProd(skill) {
        const eq = baseEquation(skill);
        const prod = eq.c / eq.a;
        const dist = singleDistractors(prod);
        const opts = [{ d: fmtNumber(prod), c: true }];
        dist.forEach(v => opts.push({ d: fmtNumber(v), c: false }));
        return { type: 'vieta-prod', equation: eq, question: '\u041D\u0430\u0439\u0434\u0438\u0442\u0435 \u043F\u0440\u043E\u0438\u0437\u0432\u0435\u0434\u0435\u043D\u0438\u0435 \u043A\u043E\u0440\u043D\u0435\u0439 (\u043F\u043E \u0442\u0435\u043E\u0440\u0435\u043C\u0435 \u0412\u0438\u0435\u0442\u0430):', options: shuffle(opts) };
    }

    function genDiscriminant(skill) {
        const eq = baseEquation(skill);
        const D = eq.b * eq.b - 4 * eq.a * eq.c;
        const dist = singleDistractors(D);
        const opts = [{ d: fmtNumber(D), c: true }];
        dist.forEach(v => opts.push({ d: fmtNumber(v), c: false }));
        return { type: 'discriminant', equation: eq, question: '\u041D\u0430\u0439\u0434\u0438\u0442\u0435 \u0434\u0438\u0441\u043A\u0440\u0438\u043C\u0438\u043D\u0430\u043D\u0442:', options: shuffle(opts) };
    }

    function genVertex(skill) {
        const eq = baseEquation(skill, { sameParity: true });
        const x0 = -eq.b / (2 * eq.a);
        const y0 = eq.a * x0 * x0 + eq.b * x0 + eq.c;
        const dist = pairDistractors([x0, y0]);
        const opts = [{ d: `x\u2080 = ${fmtNumber(x0)}, y\u2080 = ${fmtNumber(y0)}`, c: true }];
        dist.forEach(([a, b]) => opts.push({ d: `x\u2080 = ${fmtNumber(a)}, y\u2080 = ${fmtNumber(b)}`, c: false }));
        return { type: 'vertex', equation: eq, question: '\u041D\u0430\u0439\u0434\u0438\u0442\u0435 \u043A\u043E\u043E\u0440\u0434\u0438\u043D\u0430\u0442\u044B \u0432\u0435\u0440\u0448\u0438\u043D\u044B \u043F\u0430\u0440\u0430\u0431\u043E\u043B\u044B:', options: shuffle(opts) };
    }

    function genBranches(skill) {
        const eq = baseEquation(skill, { allowNegativeA: true });
        const up = eq.a > 0;
        const opts = [
            { d: '\u0412\u0432\u0435\u0440\u0445', c: up },
            { d: '\u0412\u043D\u0438\u0437', c: !up },
            { d: '\u0412\u043B\u0435\u0432\u043E', c: false },
            { d: '\u0412\u043F\u0440\u0430\u0432\u043E', c: false },
        ];
        return { type: 'branches', equation: eq, question: '\u041A\u0443\u0434\u0430 \u043D\u0430\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u044B \u0432\u0435\u0442\u0432\u0438 \u043F\u0430\u0440\u0430\u0431\u043E\u043B\u044B?', options: shuffle(opts) };
    }

    const generators = [genSolve, genVietaSum, genVietaProd, genDiscriminant, genVertex, genBranches];

    function pickGenerator() {
        if (state.total < 3) {
            const order = [genSolve, genVietaSum, genDiscriminant];
            return order[state.total];
        }
        return generators[randInt(0, generators.length - 1)];
    }

    // ======================== UI UPDATES ========================

    function updateDifficulty() {
        const s = state.skill;
        let label, cls;
        if (s <= 3) { label = '\u041B\u0451\u0433\u043A\u0438\u0439'; cls = 'easy'; }
        else if (s <= 6) { label = '\u0421\u0440\u0435\u0434\u043D\u0438\u0439'; cls = 'medium'; }
        else if (s <= 8) { label = '\u0421\u043B\u043E\u0436\u043D\u044B\u0439'; cls = 'hard'; }
        else { label = '\u042D\u043A\u0441\u043F\u0435\u0440\u0442'; cls = 'expert'; }

        diffLabel.textContent = label;
        diffLabel.className = 'diff-value ' + cls;

        const dots = diffDots.querySelectorAll('.dot');
        dots.forEach((dot, i) => dot.classList.toggle('active', i < s));

        const cnt = streakDisplay.querySelector('.count');
        cnt.textContent = state.streak;
        streakDisplay.classList.toggle('active', state.streak >= 2);
    }

    function updateStats() {
        scoreDisplay.textContent = state.score;
        totalDisplay.textContent = state.total;
        correctPct.textContent = state.total === 0 ? '0%' : Math.round(state.correct / state.total * 100) + '%';
    }

    // ======================== LOAD QUESTION ========================

    function loadQuestion() {
        state.answered = false;
        nextBtn.classList.remove('show');

        const gen = pickGenerator();
        const q = gen(state.skill);
        state.currentQuestion = q;

        equationDisplay.textContent = formatEquation(q.equation.a, q.equation.b, q.equation.c);
        equationDisplay.className = 'equation fade-in';
        questionText.textContent = q.question;
        typeBadge.textContent = TYPE_NAMES[q.type] || '';

        const letters = ['A', 'B', 'C', 'D'];
        const buttons = optionsContainer.querySelectorAll('.option-btn');
        buttons.forEach((btn, i) => {
            const opt = q.options[i];
            btn.innerHTML = `<span class="idx">${letters[i]}</span>${opt.d}`;
            btn.dataset.correct = opt.c ? 'true' : 'false';
            btn.className = 'option-btn';
            btn.disabled = false;
        });

        feedback.className = 'feedback';
        feedback.style.display = 'none';
        questionCounter.textContent = `\u0412\u043E\u043F\u0440\u043E\u0441 ${state.total + 1}`;
        updateDifficulty();
        updateStats();
    }

    // ======================== ANSWER HANDLER ========================

    function handleAnswer(btn) {
        if (state.answered || btn.disabled) return;
        state.answered = true;
        state.total++;

        const isCorrect = btn.dataset.correct === 'true';
        const buttons = optionsContainer.querySelectorAll('.option-btn');
        buttons.forEach(b => { b.disabled = true; });
        buttons.forEach(b => {
            if (b.dataset.correct === 'true') b.classList.add('correct');
        });

        if (isCorrect) {
            btn.classList.add('correct', 'bounce');
            state.score += Math.max(1, state.skill);
            state.correct++;
            state.streak++;
            if (state.streak > state.maxStreak) state.maxStreak = state.streak;
            state.skill = Math.min(10, state.skill + 1);
            feedback.textContent = '\u2705 \u0412\u0435\u0440\u043D\u043E! \u041C\u043E\u043B\u043E\u0434\u0435\u0446!';
            feedback.className = 'feedback correct show';
        } else {
            btn.classList.add('wrong', 'shake');
            state.streak = 0;
            state.skill = Math.max(1, state.skill - 1);
            const correctBtn = Array.from(buttons).find(b => b.dataset.correct === 'true');
            const correctText = correctBtn ? correctBtn.textContent.replace(/^[A-D]/, '').trim() : '\u2014';
            feedback.textContent = `\u274C \u041D\u0435\u0432\u0435\u0440\u043D\u043E. \u041F\u0440\u0430\u0432\u0438\u043B\u044C\u043D\u044B\u0439 \u043E\u0442\u0432\u0435\u0442: ${correctText}`;
            feedback.className = 'feedback wrong show';
        }

        updateDifficulty();
        updateStats();
        nextBtn.classList.add('show');
    }

    // ======================== RESET ========================

    function resetGame() {
        state.skill = 5;
        state.score = 0;
        state.total = 0;
        state.correct = 0;
        state.streak = 0;
        state.answered = false;
        state.currentQuestion = null;
        loadQuestion();
        updateStats();
    }

    // ======================== SETUP ========================

    function setup() {
        const buttons = optionsContainer.querySelectorAll('.option-btn');
        buttons.forEach(btn => {
            btn.addEventListener('click', () => handleAnswer(btn));
        });
        nextBtn.addEventListener('click', loadQuestion);
        resetBtn.addEventListener('click', resetGame);

        document.addEventListener('keydown', (e) => {
            if (e.key >= '1' && e.key <= '4') {
                const idx = parseInt(e.key) - 1;
                const btns = optionsContainer.querySelectorAll('.option-btn');
                if (btns[idx] && !btns[idx].disabled) btns[idx].click();
            }
            if (e.key === 'Enter' || e.key === ' ') {
                if (nextBtn.classList.contains('show')) nextBtn.click();
            }
        });
    }

    // ======================== INIT ========================

    loadQuestion();
    setup();
})();
