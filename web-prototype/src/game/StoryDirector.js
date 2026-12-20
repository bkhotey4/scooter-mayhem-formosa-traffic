import { STORY_CALLS, MING_REACTIONS, reactionFor, tauntFor, weatherReaction, COUNTY_TIPS, RESUME_LINE, rivalStage, ringCheer, crewResultLine, deckThought, stationGreeting, arrivalLine, COUNTY_SPECIALS, localsReaction, LOCALS_ALL_REWARD, STORY_ACTS, storyAct, endgameHint, STREET_FAVOR_COUNT } from './StoryScript.js';
import { storyPlaces } from './CountyPlaces.js';

// Main story: Ming phones in between deliveries and points the player at the
// existing NPC quests one after another, so they read as a storyline.
// The words live in StoryScript.js and follow the picked county's place names.
export const STORY_CHAPTERS = [
  { id: 'ch1_tea', trigger: c => c.ordersDone >= 1, questId: 'ming_tea' },
  { id: 'ch2_xiaomei', trigger: c => c.questDone('ming_tea'), questId: 'xiaomei_betelnut' },
  { id: 'ch3_race', trigger: c => c.questDone('xiaomei_betelnut'), questId: 'strong_race' },
  { id: 'ch4_finale', trigger: c => c.questDone('strong_race'), reward: 1000 },
  // Act 2: the mechanic's errand, then Ah-Qiang asking for help. Both quests
  // only appear once the race is won (quest.requires in TaiwanSandboxSystem).
  { id: 'act2_guoshi', trigger: c => c.ordersSinceFinale >= 1, questId: 'guoshi_wolf' },
  { id: 'act2_convoy', trigger: c => c.questDone('guoshi_wolf'), questId: 'crew_convoy' },
  // Act 3: an out-of-town crew boss; Ah-Qiang himself makes the call.
  { id: 'act3_leopard', trigger: c => c.questDone('crew_convoy'), questId: 'leopard_race' },
  // Epilogue: after a couple more orders as the town's champion, Ming points
  // at the outer ring time trial so the story hands over to the open world.
  { id: 'ch5_ring', trigger: c => c.questDone('leopard_race') && c.ordersSinceFinale >= 2, skip: c => c.ringLaps >= 1 || c.noRing, goal: { x: 0, z: -540, radius: 40 } },
  // Ending: a finished ring lap (whenever it was ridden) closes the story.
  { id: 'ch6_legend', trigger: c => c.ringLaps >= 1 && c.ordersSinceFinale >= 1, reward: 2000 }
];

// The story carries over between sessions: chapter, finished quests and
// rematch rounds, and the one-off lines already said.
const SAVE_KEY = 'formosa.story.v1';
function defaultStorage() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } }

export class StoryDirector {
  constructor({ sandbox, gameMode, tutorial, sound, isHeld = () => false, storage = defaultStorage() }) {
    this.storage = storage;
    this.sandbox = sandbox;
    // While a menu or result dialog is up the call holds: no new subtitle lines.
    this.isHeld = isHeld;
    this.gameMode = gameMode;
    this.tutorial = tutorial;
    this.sound = sound;
    this.chapterIdx = 0;
    this.calling = false;
    this.callCooldown = 0;
    this.activeObjective = null;
    this.buildDom();
    this.load();
  }

  snapshot() {
    const quests = {};
    for (const q of this.sandbox?.quests || []) if (q.completed && q.id !== 'county_special') quests[q.id] = q.rematchRound || 0;
    const favors = this.sandbox?.quests?.find(q => q.id === 'street_favor')?.favorIdx || 0;
    const local = Object.keys(this.sandbox?.quests?.find(q => q.id === 'county_special')?.doneIn || {});
    const since = this.context().ordersSinceFinale;
    const arc = this.sandbox?.quests?.find(q => q.id === 'xiaomei_betelnut')?.arcStep || 0;
    const rivals = this.gameMode?.rivalTally;
    return {
      ...(arc ? { arc } : {}),
      ...(favors ? { favors } : {}),
      ...(local.length ? { local } : {}),
      ...(rivals && Object.keys(rivals).length ? { rivals } : {}),
      chapter: this.chapterIdx,
      next: STORY_CHAPTERS[this.chapterIdx]?.id || 'end',
      quests,
      sinceFinale: since < 0 ? null : since,
      said: [...(this.said || [])],
      tipped: [...(this.tippedCounties || [])]
    };
  }

  // Written only when something changed (checked about once a second).
  save() {
    if (!this.storage) return;
    const json = JSON.stringify(this.snapshot());
    if (json === this.savedJson) return;
    this.savedJson = json;
    try { this.storage.setItem(SAVE_KEY, json); } catch { /* stays for this session */ }
  }

  load() {
    let data = null;
    try { data = JSON.parse(this.storage?.getItem(SAVE_KEY) || 'null'); } catch { /* start over */ }
    if (!data || typeof data !== 'object') return;
    // Quests in order, so Xiaomei's offer is worked out after the race's result is known.
    const order = [...(this.sandbox?.quests || [])].sort((a, b) => (a.id === 'xiaomei_betelnut') - (b.id === 'xiaomei_betelnut'));
    for (const q of order) {
      if (q.id === 'street_favor') {
        q.favorIdx = Math.max(0, Math.floor(Number(data.favors) || 0));
        this.sandbox.applyFavor?.(q);
        continue;
      }
      if (q.id === 'county_special') {
        // The counties whose own quest is done; `completed` is for the county being ridden.
        q.doneIn = Object.fromEntries((Array.isArray(data.local) ? data.local : []).map(id => [id, true]));
        q.completed = !!q.doneIn[this.sandbox.storyPlaces?.id];
        continue;
      }
      if (!(q.id in (data.quests || {}))) continue;
      q.completed = true;
      if (q.id === 'xiaomei_betelnut') q.arcStep = Math.max(0, Number(data.arc) || 0);
      // A-Bao offers rematches after his race, also in saves made before he did.
      const round = Number(data.quests[q.id]) || (q.id === 'leopard_race' ? 1 : 0);
      if (round) { q.rematchRound = round; this.sandbox.applyRematch?.(q); }
    }
    // Saved by the next chapter's id. Saves from before act 2 only have the
    // index: anything past the finale goes to act 2, which is new to them.
    const byId = data.next === 'end' ? STORY_CHAPTERS.length : STORY_CHAPTERS.findIndex(c => c.id === data.next);
    const legacy = Math.min(4, Math.max(0, Number(data.chapter) || 0));
    this.chapterIdx = data.next && byId >= 0 ? byId : legacy;
    if (data.sinceFinale != null) this.ordersAtFinale = (this.gameMode.ordersCompleted || 0) - (Number(data.sinceFinale) || 0);
    if (data.rivals && typeof data.rivals === 'object' && this.gameMode) this.gameMode.rivalTally = JSON.parse(JSON.stringify(data.rivals));
    this.said = new Set(Array.isArray(data.said) ? data.said : []);
    this.tippedCounties = new Set(Array.isArray(data.tipped) ? data.tipped : []);
    // The last call's objective is still open: show it again without replaying the call.
    const last = STORY_CHAPTERS[this.chapterIdx - 1];
    if (last?.goal || (last?.questId && !this.context().questDone(last.questId))) this.activeObjective = this.placed(last);
    if (this.chapterIdx > 0) this.resumed = true;
  }

  // Forget the saved story.
  resetProgress() {
    try { this.storage?.removeItem(SAVE_KEY); } catch { /* nothing saved */ }
    this.savedJson = null;
  }

  // The pause menu's "restart story": back to before Ming's first call.
  // Money, level and gear are the career's and are not touched.
  restart() {
    this.resetProgress();
    this.sandbox?.resetQuests?.();
    this.chapterIdx = 0;
    this.ordersAtFinale = undefined;
    this.activeObjective = null;
    this.said = new Set();
    this.tippedCounties = new Set();
    if (this.gameMode) this.gameMode.rivalTally = {};
    this.pending = [];
    this.resumed = false;
    this.milestones = null;
    this.fiveStarRun = 0;
    this.callCooldown = 6;
  }

  buildDom() {
    if (typeof document === 'undefined' || !document.body?.appendChild) return;
    const call = document.createElement('div');
    call.className = 'story-call hidden';
    call.innerHTML = '<span class="story-call-icon">📞</span><span class="story-call-text"><b>表哥阿明</b> 來電中</span>';
    const objective = document.createElement('div');
    objective.className = 'story-objective hidden';
    document.body.append(call, objective);
    this.dom = { call, objective };
  }

  // Place names for the picked county; main.js sets this on county change.
  get places() {
    return this._places || storyPlaces('TAIPEI');
  }

  set places(p) {
    this._places = p;
  }

  // A chapter's call lines and objective, in the current county's names.
  script(chapter) {
    return STORY_CALLS[chapter.id](this.places);
  }

  get chapter() {
    return STORY_CHAPTERS[this.chapterIdx] || null;
  }

  context() {
    const quests = this.sandbox?.quests || [];
    const ordersDone = this.gameMode.ordersCompleted || 0;
    return {
      ordersDone,
      ordersSinceFinale: this.ordersAtFinale === undefined ? -1 : ordersDone - this.ordersAtFinale,
      ringLaps: this.ringRace?.laps || 0,
      noRing: !!this.noRing, // a district without the ring road
      questDone: id => !!quests.find(q => q.id === id)?.completed
    };
  }

  // Ring, then play the lines as subtitles; the objective appears when the call ends.
  async startCall(chapter) {
    this.calling = true;
    // Usually Ming; a chapter can name another caller for the banner.
    const who = this.dom?.call.querySelector('b');
    if (who) who.textContent = this.script(chapter).caller || '表哥阿明';
    this.dom?.call.classList.remove('hidden');
    this.sound?.playAppNotification?.();
    await this.wait(1200);
    this.dom?.call.classList.add('answered');
    for (const line of this.script(chapter).call) {
      // Longer lines stay up longer; a line may name another speaker.
      const text = line.text || line;
      const secs = Math.max(3.2, text.length * 0.13);
      this.tutorial?.say(line.who || '表哥阿明', text, secs);
      await this.wait(secs * 1000 + 100);
    }
    this.dom?.call.classList.add('hidden');
    this.dom?.call.classList.remove('answered');
    if (chapter.reward && this.gameMode) {
      this.gameMode.totalEarnings += chapter.reward;
      this.sound?.playCelebrationChime?.();
    }
    this.activeObjective = chapter.questId || chapter.goal ? this.placed(chapter) : null;
    this.calling = false;
    this.callCooldown = 6;
  }

  // Waits ms of un-held time, so a call doesn't talk over the pause menu.
  wait(ms) {
    return new Promise(resolve => {
      let left = ms;
      const step = 100;
      const tick = () => {
        if (!this.isHeld()) left -= step;
        if (left <= 0) resolve();
        else setTimeout(tick, step);
      };
      setTimeout(tick, step);
    });
  }

  update(dt, playerPos) {
    const state = this.gameMode.state;
    this.callCooldown = Math.max(0, this.callCooldown - dt);

    const quests = this.sandbox?.quests || [];
    const obj = this.activeObjective;
    if (obj?.questId && quests.find(q => q.id === obj.questId)?.completed) this.activeObjective = null;
    if (obj?.goal && playerPos && Math.hypot(playerPos.x - obj.goal.x, playerPos.z - obj.goal.z) < obj.goal.radius) {
      this.activeObjective = null;
    }

    this.watchShift(state);

    // Player already did this chapter's quest on their own: skip the stale call.
    while ((this.chapter?.questId && this.context().questDone(this.chapter.questId)) || this.chapter?.skip?.(this.context())) this.chapterIdx++;

    const ch = this.chapter;
    const canRing = !this.calling && this.callCooldown <= 0 && state === 'DELIVERING' && !this.sandbox?.prologueActive
      && !(typeof document !== 'undefined' && document.body?.classList?.contains('order-popup-open'));
    const quiet = canRing && !(ch && ch.trigger(this.context()));
    this.watchWeather();
    this.watchMilestones();
    this.watchLocals();
    this.saveClock = (this.saveClock || 0) + dt;
    if (this.saveClock >= 1) { this.saveClock = 0; this.save(); }
    if (quiet && this.resumed) {
      // Back in a saved story: one line from Ming to say where things stand.
      this.resumed = false;
      const obj = this.activeObjective;
      this.tutorial?.say('表哥阿明（訊息）', RESUME_LINE(obj ? this.script(obj).objective : ''), 4.5);
      this.callCooldown = 8;
    } else if (quiet && this.pending?.length) {
      // A queued item is a key into Ming's reactions, or a ready { who, text } line.
      const item = this.pending.shift();
      const line = typeof item === 'object' ? item : MING_REACTIONS(this.places)[item];
      const text = line.text || line;
      this.tutorial?.say(line.who || '表哥阿明（訊息）', text, Math.max(4, text.length * 0.13));
      this.callCooldown = 8;
    } else if (quiet && this.context().ordersDone >= 1) {
      // First ride in a county (after the first order, so the tutorial goes first).
      this.tippedCounties ??= new Set();
      const id = this.places.id;
      if (COUNTY_TIPS[id] && !this.tippedCounties.has(id)) {
        this.tippedCounties.add(id);
        this.tutorial?.say('表哥阿明（訊息）', COUNTY_TIPS[id], 4);
        this.callCooldown = 8;
      }
    }
    if (ch && canRing && ch.trigger(this.context())) {
      this.chapterIdx++;
      if (ch.id === 'ch4_finale') this.ordersAtFinale = this.context().ordersDone;
      this.startCall(ch);
    }
    this.renderObjective(playerPos);
  }

  // Notice finished and failed orders; queue one of Ming's one-off texts.
  watchShift(state) {
    const gm = this.gameMode;
    this.said ??= new Set();
    this.fiveStarRun ??= 0;
    const raceDone = this.context().questDone('strong_race');
    // Ming's text first, then (before the race) Ah-Qiang's own call about it.
    const queue = key => {
      this.queueOnce(key);
      this.queueOnce(tauntFor(key, raceDone));
    };
    if (gm.lastOrder && gm.lastOrder !== this.seenOrder) {
      this.seenOrder = gm.lastOrder;
      this.fiveStarRun = gm.lastOrder.stars >= 5 ? this.fiveStarRun + 1 : 0;
      queue(reactionFor('order', {
        ...gm.lastOrder,
        ordersDone: gm.ordersCompleted || 0,
        fiveStarRun: this.fiveStarRun,
        raceDone,
        allied: this.context().questDone('crew_convoy')
      }));
    }
    // The crew member from a 搶單 order has the last word, after Ming.
    const settle = () => {
      if (!gm.lastRival || gm.lastRival === this.seenRival) return;
      this.seenRival = gm.lastRival;
      const line = crewResultLine(gm.lastRival.who, gm.lastRival.playerWon, gm.lastRival.tally);
      if (line) (this.pending ??= []).push(line);
    };
    settle();
    if (gm.lastFail && gm.lastFail !== this.seenFail) {
      this.seenFail = gm.lastFail;
      this.fiveStarRun = 0;
      queue(reactionFor('fail', { ...gm.lastFail, allied: this.context().questDone('crew_convoy') }));
    }
  }

  // Pause menu line: the act, and what to do next (or that Ming will call).
  progressLine() {
    const id = this.chapter?.id || 'end';
    // The chapter that last rang decides the act while its objective is open.
    const open = this.activeObjective;
    const act = storyAct(open ? open.id : id);
    const todo = open ? this.script(open).objective : id === 'end' ? this.endgameHint() : id === 'ch6_legend' ? '跑完一圈外環挑戰' : '再送幾單，等表哥來電';
    // Once one county's own quest is done, the count rides along (pause menu only).
    const { done, total } = this.localProgress();
    return `📖 ${STORY_ACTS[act]}：${todo}${done ? ` · 在地任務 ${done}/${total}` : ''}`;
  }

  endgameHint() {
    const quest = id => this.sandbox?.quests?.find(q => q.id === id);
    const local = quest('county_special');
    return endgameHint(this.places, {
      arcStep: quest('xiaomei_betelnut')?.arcStep || 0,
      localOpen: !!local && !local.unavailable && !local.doneIn?.[this.places.id]
    });
  }

  // How many counties' own quests are done, of how many are written.
  localProgress() {
    const doneIn = this.sandbox?.quests?.find(q => q.id === 'county_special')?.doneIn || {};
    const ids = Object.keys(COUNTY_SPECIALS);
    return { done: ids.filter(id => doneIn[id]).length, total: ids.length };
  }

  // Ming's word at the halfway mark and when every county is done (with a red envelope).
  watchLocals() {
    const { done, total } = this.localProgress();
    const key = localsReaction(done, total);
    if (!key || this.said?.has(key)) return;
    if (key === 'locals_all') {
      // No halfway remark after the fact.
      (this.said ??= new Set()).add('locals_half');
      this.pending = (this.pending || []).filter(k => k !== 'locals_half');
      this.gameMode.totalEarnings = (this.gameMode.totalEarnings || 0) + LOCALS_ALL_REWARD;
    }
    this.queueOnce(key);
  }

  // Story beats that earn an achievement, reported once when they happen
  // in this session (not again when a save is loaded).
  watchMilestones() {
    const c = this.context();
    const local = this.localProgress();
    const now = { STORY_RACE: c.questDone('strong_race'), STORY_CREW: c.questDone('crew_convoy'), STORY_LEGEND: this.chapterIdx >= STORY_CHAPTERS.length, STORY_LOCALS: local.total > 0 && local.done >= local.total, STORY_FAVORS: (this.sandbox?.quests?.find(q => q.id === 'street_favor')?.favorIdx || 0) >= STREET_FAVOR_COUNT };
    this.milestones ??= { ...now };
    for (const [id, done] of Object.entries(now)) {
      if (done && !this.milestones[id]) this.onMilestone?.(id);
      this.milestones[id] = done;
    }
  }

  // Story flags for lines outside the quests (station, viewing deck, arrivals).
  flags() {
    const c = this.context(), mode = this.weather?.();
    return {
      raceDone: c.questDone('strong_race'), convoyDone: c.questDone('crew_convoy'), leopardDone: c.questDone('leopard_race'),
      shopOpen: (this.sandbox?.quests?.find(q => q.id === 'xiaomei_betelnut')?.arcStep || 0) >= 3,
      rain: !!mode?.rain, night: !!mode?.night
    };
  }
  deckThought(tower) { return deckThought(this.places, tower, this.flags()); }
  stationGreeting() { return stationGreeting(this.places, this.flags()); }
  // The train has arrived in the county the story's places now name: queue a message from home.
  onArrival() {
    this.said ??= new Set();
    const line = arrivalLine(this.places, this.flags(), this.said);
    if (!line) return;
    this.said.add(line.key);
    (this.pending ??= []).push({ who: line.who, text: line.text });
  }

  // Where the story stands with Ah-Qiang's crew (for 搶單 lines).
  rivalStage() {
    const c = this.context();
    return rivalStage({ raceDone: c.questDone('strong_race'), convoyDone: c.questDone('crew_convoy') });
  }

  // The crew's cheer at a ring checkpoint, once they are friends; else null.
  // A chapter with its goal where this map has it (`goals`: { chapterId: { x, z, radius } },
  // set by the app on a real district, whose ring start is not the original city's).
  placed(chapter) {
    const goal = chapter?.goal && this.goals?.[chapter.id];
    return goal ? { ...chapter, goal } : chapter;
  }

  ringCheer(kind, index, record) {
    if (!this.context().questDone('crew_convoy')) return null;
    // The lap's own number of checkpoints (its list also holds the start and the finish).
    const total = Math.max(0, (this.ringRace?.checkpoints?.length || 0) - 2);
    return ringCheer(this.places, kind, index, record, total);
  }

  // Each one-off line plays once per session, in the order it was earned.
  queueOnce(key) {
    this.said ??= new Set();
    this.pending ??= [];
    if (!key || this.said.has(key)) return;
    this.said.add(key);
    this.pending.push(key);
  }

  // The first time it rains, storms or gets late, Ming texts about it.
  // Waits for the first order so the opening stays quiet.
  watchWeather() {
    const mode = this.weather?.();
    if (mode === this.seenWeather || !(this.gameMode.ordersCompleted >= 1)) return;
    this.seenWeather = mode;
    this.queueOnce(weatherReaction(mode));
  }

  renderObjective(playerPos) {
    if (!this.dom) return;
    const delivering = this.gameMode.state === 'DELIVERING';
    const dist = to => (playerPos && to ? Math.round(Math.hypot(playerPos.x - to.x, playerPos.z - to.z)) : 0);

    // A quest run in progress: who it's for, where to, and the clock.
    const run = this.sandbox?.activeQuest;
    if (run && this.gameMode.state !== 'START' && this.gameMode.state !== 'GAME_OVER') {
      const secs = Math.max(0, Math.ceil(this.sandbox.questTimer || 0));
      this.dom.objective.classList.remove('hidden');
      this.dom.objective.classList.toggle('urgent', secs <= 10);
      this.dom.objective.textContent = `🎯 ${run.npcName}：${run.targetName || '目的地'} · ${dist(run.targetPos)}m · ⏱ ${secs}s`;
      return;
    }
    this.dom.objective.classList.remove('urgent');

    const obj = this.activeObjective;
    const quest = obj?.questId && this.sandbox?.quests?.find(q => q.id === obj.questId);
    const to = quest ? quest.pos : obj?.goal;
    const show = !!to && delivering;
    this.dom.objective.classList.toggle('hidden', !show);
    if (!show) return;
    this.dom.objective.textContent = `📖 主線：${this.script(obj).objective} · ${dist(to)}m`;
  }
}
