/* Visão geral dos dashboards HSE de Cabinda e do Luena (ficheiro igual nas duas pastas).
   Lê os mesmos dados da página (DATA, MES_DETALHE, CHECKLIST_CAPITULOS, LOOK); não guarda
   números próprios. null = sem dados: mostra "—", nunca zero. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const cssVar = n => getComputedStyle(document.body).getPropertyValue(n).trim();
  const en = () => document.documentElement.lang === 'en';
  let mes = currMonth;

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

  const num = (v, casas) => v == null ? '—' : Number(v).toLocaleString('pt-PT', { maximumFractionDigits: casas || 0 });
  const semEmoji = t => t.replace(/^[^A-Za-zÀ-ÿ0-9]+/, '');

  function cartoes(m) {
    const d = DATA[m];
    const estado = (id, c) => { $(id).className = 'kpi ' + c; };
    $('kAcidentes').textContent = fmt(d.acc);
    $('nAcidentes').textContent = d.accAc != null ? `${d.accAc} ${d.accAc === 1 ? 'acumulado' : 'acumulados'}` : d.acc == null ? 'Sem dados' : '';
    $('nChecklist').textContent = d.semDados ? 'Sem dados' : d.ch == null ? 'resultado não apurado' : 'resultado mensal';
    $('nFormacao').textContent = d.f == null ? 'Sem dados' : d.fa != null ? `${d.fa} ${d.fa === 1 ? 'acção' : 'acções'} de formação` : 'participantes no mês';
    estado('cAcidentes', d.acc == null ? 'nd' : d.acc > 0 ? 'bad' : 'ok');
    estado('cChecklist', d.ch == null ? 'nd' : d.ch >= 95 ? 'ok' : 'warn');
    estado('cAlcoolemia', !d.t ? 'nd' : d.p > 0 ? 'bad' : 'ok');
    estado('cFormacao', d.f == null ? 'nd' : 'ok');
    /* Sem valor ou sem testes, uma linha chega. */
    $('kcd').hidden = d.ch == null;
    $('kfd').hidden = d.f == null;
    $('ktd').hidden = !d.t;
  }

  function capitulos(m) {
    const alvo = $('capitulos'), nota = $('capitulosNota');
    if (LOOK.acumulados) return acumulados(m, alvo, nota);
    const caps = CHECKLIST_CAPITULOS[m];
    if (!caps) {
      alvo.innerHTML = '';
      nota.className = 'vazio';
      nota.textContent = 'Sem detalhe por capítulo carregado para este mês.';
      return;
    }
    alvo.innerHTML = caps.map(([c, total], i) => {
      const [nome, foto] = CAPITULOS[i], p = c / total * 100, cls = p === 100 ? '' : p >= 80 ? 'warn' : 'bad';
      return `<div class="cap ${cls}"><div class="cap-foto"><img src="./look/${foto}.webp" alt="" loading="lazy"></div><b>${nome}</b>`
        + `<div class="cap-n"><span>${c}/${total}</span> <small>conformes</small></div><div class="trilho"><span style="width:${p}%"></span></div></div>`;
    }).join('');
    nota.className = 'caps-nota';
    nota.textContent = 'Itens conformes sobre itens aplicáveis. O resultado global do relatório desconta também cada não conformidade, por isso é mais baixo do que a soma destes itens.';
  }

  function acumulados(m, alvo, nota) {
    const d = DATA[m], ac = d.acumRepetido ? 'Por confirmar' : d.acumNota;
    const itens = [
      ['Horas trabalhadas', 'frentes', d.hAc, 'h', d.hAcNota && d.hAcNota.replace('Acumulado até', 'Até')],
      ['Dias perdidos', 'acidentes', d.dpAc, '', d.indNota && d.indNota.replace('Acum. até', 'Até')],
      ['Advertências', 'inspeccoes', d.advAc, '', d.advNota],
      ['Água', 'sociais', d.aguaAc, 'm³', ac],
      ['Gasóleo', 'estaleiro', d.gasAc, 'L', ac],
      ['RSU', 'ambiente', d.rsuAc, 'kg', d.acumNota]
    ];
    alvo.innerHTML = itens.map(([nome, foto, v, un, ate]) =>
      `<div class="cap"><div class="cap-foto"><img src="./look/${foto}.webp" alt="" loading="lazy"></div><b>${nome}</b>`
      + `<div class="cap-n"><span>${num(v, 2)}</span> <small>${v == null ? 'sem publicação' : un}</small></div><small class="cap-ate">${v == null || !ate ? '&nbsp;' : ate}</small></div>`).join('');
    nota.className = 'caps-nota';
    nota.textContent = 'Valores acumulados publicados no relatório mensal deste mês.';
  }

  function efectivo(m) {
    const det = MES_DETALHE[m], alvo = $('efectivoCorpo'), d = DATA[m];
    const lista = det ? det.empresas.filter(e => e[2] > 0) : [];
    if (!lista.length) {
      const porque = det && det.semEfectivo ? det.semEfectivo : 'Sem detalhe por empresa neste mês.';
      alvo.innerHTML = `<div class="donut"><svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="50" stroke="${cssVar('--trilho')}"></circle></svg><div><strong>${fmt(d.w)}</strong><span>pessoas</span></div></div><span class="sem">${esc(porque)}</span>`;
      return;
    }
    const grupos = [['VAMED', /^VAMED$/, '#F4511E'], ['Mota-Engil', /^Mota-Engil$/, '#2A9BD4'], ['Confrasilvas', /^Confrasilvas$/, '#7a5cc4'],
      ['Segurança patrimonial', /^(Protector|Joferamo)/, '#e79a1c'], ['Outros', /./, '#8b93ab']];
    const partes = grupos.map(([nome, , cor]) => ({ nome, cor, n: 0 }));
    lista.forEach(e => { partes[grupos.findIndex(g => g[1].test(e[0]))].n += e[2]; });
    const com = partes.filter(p => p.n > 0);
    alvo.innerHTML = anel(com, fmt(lista.reduce((s, e) => s + e[2], 0)), 'pessoas') + chaves(com);
  }

  function situacoes(m) {
    const det = MES_DETALHE[m], alvo = $('situacoesCorpo');
    if (!det) { alvo.innerHTML = '<p class="vazio">As situações HSE só são publicadas a partir do relatório mensal do mês.</p>'; return; }
    const abertas = det.situacoes.filter(s => s.estado === 'unresolved'), total = det.situacoes.length, MAX = 5;
    const partes = [
      { nome: 'Por acompanhar', n: abertas.length, cor: '#e79a1c' },
      { nome: 'Em ordem', n: total - abertas.length, cor: cssVar('--ok') }
    ];
    alvo.innerHTML = '<div class="accoes">' + anel(partes, total, total === 1 ? 'situação' : 'situações') + chaves(partes) + '</div>'
      + (abertas.length ? '<ul class="abertas">' + abertas.slice(0, MAX).map(s => `<li><span>${esc(semEmoji(s.nome))}</span><span class="tag amber">${esc(s.tag)}</span></li>`).join('') + '</ul>' : '')
      + (abertas.length > MAX ? `<a class="mais" href="#situacoes">Mais ${abertas.length - MAX} por acompanhar</a>` : '');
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
        const alto = b.base - b.y, ly = linha[i] && c.data.datasets[1].data[i] != null ? linha[i].y : null;
        /* Dentro da barra, no topo; por cima de tudo se for baixa ou se a linha passar por ali. */
        let y = b.y + 17, dentro = alto > 26 && (ly == null || Math.abs(ly - y + 4) >= 14);
        if (!dentro) y = Math.min(b.y, ly != null && ly > b.y - 24 ? ly - 3 : b.y) - 6;
        g.fillStyle = dentro ? '#0c2233' : cssVar('--text');
        g.fillText(fmt(v), b.x, y);
      });
      const v = c.data.datasets[1].data, u = v.length - 1;
      if (v[u] != null && linha[u]) {
        const larg = c.data.datasets[0].data[u] == null ? 0 : barras[u].width / 2;
        g.fillStyle = cssVar('--text'); g.textAlign = 'left';
        g.fillText(fmt(v[u]), linha[u].x + larg + 7, linha[u].y + 4);
      }
      g.restore();
    }
  };
  let combo = null;
  function grafico(m) {
    if (!window.Chart) return;
    const eixo = LOOK.eixo, fim = eixo.indexOf(m) + 1, janela = +$('janela').value;
    const sel = eixo.slice(janela ? Math.max(0, fim - janela) : 0, janela ? fim : eixo.length);
    /* null no eixo: meses não carregados, assinalados como falha. */
    const labelsPt = sel.map(k => k ? `${M_ABR[k]} ${String(M_YEAR[k]).slice(2)}` : 'Ago–Out 26');
    const serie = campo => sel.map(k => k && DATA[k][campo] != null ? DATA[k][campo] : null);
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
            label: t => ' ' + (t.datasetIndex ? LOOK.linhaNome : LOOK.barraNome)[en() ? 1 : 0] + ': ' + fmt(t.raw)
          } } },
          scales: { x: { grid: { display: false }, ticks: {} }, y: { beginAtZero: true, border: { display: false }, grid: {}, ticks: { maxTicksLimit: 6 } } }
        },
        plugins: [rotulos]
      });
    }
    combo.data.labels = labelsPt;
    combo.data.datasets[0].data = serie(LOOK.barra);
    combo.data.datasets[1].data = serie(LOOK.linha);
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

  $('mesSelect').innerHTML = MONTHS.slice().reverse().map(m => `<option value="${m}">${M_ABR[m]} ${M_YEAR[m]}</option>`).join('');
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
