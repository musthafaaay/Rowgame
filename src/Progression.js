const SAVE_KEY = 'city-drive-3d-save';
const levelNeed = level => 240 + (level - 1) * 120;

export class Progression {
  constructor(onLevelUp = () => {}) {
    this.onLevelUp = onLevelUp;
    let save = {};
    try { save = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch { /* ignore malformed save */ }
    this.level = Math.max(1, save.level || 1);
    this.xp = Math.max(0, save.xp || 0);
    this.credits = Math.max(0, save.credits || 0);
    this.totalDistance = Math.max(0, save.totalDistance || 0);
    this.discovered = new Set(save.discovered || []);
    this.cleanDistance = 0;
  }

  get nextLevelXp() { return levelNeed(this.level); }

  addXp(amount, reason = '') {
    this.xp += Math.max(0, Math.round(amount));
    let leveled = false;
    while (this.xp >= levelNeed(this.level)) {
      this.xp -= levelNeed(this.level);
      this.level++;
      leveled = true;
      this.onLevelUp(this.level);
    }
    this.save();
    return { leveled, amount: Math.round(amount), reason };
  }

  addCredits(amount) { this.credits += amount; this.save(); }

  recordDistance(meters, collision = false) {
    if (meters <= 0) return;
    this.totalDistance += meters;
    this.cleanDistance = collision ? 0 : this.cleanDistance + meters;
    if (collision) { this.addXp(0); return; }
    this.save();
  }

  discover(zone) {
    if (this.discovered.has(zone)) return false;
    this.discovered.add(zone); this.save(); return true;
  }

  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level: this.level, xp: this.xp, credits: this.credits, totalDistance: this.totalDistance, discovered: [...this.discovered] })); } catch { /* storage may be disabled */ }
  }
}

export const xpForNextLevel = levelNeed;
