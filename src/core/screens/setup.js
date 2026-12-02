// Demo setup: pick industry, country and persona. Full product name lives here.

import { esc, icon } from '../ui.js';
import { PERSONA_INFO, PERSONAS, personasFor, titleFor, personFor } from '../personas.js';
import { UI_LANGUAGES, getActiveLang, tr } from '../i18n.js';

export function render({ app, INDUSTRIES, COUNTRIES, buildContext }) {
  const s = app.ui.setup || (app.ui.setup = {
    industry: app.config?.industryId || '', country: app.config?.countryId || '', persona: app.config?.persona || 'rep', prepared: app.config?.prepared || '', color: app.config?.color || '', channel: app.config?.channel || 'modern', rtm: app.config?.rtm || 'dsd',
  });
  const ready = s.industry && s.country;
  const activeLang = app.ui?.lang || getActiveLang(app, s.country);
  let preview = `<p class="signin">${esc(tr('Choose an industry and a country to start.', activeLang))}</p>`;
  let ctx = null;
  if (ready) {
    ctx = buildContext(s.industry, s.country, activeLang);
    if (!personasFor(ctx.industry).includes(s.persona)) s.persona = 'rep';
    const who = personFor(ctx, s.persona);
    preview = `<p class="signin">Signs in as <b>${esc(who.name)}</b>, ${esc(ctx.t(who.title))}, ${esc(ctx.data.city.name)}</p>`;
  }
  const check = icon('check', 14);
  const tiles = INDUSTRIES.map((ind) => `<li>
    <button class="choice tile${s.industry === ind.id ? ' on' : ''}" data-act="setup-industry" data-id="${ind.id}" style="--tile:${ind.accent}" aria-pressed="${s.industry === ind.id}">
      <span class="tile-ic">${icon(ind.icon, 20)}</span>
      <span class="txt"><b class="tile-name">${esc(ind.name)}</b><small class="tile-sub">${esc(ind.tagline)}</small></span>
      <span class="check" aria-hidden="true">${s.industry === ind.id ? check : ''}</span>
    </button></li>`).join('');
  const countries = COUNTRIES.map((c) => `
    <button class="chip${s.country === c.id ? ' on' : ''}" data-act="setup-country" data-id="${c.id}" aria-pressed="${s.country === c.id}">
      <b>${esc(c.name)}</b><small>${esc(c.currency)}</small>
    </button>`).join('');
  const languages = Object.values(UI_LANGUAGES).map((l) => `
    <button class="chip${activeLang === l.code ? ' on' : ''}" data-act="set-ui-lang" data-lang="${l.code}" aria-pressed="${activeLang === l.code}">
      <b>${esc(l.label)}</b>
    </button>`).join('');
  const personas = (ctx ? personasFor(ctx.industry) : PERSONAS).map((id) => {
    const p = PERSONA_INFO[id];
    const title = ctx ? titleFor(ctx.industry, id) : p.label;
    const text = ctx ? ctx.t(p.text) : p.text.replace(/\{(\w)(\w*)\}/g, (m, f, r) => (f + r).toLowerCase());
    return `<button class="persona${s.persona === id ? ' on' : ''}" data-act="setup-persona" data-id="${id}" aria-pressed="${s.persona === id}">
      <b>${esc(title)}</b><small>${esc(text)}</small></button>`;
  }).join('');
  const chosen = ready ? `${INDUSTRIES.find((i) => i.id === s.industry).name} · ${COUNTRIES.find((c) => c.id === s.country).name}` : '';

  return `
  <div class="setup" data-region="setup">
    <div class="setup-scroll">
      <header class="setup-head">
        <div class="setup-brand"><span class="mark">${icon('agent', 18)}</span>AI Assistor</div>
        <h1>AI Assistor Sales Execution</h1>
        <p class="muted small">${esc(tr("Plans each rep's day, ranks what to do in every visit, and shows what happened. Choose a scenario.", activeLang))}</p>
        <span><span class="sample-tag">${esc(tr('All names are fictional.', activeLang))}</span></span>
        <p class="small" style="margin-top:8px"><a href="#/domains" style="display:inline-flex;align-items:center;gap:4px;color:var(--accent-ink);text-decoration:none">${icon('brief', 14)} <span>${esc(tr('Explore 20 Industry Domain Profiles', activeLang))}</span></a></p>
      </header>
      ${app.notice ? `<div class="notice warn">${icon('flag', 18)}<span>${esc(app.notice)}</span></div>` : ''}
      <section><h2 class="setup-step">${esc(tr('Language', activeLang))}</h2><div class="chips" role="radiogroup" aria-label="Language">${languages}</div></section>
      <section><h2 class="setup-step">${esc(tr('Industry', activeLang))}</h2><ul class="choice-list tiles">${tiles}</ul></section>
      <section><h2 class="setup-step">${esc(tr('Country', activeLang))}</h2><div class="chips">${countries}</div></section>
      <section><h2 class="setup-step">${esc(tr('Role', activeLang))}</h2><div class="personas">${personas}</div></section>
      <section>
        <h2 class="setup-step">Trade Channel</h2>
        <div class="chips" role="radiogroup" aria-label="Trade Channel">
          <button class="chip${(s.channel || 'modern') === 'modern' ? ' on' : ''}" data-act="setup-channel" data-channel="modern" aria-pressed="${(s.channel || 'modern') === 'modern'}">
            <b>Modern Trade</b><small>Key Accounts · JBP · DC Delivery</small>
          </button>
          <button class="chip${s.channel === 'traditional' ? ' on' : ''}" data-act="setup-channel" data-channel="traditional" aria-pressed="${s.channel === 'traditional'}">
            <b>Traditional Trade</b><small>High Frequency · Cash &amp; Carry</small>
          </button>
        </div>
      </section>
      <section>
        <h2 class="setup-step">RTM Archetype</h2>
        <div class="chips" role="radiogroup" aria-label="RTM Archetype">
          <button class="chip${(s.rtm || 'dsd') === 'dsd' ? ' on' : ''}" data-act="setup-rtm" data-rtm="dsd" aria-pressed="${(s.rtm || 'dsd') === 'dsd'}">
            <b>DSD</b><small>Direct Field Delivery</small>
          </button>
          <button class="chip${s.rtm === 'non_dsd' ? ' on' : ''}" data-act="setup-rtm" data-rtm="non_dsd" aria-pressed="${s.rtm === 'non_dsd'}">
            <b>Non-DSD</b><small>Central Warehouse</small>
          </button>
          <button class="chip${s.rtm === 'distributor' ? ' on' : ''}" data-act="setup-rtm" data-rtm="distributor" aria-pressed="${s.rtm === 'distributor'}">
            <b>Distributor</b><small>Secondary Sales</small>
          </button>
          <button class="chip${s.rtm === 'direct' ? ' on' : ''}" data-act="setup-rtm" data-rtm="direct" aria-pressed="${s.rtm === 'direct'}">
            <b>Direct</b><small>Corporate D2A</small>
          </button>
          <button class="chip${s.rtm === 'eb2b' ? ' on' : ''}" data-act="setup-rtm" data-rtm="eb2b" aria-pressed="${s.rtm === 'eb2b'}">
            <b>eB2B</b><small>Digital Assisted</small>
          </button>
        </div>
      </section>
      <details ${s.prepared || s.color ? 'open' : ''}><summary>Prepared for (optional)</summary>
        <label class="field">Prospect name, shown as Prepared for
          <input class="input" type="text" maxlength="40" value="${esc(s.prepared)}" data-change="setup-prepared" id="setup-prepared"></label>
        <label class="color-row"><span>Accent</span>
          <input type="color" value="${esc(s.color || (INDUSTRIES.find((i) => i.id === s.industry)?.accent || '#334155'))}" data-change="setup-color" id="setup-color">
          ${s.color ? '<button class="btn secondary sm" data-act="setup-color-reset">Use industry default</button>' : ''}
        </label>
                <div style="margin-top:8px">
          <small class="muted" style="font-weight:600;display:block;margin-bottom:4px">Enterprise brand swatches:</small>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn secondary sm" data-act="preset-brand" data-color="#1E3A8A" style="min-height:var(--tap);flex:1;font-size:11px">Navy</button>
            <button class="btn secondary sm" data-act="preset-brand" data-color="#065F46" style="min-height:var(--tap);flex:1;font-size:11px">Emerald</button>
            <button class="btn secondary sm" data-act="preset-brand" data-color="#991B1B" style="min-height:var(--tap);flex:1;font-size:11px">Crimson</button>
            <button class="btn secondary sm" data-act="preset-brand" data-color="#334155" style="min-height:var(--tap);flex:1;font-size:11px">Slate</button>
            <button class="btn secondary sm" data-act="preset-brand" data-color="#581C87" style="min-height:var(--tap);flex:1;font-size:11px">Plum</button>
          </div>
        </div>
        <p class="small muted" style="margin-top:6px">Name and accent only. Never use a real company's logo.</p>
      </details>
    </div>
    <div class="setup-foot">
      <div style="margin-bottom:8px">
        <small class="muted" style="font-weight:600;display:block;margin-bottom:4px">Enterprise demo quick-start presets:</small>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn secondary sm" data-act="preset-demo" data-ind="cpg" data-ctry="US" data-role="rep" style="min-height:var(--tap);flex:1;font-size:11px">Consumer Goods (US)</button>
          <button class="btn secondary sm" data-act="preset-demo" data-ind="pharma" data-ctry="DE" data-role="manager" style="min-height:var(--tap);flex:1;font-size:11px">Pharma Manager (DE)</button>
          <button class="btn secondary sm" data-act="preset-demo" data-ind="medtech" data-ctry="UK" data-role="admin" style="min-height:var(--tap);flex:1;font-size:11px">MedTech Ops (UK)</button>
        </div>
      </div>
      ${chosen ? `<p class="small"><b>${esc(chosen)}</b></p>` : ''}
      ${preview}
      
      <button class="btn primary block" data-act="setup-start" id="start-demo" ${ready ? '' : 'disabled'}>${ready ? esc(tr('Start demo', activeLang)) : esc(tr('Choose an industry and a country', activeLang))}</button>
    </div>
  </div>`;
}

export const actions = {
  'set-ui-lang': ({ app, data, api }) => {
    (app.ui ||= {}).lang = data.lang;
    if (app.cache) app.cache.clear();
    api.syncUrl?.();
    api.render();
  },
  'preset-brand': ({ app, data, api }) => {
    (app.ui.setup ||= {}).color = data.color;
    if (app.config) app.config.color = data.color;
    api.render();
  },

  'preset-demo': ({ app, data, api }) => {
    app.ui.setup.industry = data.ind;
    app.ui.setup.country = data.ctry;
    app.ui.setup.persona = data.role;
    api.configure({ industryId: data.ind, countryId: data.ctry, persona: data.role }, { home: true });
    return 'nav';
  },
  'setup-industry': ({ app, data }) => { app.ui.setup.industry = data.id; },
  'setup-country': ({ app, data }) => { app.ui.setup.country = data.id; },
  'setup-persona': ({ app, data }) => { app.ui.setup.persona = data.id; },
  'setup-channel': ({ app, data, api }) => { app.ui.setup.channel = data.channel; api.render(); },
  'setup-rtm': ({ app, data, api }) => { app.ui.setup.rtm = data.rtm; api.render(); },
  'setup-prepared': ({ app, value }) => { app.ui.setup.prepared = value.trim().slice(0, 40); },
  'setup-color': ({ app, value }) => { if (/^#[0-9a-fA-F]{6}$/.test(value)) app.ui.setup.color = value; },
  'setup-color-reset': ({ app }) => { app.ui.setup.color = ''; },
  'setup-start': ({ app, api }) => {
    const s = app.ui.setup;
    if (!s.industry || !s.country) return false;
    app.notice = '';
    api.configure({
      industryId: s.industry,
      countryId: s.country,
      persona: s.persona,
      prepared: s.prepared,
      color: s.color,
      channel: s.channel || 'modern',
      rtm: s.rtm || 'dsd',
    }, { home: true });
    return 'nav';
  },
};
