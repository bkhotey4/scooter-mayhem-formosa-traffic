// Step-by-step onboarding: one contextual tip card at a time
// (dismissed by actually doing the action), and NPC subtitles.
const STORAGE_KEY = 'smf_tutorial_v1';

export const TUTORIAL_STEPS = [
  {
    id: 'walk',
    title: '移動',
    keys: ['W', 'A', 'S', 'D'],
    text: '走路（W 前進、S 後退、A/D 轉身），按住 Shift 衝刺。',
    touch: { keys: ['催油門', '左轉', '右轉'], text: '按住「催油門」往前走，左右鍵轉身，「減速」後退。' },
    when: c => c.prologueStage === 'find_ming',
    done: c => c.walked > 6
  },
  {
    id: 'talk',
    title: '對話',
    keys: ['E'],
    text: '靠近頭上有光柱的人，按 E 跟他說話。',
    touch: { keys: ['對話'], text: '靠近頭上有光柱的人，按左下角「對話」跟他說話。' },
    when: c => c.prologueStage === 'find_ming' && c.mingDist < 6,
    done: c => c.prologueStage !== 'find_ming'
  },
  {
    id: 'board',
    title: '上車',
    keys: ['F'],
    text: '機車就在你面前，按 F 騎上車。',
    touch: { keys: ['上車'], text: '機車就在你面前，按左下角「上車」騎上去。' },
    when: c => c.prologueStage === 'board_scooter',
    done: c => !c.prologueActive
  },
  {
    id: 'throttle',
    title: '催油門',
    keys: ['W'],
    text: '按住 W 加速，放開會慢慢滑行。',
    touch: { keys: ['催油門'], text: '按住右下角「催油門」加速，放開會慢慢滑行。' },
    when: c => c.riding,
    done: c => c.kmh > 25
  },
  {
    id: 'steer',
    title: '轉彎',
    keys: ['A', 'D'],
    text: '左右轉向。速度越快，車身壓得越低。',
    touch: { keys: ['左轉', '右轉'], text: '左下角的按鍵轉向。速度越快，車身壓得越低。' },
    when: c => c.riding,
    done: c => c.steered > 1.2
  },
  {
    id: 'brake',
    title: '煞車',
    keys: ['S', '空白鍵'],
    text: 'S 減速。轉彎時按住油門和空白鍵甩尾，蓄滿後只放空白鍵加速。',
    touch: { keys: ['減速', '煞車'], text: '轉彎時按住「催油門」和「煞車／甩尾」，蓄滿後只放煞車加速。' },
    when: c => c.riding && c.kmh > 20,
    done: c => c.braked
  },
  {
    id: 'deliver',
    title: '交貨',
    keys: [],
    text: '跟著地上的箭頭騎到光柱，停穩在光柱裡就會交貨。',
    when: c => c.riding && c.delivering,
    done: c => c.ordersDone > 0
  },
  {
    id: 'chain',
    title: '炸街連段',
    keys: ['Shift'],
    text: '連續做特技（翹孤輪、鑽車縫、擦身而過）會疊倍率。連段結束才入袋，摔車就全部泡湯！',
    touch: { keys: ['翹孤輪'], text: '連續做特技（翹孤輪、鑽車縫、擦身而過）會疊倍率。連段結束才入袋，摔車就全部泡湯！' },
    when: c => c.chainCount >= 1,
    done: c => c.chainCount === 0 && c.tipAge > 3,
    sticky: true
  },
  {
    // Shown once, after a few seconds flat out: the default handling mode holds every
    // ride below its real top speed, and the switch is tucked away in the pause menu.
    id: 'fullpower',
    title: '還能更快',
    keys: ['Esc'],
    text: '這是「穩定輔助」的極速。想全開：按 Esc，把「操控：穩定輔助」切成「街機挑戰」。更快，也更容易打滑。',
    touch: { keys: ['選單'], text: '這是「穩定輔助」的極速。想全開：按「選單」，把「操控：穩定輔助」切成「街機挑戰」。更快，也更容易打滑。' },
    when: c => c.riding && c.capped >= 8,
    done: c => !c.comfortMode || c.shownFor > 10
  }
];

function loadDone() {
  try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); } catch (_) { return new Set(); }
}

function saveDone(set) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...set])); } catch (_) {}
}

export class TutorialGuide {
  constructor() {
    this.completed = loadDone();
    this.current = null;
    this.tipAge = 0;
    this.walked = 0;
    this.steered = 0;
    this.braked = false;
    this.lastPos = null;
    this.peakKmh = 0;
    this.capped = 0; // seconds spent flat out at the comfort-mode limit
    this.subtitleTimer = 0;
    this.greeted = false;
    this.buildDom();
  }

  buildDom() {
    if (typeof document === 'undefined' || !document.body?.appendChild) return;
    const tip = document.createElement('div');
    tip.className = 'tut-tip hidden';
    tip.innerHTML = '<div class="tut-tip-head"><span class="tut-tip-title"></span><button class="tut-tip-close" aria-label="關閉提示">×</button></div><div class="tut-tip-body"><span class="tut-keys"></span><span class="tut-text"></span></div>';
    tip.querySelector('.tut-tip-close').addEventListener('click', () => this.finish(this.current));

    const subtitle = document.createElement('div');
    subtitle.className = 'tut-subtitle hidden';

    document.body.append(tip, subtitle);
    this.dom = { tip, subtitle };
  }

  get allDone() {
    return TUTORIAL_STEPS.every(s => this.completed.has(s.id));
  }

  reset() {
    this.completed.clear();
    saveDone(this.completed);
  }

  say(speaker, text, seconds = 3.5) {
    if (!this.dom) return;
    this.dom.subtitle.innerHTML = '';
    const name = document.createElement('span');
    name.className = 'tut-speaker';
    name.textContent = `${speaker}：`;
    this.dom.subtitle.append(name, text);
    this.dom.subtitle.classList.remove('hidden');
    this.subtitleTimer = seconds;
  }

  finish(step) {
    if (!step) return;
    this.completed.add(step.id);
    saveDone(this.completed);
    this.current = null;
    this.dom?.tip.classList.add('hidden');
  }

  hide() {
    this.current = null;
    this.dom?.tip.classList.add('hidden');
  }

  show(step) {
    this.current = step;
    this.tipAge = 0;
    if (!this.dom) return;
    // Touch players see the on-screen button names instead of keyboard keys.
    const touch = step.touch && typeof document !== 'undefined' && document.body?.classList?.contains('touch-enabled');
    const view = touch ? step.touch : step;
    this.dom.tip.querySelector('.tut-tip-title').textContent = step.title;
    const keys = this.dom.tip.querySelector('.tut-keys');
    keys.innerHTML = '';
    view.keys.forEach(k => {
      const kbd = document.createElement('kbd');
      kbd.textContent = k;
      keys.append(kbd);
    });
    this.dom.tip.querySelector('.tut-text').textContent = view.text;
    this.dom.tip.classList.remove('hidden');
  }

  // Gathers per-frame facts the step predicates read; kept separate for testing.
  buildContext({ sandbox, controller, gameMode }, dt) {
    const onFoot = sandbox?.playerMode === 'on_foot';
    const pos = onFoot ? sandbox.footPos : controller.position;
    if (this.lastPos && pos) this.walked += onFoot ? pos.distanceTo(this.lastPos) : 0;
    this.lastPos = pos?.clone?.() || null;

    const kmh = controller.getSpeedKmH();
    const riding = !onFoot && !sandbox?.prologueActive;
    if (riding) {
      this.steered += Math.abs(controller.yawRate || 0) * dt;
      this.peakKmh = Math.max(this.peakKmh, kmh);
      if (this.peakKmh > 20 && kmh < 6) this.braked = true;
    }
    const comfortMode = controller.handlingMode === 'comfort';
    const comfortTop = controller.comfortTopSpeed?.() ?? Infinity;
    if (riding && comfortMode && controller.maxSpeed > comfortTop + 1 && controller.speed >= comfortTop - 0.5) this.capped += dt;

    const ming = sandbox?.quests?.find(q => q.id === 'ming_tea');
    return {
      prologueActive: !!sandbox?.prologueActive,
      prologueStage: sandbox?.prologueActive ? sandbox.prologueStage : 'completed',
      mingDist: ming && pos ? pos.distanceTo(ming.pos) : Infinity,
      riding,
      kmh,
      walked: this.walked,
      steered: this.steered,
      braked: this.braked,
      delivering: gameMode.state === 'DELIVERING',
      ordersDone: gameMode.streak + (gameMode.state === 'SUMMARY' ? 1 : 0),
      chainCount: gameMode.chainCount,
      capped: this.capped,
      // tipAge keeps counting while no tip is up, so a tip that times out needs its own clock
      shownFor: this.current ? this.tipAge : 0,
      comfortMode,
      tipAge: this.tipAge
    };
  }

  update(dt, ctxSources) {
    const c = this.buildContext(ctxSources, dt);
    // While the new-order popup is up the tip is hidden by CSS; don't age it.
    const popupOpen = typeof document !== 'undefined' && document.body?.classList?.contains('order-popup-open');
    if (!popupOpen) this.tipAge += dt;

    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.dom?.subtitle.classList.add('hidden');
    }

    if (!this.greeted && c.prologueStage === 'find_ming' && c.mingDist < 18) {
      this.greeted = true;
      this.say('表哥阿明', '欸！表弟！這裡啦！');
    }

    if (typeof document !== 'undefined' && document.body?.classList) {
      document.body.classList.toggle('hud-prologue', c.prologueActive);
    }

    if (this.current) {
      if (this.current.done(c)) this.finish(this.current);
      // Situation passed (e.g. walked away from Ming): hide, but show again when relevant.
      else if (!this.current.sticky && !this.current.when(c)) this.hide();
      return;
    }
    const next = TUTORIAL_STEPS.find(s => !this.completed.has(s.id) && s.when(c));
    if (next) {
      // A step already satisfied (e.g. returning players) completes silently.
      if (next.done(c)) this.finish(next);
      else this.show(next);
    }
  }
}
