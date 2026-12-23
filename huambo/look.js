/* Visão geral do dashboard HSE Huambo: cartões, gráfico combinado, checklist por capítulo,
   efectivo por empresa e situações. Lê os mesmos dados da página (data, companiesByMonth,
   situacoesByMonth, checklistCapitulos); não guarda números próprios. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const cssVar = n => getComputedStyle(document.body).getPropertyValue(n).trim();
  const en = () => document.documentElement.lang === 'en';
  let mes = window.hseMes || months[months.length - 1];

  /* Anel com um segmento por parcela e 2 px de intervalo. */
  function anel(partes, centro, legenda) {
    const total = partes.reduce((s, p) => s + p.n, 0), R = 50, C = 2 * Math.PI * R;
    let pos = 0;
    const arcos = partes.filter(p => p.n > 0).map(p => {
      const len = p.n / total * C, folga = p.n === total ? 0 : 2;
      const a = `<circle cx="64" cy="64" r="${R}" stroke="${p.cor}" stroke-dasharray="${Math.max(len - folga, 1)} ${C}" stroke-dashoffset="${-pos}"><title>${esc(p.nome)}</title></circle>`;
      pos += len;
      return a;
    }).join('');
    return `<div class="donut"><svg viewBox="0 0 128 128" aria-hidden="true">${arcos}</svg><div><strong>${centro}</strong><span>${legenda}</span></div></div>`;
  }
  const chaves = partes => '<ul class="chaves">' + partes.map(p =>
    `<li><i style="background:${p.cor}"></i><span>${esc(p.nome)}</span><strong>${p.n}</strong></li>`).join('') + '</ul>';

  function cartoes(m) {
    const d = data[m];
    const estado = (id, c) => { $(id).className = 'kpi ' + c; };
    $('kAcidentes').textContent = nv(d.acc);
    $('nAcidentes').textContent = d.accAcum != null ? `${d.accAcum} acumulado desde 2023` : d.acc == null ? 'Sem registo' : '';
    estado('cAcidentes', d.acc == null ? 'nd' : d.acc > 0 ? 'bad' : 'ok');
    estado('cChecklist', d.ch == null ? 'nd' : d.ch >= 95 ? 'ok' : 'warn');
    estado('cAlcoolemia', d.t === 0 ? 'nd' : d.p > 0 ? 'bad' : 'ok');
    if (d.t === 0) { $('dPositive').textContent = 'Sem testes no mês'; $('dPositive').className = 'delta neutro'; }
    $('nFormacao').textContent = d.fs != null ? `${d.fs} acções de formação` : 'participantes no mês';
    /* Mais ou menos testes, formandos ou trabalhadores não é, por si, bom ou mau. */
    ['dTests', 'dTraining', 'dWorkers'].forEach(id => { $(id).className = 'delta neutro'; });
    $('avisoMes').hidden = m !== 'out26';
  }

  function capitulos(m) {
    const caps = checklistCapitulos[m], alvo = $('capitulos'), nota = $('capitulosNota');
    if (!caps) {
      alvo.innerHTML = '';
      nota.className = 'vazio';
      nota.textContent = 'Sem detalhe por capítulo carregado para este mês.';
      return;
    }
    alvo.innerHTML = caps.map(([nome, foto, c, total]) => {
      const p = c / total * 100, cls = p === 100 ? '' : p >= 80 ? 'warn' : 'bad';
      return `<div class="cap ${cls}"><div class="cap-foto"><img src="./look/${foto}.webp" alt="" loading="lazy"></div><b>${nome}</b>`
        + `<div class="cap-n"><span>${c}/${total}</span> <small>conformes</small></div><div class="trilho"><span style="width:${p}%"></span></div></div>`;
    }).join('');
    nota.className = 'caps-nota';
    nota.textContent = 'Itens conformes sobre itens aplicáveis. O resultado global do relatório desconta também cada não conformidade, por isso é mais baixo do que a soma destes itens.';
  }

  function efectivo(m) {
    const lista = companiesByMonth[m], alvo = $('efectivoCorpo'), d = data[m];
    if (!lista) {
      alvo.innerHTML = `<div class="donut"><div><strong>${fmt(d.w)}</strong><span>pessoas</span></div></div><span class="vazio">Sem detalhe por empresa neste mês.</span>`;
      return;
    }
    const soma = f => lista.filter(f).reduce((s, e) => s + e[1], 0);
    const belo = e => /^belo/i.test(e[0]), sub = e => /\(Belo\)/.test(e[0]);
    const faa = e => e[0] === 'FAA', vam = e => e[0] === 'VAMED';
    const partes = [
      { nome: 'Belo', n: soma(belo), cor: '#2A9BD4' },
      { nome: 'Subempreiteiros', n: soma(sub), cor: '#7a5cc4' },
      { nome: 'FAA', n: soma(faa), cor: '#e79a1c' },
      { nome: 'VAMED', n: soma(vam), cor: '#F4511E' },
      { nome: 'Outros', n: soma(e => !belo(e) && !sub(e) && !faa(e) && !vam(e)), cor: '#8b93ab' }
    ].filter(p => p.n > 0);
    alvo.innerHTML = anel(partes, fmt(d.w), 'pessoas') + chaves(partes);
  }

  function situacoes(m) {
    const lista = situacoesByMonth[m], alvo = $('situacoesCorpo');
    if (!lista) { alvo.innerHTML = '<p class="vazio">As situações HSE só são publicadas a partir do relatório mensal do mês.</p>'; return; }
    const n = c => lista.filter(s => s.cor === c).length;
    const partes = [
      { nome: 'Por resolver', n: n('red'), cor: cssVar('--bad') },
      { nome: 'A acompanhar', n: n('amber'), cor: '#e79a1c' },
      { nome: 'Em ordem', n: n('green'), cor: cssVar('--ok') }
    ];
    const abertas = lista.filter(s => s.cor !== 'green').sort((a, b) => (a.cor === 'red' ? 0 : 1) - (b.cor === 'red' ? 0 : 1));
    alvo.innerHTML = '<div class="accoes">' + anel(partes, lista.length, 'situações') + chaves(partes) + '</div>'
      + (abertas.length ? '<ul class="abertas">' + abertas.map(s => `<li><span>${esc(s.nome)}</span><span class="tag ${s.cor}">${esc(s.tag)}</span></li>`).join('') + '</ul>' : '');
  }

  /* Valores escritos dentro ou por cima das barras; na linha só o último ponto. */
  const rotulos = {
    id: 'rotulos',
    afterDatasetsDraw(c) {
      const g = c.ctx, barras = c.getDatasetMeta(0).data, linha = c.getDatasetMeta(1).data;
      if (barras.length > 8) return;
      g.save(); g.textAlign = 'center'; g.font = '700 12px Roboto, Arial, sans-serif';
      barras.forEach((b, i) => {
        const v = c.data.datasets[0].data[i];
        if (v == null) return;
        const alto = b.base - b.y, dentro = alto > 26;
        /* No topo da barra; a meio se a linha passar por ali. */
        let y = dentro ? b.y + 17 : b.y - 5;
        if (dentro && alto > 60 && linha[i] && Math.abs(linha[i].y - y + 4) < 16) y = b.y + alto / 2;
        g.fillStyle = dentro ? '#0c2233' : cssVar('--text');
        g.fillText(fmt(v), b.x, y);
      });
      const u = linha.length - 1, v = c.data.datasets[1].data[u];
      if (v != null && linha[u]) {
        g.fillStyle = cssVar('--text'); g.textAlign = 'left';
        g.fillText(fmt(v), barras[u].x + barras[u].width / 2 + 7, linha[u].y + 4);
      }
      g.restore();
    }
  };
  let combo = null;
  function grafico(m) {
    if (!window.Chart) return;
    const fim = months.indexOf(m) + 1, janela = +$('janela').value;
    const sel = months.slice(janela ? Math.max(0, fim - janela) : 0, janela ? fim : months.length);
    const labelsPt = sel.map(k => `${short[k]} ${year[k].slice(2)}`);
    const cor = cssVar('--muted'), grelha = cssVar('--line');
    if (!combo) {
      combo = new Chart($('comboChart'), {
        type: 'bar',
        data: { labels: labelsPt, datasets: [
          { backgroundColor: '#2A9BD4', borderRadius: { topLeft: 4, topRight: 4 }, maxBarThickness: 54, order: 2 },
          { type: 'line', borderColor: '#F4511E', backgroundColor: '#F4511E', borderWidth: 2, pointRadius: 4, pointBorderWidth: 2, order: 1 }
        ] },
        options: {
          responsive: true, maintainAspectRatio: false, animation: false,
          layout: { padding: { top: 18, right: 26 } },
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { display: false }, tooltip: { callbacks: {
            label: t => ' ' + (t.datasetIndex ? (en() ? 'Alcohol tests' : 'Testes de alcoolemia') : (en() ? 'Training participants' : 'Participantes em formação')) + ': ' + fmt(t.raw)
          } } },
          scales: { x: { grid: { display: false }, ticks: {} }, y: { beginAtZero: true, border: { display: false }, grid: {}, ticks: { maxTicksLimit: 6 } } }
        },
        plugins: [rotulos]
      });
    }
    combo.data.labels = labelsPt;
    combo.data.datasets[0].data = sel.map(k => data[k].f);
    combo.data.datasets[1].data = sel.map(k => data[k].t);
    combo.data.datasets[1].pointBorderColor = cssVar('--panel');
    const s = combo.options.scales;
    s.x.ticks.color = s.y.ticks.color = cor;
    s.y.grid.color = grelha;
    combo.update();
    if (en() && window.setHseLang) window.setHseLang('en');
  }

  function render(m) {
    mes = m;
    $('mesSelect').value = m;
    cartoes(m); capitulos(m); efectivo(m); situacoes(m); grafico(m);
  }
  window.renderVisao = render;

  $('mesSelect').innerHTML = months.slice().reverse().map(m => `<option value="${m}">${short[m]} ${year[m]}</option>`).join('');
  $('mesSelect').addEventListener('change', e => setMonth(e.target.value));
  $('janela').addEventListener('change', () => grafico(mes));
  ['darkModeBtn', 'lightModeBtn'].forEach(id => $(id).addEventListener('click', () => render(mes)));

  /* Menu: abrir e fechar no telemóvel, e marcar a secção visível. */
  const abrir = v => { document.body.classList.toggle('menu-aberto', v); $('menuBtn').setAttribute('aria-expanded', v); };
  $('menuBtn').addEventListener('click', () => abrir(!document.body.classList.contains('menu-aberto')));
  $('veu').addEventListener('click', () => abrir(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') abrir(false); });
  const ligs = Array.from(document.querySelectorAll('.lado a[href^="#"]'));
  ligs.forEach(a => a.addEventListener('click', () => abrir(false)));
  const alvos = ligs.map(a => document.querySelector(a.getAttribute('href')));
  let pedido = false;
  function marcar() {
    pedido = false;
    let k = 0, melhor = -Infinity;
    alvos.forEach((el, i) => {
      const y = el.getBoundingClientRect().top - 140;
      if (y <= 0 && y > melhor) { melhor = y; k = i; }
    });
    ligs.forEach((a, i) => { a.classList.toggle('aqui', i === k); if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  }
  addEventListener('scroll', () => { if (!pedido) { pedido = true; requestAnimationFrame(marcar); } }, { passive: true });

  render(mes);
  marcar();
})();
