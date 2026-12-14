// Main story: Ming phones in between deliveries and points the player at the
// existing NPC quests one after another, so they read as a storyline.
export const STORY_CHAPTERS = [
  {
    id: 'ch1_tea',
    trigger: c => c.ordersDone >= 1,
    questId: 'ming_tea',
    objective: '回阿明改裝車行接急件',
    call: [
      '表弟！第一單送得不錯喔！',
      '我這邊有一箱特級茶葉要急送，有空回車行找我！'
    ]
  },
  {
    id: 'ch2_xiaomei',
    trigger: c => c.questDone('ming_tea'),
    questId: 'xiaomei_betelnut',
    objective: '去雙子星檳榔攤找小美',
    call: [
      '茶葉準時送到，客人超滿意！',
      '對了，檳榔攤的小美在找可靠的外送員，去幫她一下啦。'
    ]
  },
  {
    id: 'ch3_race',
    trigger: c => c.questDone('xiaomei_betelnut'),
    questId: 'strong_race',
    objective: '去北邊找過彎王阿強單挑',
    call: [
      '欸，北宜過彎王阿強聽說你很會騎……',
      '他在北邊等你，說要跟你單挑。別給表哥漏氣啊！'
    ]
  },
  {
    id: 'ch4_finale',
    trigger: c => c.questDone('strong_race'),
    objective: '',
    reward: 1000,
    call: [
      '你贏了阿強？！整個西門町都在傳！',
      '表弟，你現在就是西門町車神！這 $1000 是表哥請你的！'
    ]
  }
];

export class StoryDirector {
  constructor({ sandbox, gameMode, tutorial, sound, isHeld = () => false }) {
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

  get chapter() {
    return STORY_CHAPTERS[this.chapterIdx] || null;
  }

  context() {
    const quests = this.sandbox?.quests || [];
    return {
      ordersDone: this.gameMode.ordersCompleted || 0,
      questDone: id => !!quests.find(q => q.id === id)?.completed
    };
  }

  // Ring, then play the lines as subtitles; the objective appears when the call ends.
  async startCall(chapter) {
    this.calling = true;
    this.dom?.call.classList.remove('hidden');
    this.sound?.playAppNotification?.();
    await this.wait(1200);
    this.dom?.call.classList.add('answered');
    for (const line of chapter.call) {
      this.tutorial?.say('表哥阿明', line, 3.2);
      await this.wait(3300);
    }
    this.dom?.call.classList.add('hidden');
    this.dom?.call.classList.remove('answered');
    if (chapter.reward && this.gameMode) {
      this.gameMode.totalEarnings += chapter.reward;
      this.sound?.playCelebrationChime?.();
    }
    this.activeObjective = chapter.questId ? chapter : null;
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
    if (this.activeObjective && quests.find(q => q.id === this.activeObjective.questId)?.completed) {
      this.activeObjective = null;
    }

    // Player already did this chapter's quest on their own: skip the stale call.
    while (this.chapter?.questId && this.context().questDone(this.chapter.questId)) this.chapterIdx++;

    const ch = this.chapter;
    const canRing = !this.calling && this.callCooldown <= 0 && state === 'DELIVERING' && !this.sandbox?.prologueActive
      && !(typeof document !== 'undefined' && document.body?.classList?.contains('order-popup-open'));
    if (ch && canRing && ch.trigger(this.context())) {
      this.chapterIdx++;
      this.startCall(ch);
    }
    this.renderObjective(playerPos);
  }

  renderObjective(playerPos) {
    if (!this.dom) return;
    const obj = this.activeObjective;
    const quest = obj && this.sandbox?.quests?.find(q => q.id === obj.questId);
    const busy = !!this.sandbox?.activeQuest;
    const show = !!quest && !busy && this.gameMode.state === 'DELIVERING';
    this.dom.objective.classList.toggle('hidden', !show);
    if (!show) return;
    const dist = playerPos ? Math.round(Math.hypot(playerPos.x - quest.pos.x, playerPos.z - quest.pos.z)) : 0;
    this.dom.objective.textContent = `📖 主線：${obj.objective} · ${dist}m`;
  }
}
