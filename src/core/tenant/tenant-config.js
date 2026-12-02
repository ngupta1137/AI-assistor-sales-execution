// Tenant and customer configuration management.
// Allows launching with various enterprise customers by applying client-specific
// vocabulary, branding, catalog overrides, and custom governance rules without
// modifying underlying industry pack files.

const PACK_OVERRIDE_KEY = 'aia-pack-overrides-v1';

export class TenantConfigManager {
  constructor(defaultTenantId = 'standard') {
    this.tenantId = defaultTenantId;
    this.configs = new Map();
    this._version = 0;
    this._memPackMap = {};
    this.initDefaultConfig();
  }

  initDefaultConfig() {
    this.configs.set('standard', {
      tenantId: 'standard',
      name: 'Default Tenant',
      vocabOverrides: {},
      customRules: [],
      branding: {
        accentColor: null,
        companyName: null,
      },
    });
  }

  _loadPackMap() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PACK_OVERRIDE_KEY) : null;
      return raw ? JSON.parse(raw) : (this._memPackMap || {});
    } catch { return this._memPackMap || {}; }
  }

  _savePackMap(map) {
    this._version += 1;
    this._memPackMap = map;
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(PACK_OVERRIDE_KEY, JSON.stringify(map)); } catch { /* ignore storage restrictions */ }
  }

  getPackOverride(industryId) {
    if (!industryId) return {};
    return this._loadPackMap()[industryId] || {};
  }

  savePackOverride(industryId, patch) {
    if (!industryId) return;
    const all = this._loadPackMap();
    const cur = all[industryId] || {};
    all[industryId] = {
      vocab: { ...(cur.vocab || {}), ...(patch.vocab || {}) },
      offerings: patch.offerings !== undefined ? patch.offerings : (cur.offerings || []),
    };
    this._savePackMap(all);
  }

  clearPackOverride(industryId) {
    const all = this._loadPackMap();
    if (industryId) delete all[industryId];
    this._savePackMap(all);
  }

  versionKey(industryId) {
    const o = this.getPackOverride(industryId);
    return `${this._version}:${Object.keys(o.vocab || {}).length}:${(o.offerings || []).length}`;
  }

  registerTenant(config) {
    if (!config || !config.tenantId) throw new Error('Tenant config requires tenantId');
    this.configs.set(config.tenantId, {
      ...this.configs.get('standard'),
      ...config,
    });
  }

  getTenantConfig(tenantId = this.tenantId) {
    return this.configs.get(tenantId) || this.configs.get('standard');
  }

  setTenant(tenantId) {
    if (this.configs.has(tenantId)) {
      this.tenantId = tenantId;
    }
  }

  /**
   * Applies client-specific and local pack-editor overrides cleanly over an industry pack context.
   */
  applyTenantOverrides(baseContext) {
    const config = this.getTenantConfig();
    const ind = baseContext.industry;
    const packOv = ind ? this.getPackOverride(ind.id) : {};
    const mergedVocab = {
      ...(ind?.vocab || {}),
      ...(config?.vocabOverrides || {}),
      ...(packOv.vocab || {}),
    };
    let nextOfferings = ind?.offerings || [];
    if (Array.isArray(packOv.offerings) && packOv.offerings.length) {
      const seen = new Set(nextOfferings.map((o) => o.id));
      const extras = packOv.offerings.filter((o) => !seen.has(o.id));
      nextOfferings = nextOfferings.map((o) => {
        const ov = packOv.offerings.find((x) => x.id === o.id);
        return ov ? { ...o, ...ov } : o;
      }).concat(extras);
    }
    const existingRules = ind?.governance?.rules || [];
    const customRules = config?.customRules || [];
    baseContext.industry = {
      ...ind,
      vocab: mergedVocab,
      offerings: nextOfferings,
      ...(customRules.length ? { governance: { ...(ind.governance || {}), rules: [...existingRules, ...customRules] } } : {}),
    };
    return baseContext;
  }
}

let activeTenantManager = null;

export function getTenantManager() {
  if (!activeTenantManager) {
    activeTenantManager = new TenantConfigManager();
  }
  return activeTenantManager;
}

export function setTenantManager(manager) {
  activeTenantManager = manager;
}
