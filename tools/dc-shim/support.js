/*
 * dc-shim: runtime mínimo para renderizar os protótipos .dc.html do Claude Design
 * fora do Claude Design. Serve só como REFERÊNCIA VISUAL (screenshots para os testes
 * de regressão). Não é usado em produção.
 *
 * Suporta: {{ expr }} em texto e atributos, <sc-if value>, <sc-for list as>,
 * on* (click/scroll/change→input), ref, class Component extends DCLogic com
 * state/setState/renderVals/componentDidMount/componentDidUpdate.
 */
(function () {
  'use strict';

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) {
      const p = typeof patch === 'function' ? patch(this.state, this.props) : patch;
      this.state = Object.assign({}, this.state, p);
      if (this.__schedule) this.__schedule();
    }
  }
  window.DCLogic = DCLogic;

  const EXPR = /\{\{\s*([\s\S]+?)\s*\}\}/g;
  const fnCache = new Map();
  function evaluate(expr, scope) {
    let fn = fnCache.get(expr);
    if (!fn) {
      // eslint-disable-next-line no-new-func
      fn = new Function('scope', 'with (scope) { return (' + expr + '); }');
      fnCache.set(expr, fn);
    }
    try { return fn(scope); } catch (e) { console.warn('[dc-shim] expr falhou:', expr, e.message); return undefined; }
  }
  function interpolate(str, scope) {
    return str.replace(EXPR, (_, e) => {
      const v = evaluate(e, scope);
      return v === undefined || v === null ? '' : String(v);
    });
  }
  const EVENT = { onclick: 'click', onscroll: 'scroll', onchange: 'input', oninput: 'input', onkeydown: 'keydown' };

  function renderNodes(nodes, scope, out, refs) {
    nodes.forEach((n) => renderNode(n, scope, out, refs));
  }
  function renderNode(node, scope, out, refs) {
    if (node.nodeType === 3) { out.appendChild(document.createTextNode(interpolate(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'sc-if') {
      const m = /^\s*\{\{\s*([\s\S]+?)\s*\}\}\s*$/.exec(node.getAttribute('value') || '');
      if (m && evaluate(m[1], scope)) renderNodes(Array.from(node.childNodes), scope, out, refs);
      return;
    }
    if (tag === 'sc-for') {
      const m = /^\s*\{\{\s*([\s\S]+?)\s*\}\}\s*$/.exec(node.getAttribute('list') || '');
      const as = node.getAttribute('as') || 'item';
      const list = (m && evaluate(m[1], scope)) || [];
      list.forEach((item, i) => {
        const s = Object.create(scope);
        s[as] = item; s.$index = i;
        renderNodes(Array.from(node.childNodes), s, out, refs);
      });
      return;
    }
    if (tag === 'helmet' || tag === 'script') return;
    const el = document.createElementNS(node.namespaceURI, node.localName);
    for (const a of Array.from(node.attributes)) {
      const name = a.name.toLowerCase();
      if (name.startsWith('hint-')) continue;
      const whole = /^\s*\{\{\s*([\s\S]+?)\s*\}\}\s*$/.exec(a.value);
      if (EVENT[name]) {
        const fn = whole && evaluate(whole[1], scope);
        if (typeof fn === 'function') el.addEventListener(EVENT[name], fn, name === 'onscroll' ? { passive: true } : false);
        continue;
      }
      if (name === 'ref') {
        const fn = whole && evaluate(whole[1], scope);
        if (typeof fn === 'function') refs.push([fn, el, whole[1]]);
        el.setAttribute('data-dc-ref', whole ? whole[1] : '');
        continue;
      }
      if (name === 'value' && tag === 'input') { el.value = interpolate(a.value, scope); el.setAttribute('value', el.value); continue; }
      el.setAttribute(a.name, interpolate(a.value, scope));
    }
    const kids = node.tagName === 'TEMPLATE' ? node.content.childNodes : node.childNodes;
    renderNodes(Array.from(kids), scope, el, refs);
    out.appendChild(el);
  }

  function boot() {
    const host = document.querySelector('x-dc');
    const scriptEl = document.querySelector('script[data-dc-script]');
    if (!host || !scriptEl) return;
    const template = Array.from(host.childNodes).filter((n) => !(n.nodeType === 1 && n.tagName.toLowerCase() === 'helmet'));
    // estilos/links do helmet vão para o <head>
    const helmet = host.querySelector('helmet');
    if (helmet) Array.from(helmet.children).forEach((c) => document.head.appendChild(c));
    host.style.display = 'none';

    let defs = {};
    try { defs = JSON.parse(scriptEl.getAttribute('data-props') || '{}'); } catch (e) {}
    const props = {};
    Object.keys(defs).forEach((k) => { if (k[0] !== '$' && defs[k] && 'default' in defs[k]) props[k] = defs[k].default; });
    const qp = new URLSearchParams(location.search);
    qp.forEach((v, k) => { props[k] = v; });

    // eslint-disable-next-line no-new-func
    const Component = new Function('DCLogic', scriptEl.textContent + '\n;return Component;')(DCLogic);
    const comp = new Component(props);
    const root = document.createElement('div');
    root.id = 'dc-root';
    document.body.appendChild(root);

    let mounted = false, queued = false;
    function render() {
      queued = false;
      // preserva rolagem dos elementos com ref (feed, guide)
      const scrolls = {};
      root.querySelectorAll('[data-dc-ref]').forEach((el) => { scrolls[el.getAttribute('data-dc-ref')] = [el.scrollTop, el.scrollLeft]; });
      const vals = comp.renderVals();
      const frag = document.createDocumentFragment();
      const refs = [];
      renderNodes(template, vals, frag, refs);
      root.replaceChildren(frag);
      refs.forEach(([fn, el, key]) => {
        fn(el);
        const s = scrolls[key];
        if (s) { el.style.scrollBehavior = 'auto'; el.scrollTop = s[0]; el.scrollLeft = s[1]; el.style.scrollBehavior = ''; }
      });
      if (!mounted) { mounted = true; if (comp.componentDidMount) comp.componentDidMount(); }
      else if (comp.componentDidUpdate) comp.componentDidUpdate();
    }
    comp.__schedule = () => { if (!queued) { queued = true; Promise.resolve().then(render); } };
    render();
    window.__dc = comp;
    window.__dcRender = render;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
