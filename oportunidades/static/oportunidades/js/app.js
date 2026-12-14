/* Estrela-Guia: front-end do painel (TypeScript).
 * Mesma lógica e mesmo HTML gerado do painel original; a única troca é a
 * camada de dados, que agora fala com a API do Django em vez do banco do Artifact.
 */
// ---------- Rótulos das tabelas no celular ----------
new MutationObserver(() => {
    for (const c of Array.from(document.querySelectorAll('.stack td:not([data-l])'))) {
        let i = 0;
        let p = c;
        while ((p = p.previousElementSibling))
            i += p.colSpan;
        c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || '';
    }
}).observe(document, { childList: true, subtree: true });
// ---------- Utilidades ----------
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = (u) => typeof u === 'string' && u.startsWith('https://') ? u : '';
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parse = (s) => { if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s))
    return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const days = (s) => { const d = parse(s); return d ? Math.round((d.getTime() - today().getTime()) / 864e5) : null; };
const fmt = (s) => { const d = parse(s); return d ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : ''; };
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const normLink = (u) => String(u || '').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const REGIAO = (window.ESTRELA.regiao || []).map(semAcento).filter(Boolean);
const naRegiao = (local) => { const l = semAcento(local || ''); return REGIAO.some(c => l.includes(c)); };
const reg = (v) => v.regiao || (naRegiao(v.local) ? 'Na região' : /remoto/i.test((v.local || '') + ' ' + (v.modalidade || '')) ? 'Remoto' : (v.tipo === 'Revista' || v.tipo === 'Congresso') ? 'Publicação' : 'Fora da região');
const regTag = (v) => { const r = reg(v); if (r === 'Na região' || r === 'Remoto')
    return ' <span class="near">' + r + '</span>'; if (r === 'Fora da região' && v.tipo === 'Estágio')
    return ' <span class="far">Fora da região: exige mudança</span>'; return ''; };
const FASES = ['Inscrita', 'Em análise', 'Prova ou teste', 'Entrevista', 'Aprovada', 'Não aprovada', 'Desisti'];
const VIEWS = ['semana', 'todas', 'acompanhamento', 'adicionar', 'perfil'];
let vagas = [], buscas = [];
const busy = new Set();
// ---------- Camada de dados (API do Django) ----------
const API = window.ESTRELA.api;
const cookie = (n) => decodeURIComponent((document.cookie.split('; ').find(c => c.startsWith(n + '=')) || '').split('=')[1] || '');
class ErroApi extends Error {
    constructor(status) {
        super('HTTP ' + status);
        this.status = status;
    }
}
async function api(caminho, metodo = 'GET', corpo) {
    const r = await fetch(API + caminho, {
        method: metodo, credentials: 'same-origin',
        headers: corpo === undefined ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', 'X-CSRFToken': cookie('csrftoken'), Accept: 'application/json' },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    if (r.status === 401) {
        location.href = '/entrar/?next=' + encodeURIComponent(location.pathname + location.hash);
        throw new ErroApi(401);
    }
    if (!r.ok)
        throw new ErroApi(r.status);
    return r.json();
}
const db = {
    atualizar: (id, patch) => api('vagas/' + encodeURIComponent(id) + '/', 'PATCH', patch),
    criar: (v) => api('vagas/', 'POST', v),
    vagas: () => api('vagas/').then(r => r.vagas),
    buscas: () => api('buscas/').then(r => r.buscas),
};
// ---------- Abas ----------
function route() {
    const h = location.hash.slice(1);
    const v = VIEWS.includes(h) ? h : 'semana';
    for (const x of VIEWS)
        $('#v-' + x).classList.toggle('on', x === v);
    for (const a of Array.from(document.querySelectorAll('#tabs a')))
        a.classList.toggle('on', a.dataset.v === v);
}
window.addEventListener('hashchange', route);
route();
// ---------- Renderização ----------
function dlChip(v, hot) {
    if (v.status === 'radar')
        return '<span class="dl">Radar</span>';
    if (v.status === 'encerrada')
        return '<span class="dl">Encerrada</span>';
    const n = days(v.prazo);
    if (n === null)
        return '<span class="dl">' + esc(v.prazoTexto || 'Sem prazo fixo') + '</span>';
    if (n < 0)
        return '<span class="dl">Encerrada</span>';
    return '<span class="dl' + (hot ? ' hot' : '') + '">' + (n === 0 ? 'Hoje' : n === 1 ? 'Falta 1 dia' : 'Faltam ' + n + ' dias') + '</span>';
}
const openCards = new Set();
function card(v, hot) {
    const link = safe(v.link);
    const kv = (k, x) => x ? '<dt>' + k + '</dt><dd>' + esc(x) + '</dd>' : '';
    const op = openCards.has(v.id);
    const meta = [v.local || v.modalidade, v.remuneracao].filter(Boolean).join(' · ');
    return '<article class="card' + (v.inscrita ? ' done' : '') + (op ? ' open' : '') + '" data-card="' + esc(v.id) + '">' +
        '<div class="head"><span class="tipo">' + esc(v.tipo) + '</span>' + dlChip(v, hot) + '</div>' +
        '<div><h3>' + esc(v.titulo) + '</h3><div class="org"><span class="on">' + esc(v.org) + '</span>' + regTag(v) + (v.origem === 'manual' ? ' <span class="mine">sua</span>' : '') + '</div></div>' +
        (meta ? '<div class="meta">' + esc(meta) + '</div>' : '') +
        '<div class="whys"><span>' + (v.porque ? esc(v.porque) : 'Sem justificativa registrada.') + '</span></div>' +
        '<div class="more">' +
        (v.porque ? '<div class="why"><b>' + (v.origem === 'manual' ? 'Sua anotação' : 'Por que foi selecionada para você') + '</b>' + esc(v.porque) + '</div>' : '') +
        '<dl class="kv">' + kv('Onde se encaixa', v.encaixe) + kv('Local', [v.local, v.modalidade].filter(Boolean).join(' · ')) + kv('Remuneração', v.remuneracao) +
        '<dt>Prazo</dt><dd>' + (v.prazo ? esc(fmt(v.prazo)) : esc(v.prazoTexto || '—')) + '</dd>' + kv('Datas', v.periodo) + kv('Horário', v.horario) + kv('Requisitos', v.requisitos) + '</dl>' +
        ((v.competencias || []).length ? '<div class="chips">' + (v.competencias || []).map(c => '<span class="chip">' + esc(c) + '</span>').join('') + '</div>' : '') +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' + (link ? '<a class="btn sm" href="' + esc(link) + '" target="_blank" rel="noopener">Abrir edital</a>' : '') +
        (v.inscrita ? '' : '<button class="x" type="button" data-hide="' + esc(v.id) + '" title="Tirar esta vaga do painel">Não gostei, excluir</button>') + '</div></div>' +
        '<div class="row">' + (v.aderencia ? '<span class="stars" title="Aderência ' + esc(v.aderencia) + '" aria-label="Aderência ' + esc(v.aderencia) + '">' + (v.aderencia === 'Alta' ? '✦✦✦' : v.aderencia === 'Baixa' ? '✦' : '✦✦') + '</span>' : '<span></span>') +
        '<label class="chk"><input type="checkbox" data-ins="' + esc(v.id) + '"' + (v.inscrita ? ' checked' : '') + '> Já me inscrevi</label>' +
        '<button class="tg" type="button" data-tg="' + esc(v.id) + '" aria-expanded="' + op + '">' + (op ? 'Fechar ▴' : 'Detalhes ▾') + '</button></div></article>';
}
function trackCard(v) {
    const et = [...(v.etapas || [])].sort((a, b) => String(a.data || '9999').localeCompare(String(b.data || '9999')));
    const nx = et.find(e => !e.feito && e.data && (days(e.data) ?? -1) >= 0);
    const fase = v.fase || 'Inscrita';
    const fc = fase === 'Aprovada' ? 'Aprovada' : fase === 'Não aprovada' ? 'Nao' : '';
    return '<article class="tk"><div><div class="head"><span class="fase ' + fc + '">' + esc(fase) + '</span>' + (nx ? '<span class="dl hot">' + esc(nx.nome) + ': ' + (days(nx.data) === 0 ? 'hoje' : 'em ' + days(nx.data) + ' d') + '</span>' : '') + '</div>' +
        '<h3 style="margin:10px 0 2px">' + esc(v.titulo) + '</h3><div class="org">' + esc(v.org) + '</div>' +
        '<p class="note" style="margin:8px 0">Inscrita em ' + esc(fmt(v.inscritaEm) || '—') + (safe(v.link) ? ' · <a href="' + esc(safe(v.link)) + '" target="_blank" rel="noopener">edital</a>' : '') + '</p>' +
        '<label class="note" style="display:grid;gap:4px;max-width:260px">Fase atual<select data-fase="' + esc(v.id) + '">' + FASES.map(f => '<option' + (f === fase ? ' selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></label></div>' +
        '<div><ol class="tl">' + (et.length ? et.map(e => '<li class="' + (e.feito ? 'ok' : '') + '"><span class="dt">' + esc(fmt(e.data) || 'sem data') + '</span><span class="nm">' + esc(e.nome) + '</span>' +
        '<label class="chk" style="min-height:36px;font-size:14px"><input type="checkbox" data-done="' + esc(v.id) + '|' + esc(e.id) + '"' + (e.feito ? ' checked' : '') + '> feito</label>' +
        '<button class="x" type="button" data-del="' + esc(v.id) + '|' + esc(e.id) + '">remover</button>' + (e.nota ? '<span class="nt">' + esc(e.nota) + '</span>' : '') + '</li>').join('') : '<li><span class="note">Nenhuma etapa ainda.</span></li>') + '</ol>' +
        '<form class="addst" data-addst="' + esc(v.id) + '"><input name="nome" required placeholder="Etapa (ex.: Entrevista)" aria-label="Etapa"><input name="data" type="date" aria-label="Data"><button class="btn sm" type="submit">Adicionar etapa</button><input name="nota" placeholder="Anotação (opcional)" aria-label="Anotação"></form></div></article>';
}
const D = (s) => days(s) ?? 9999;
const num = (b) => (b ? 1 : 0);
function render() {
    const all = vagas, vs = vagas.filter(v => !v.descartada);
    const open = vs.filter(v => v.status !== 'radar' && v.status !== 'encerrada' && !v.inscrita && (days(v.prazo) === null || days(v.prazo) >= 0));
    const dated = open.filter(v => days(v.prazo) !== null).sort((a, b) => days(a.prazo) - days(b.prazo));
    const nx = dated[0];
    $('#next').innerHTML = nx ? '<div class="k">Próximo prazo</div><div class="n"><span>' + (days(nx.prazo) === 0 ? 'hoje' : days(nx.prazo) + (days(nx.prazo) === 1 ? ' dia' : ' dias')) + '</span></div><div class="t">' + esc(nx.titulo) + '</div><div class="d">' + esc(fmt(nx.prazo)) + ' · ' + esc(nx.org) + '</div>' : '<div class="k">Próximo prazo</div><div class="n">—</div><div class="d">Nenhum prazo em aberto</div>';
    const ins = vs.filter(v => v.inscrita);
    const last = buscas[0];
    $('#stats').innerHTML = '<span class="stat"><b>' + vs.length + '</b> vagas</span><span class="stat"><b>' + open.length + '</b> abertas para você</span><span class="stat"><b>' + ins.length + '</b> inscrições</span>' + (last ? '<span class="stat">Última busca: <b>' + esc(fmt(last.data)) + '</b></span>' : '');
    $('#cntA').textContent = String(ins.length);
    const wk = last ? last.data : vagas.map(v => v.semana || '').sort().pop();
    const week = vs.filter(v => v.semana === wk && v.origem !== 'manual').sort((a, b) => (num(a.inscrita) - num(b.inscrita)) || (num(a.status === 'radar') - num(b.status === 'radar')) || (D(a.prazo) - D(b.prazo)));
    $('#weekSub').textContent = week.length ? 'Novas na busca de ' + fmt(wk) + ', pelo prazo mais próximo.' : 'Nenhuma vaga nova nesta semana.';
    $('#week').innerHTML = week.length ? week.map(v => card(v, !!nx && v.id === nx.id)).join('') : '<div class="empty">A busca desta semana não achou nada novo dentro das suas regras. As anteriores continuam em Todas as vagas.</div>';
    const fT = $('#fTipo'), cur = fT.value, tipos = [...new Set(vagas.map(v => v.tipo))].sort();
    fT.innerHTML = '<option value="">Todos os tipos</option>' + tipos.map(t => '<option' + (t === cur ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
    const q = $('#q').value.trim().toLowerCase(), fE = $('#fEst').value, fL = $('#fLoc').value;
    const list = (fE === 'desc' ? all.filter(v => v.descartada) : vs).filter(v => (!fL || (fL === 'perto' ? ['Na região', 'Remoto'].includes(reg(v)) : fL === 'ext' ? reg(v) === 'Exterior' : reg(v) === 'Fora da região')) &&
        (!fT.value || v.tipo === fT.value) &&
        (!fE || fE === 'desc' || (fE === 'ins' ? v.inscrita : fE === 'pend' ? !v.inscrita && v.status !== 'radar' : fE === 'minha' ? v.origem === 'manual' : v.status === 'radar')) &&
        (!q || [v.titulo, v.org, v.tipo, v.local, v.encaixe, (v.competencias || []).join(' ')].join(' ').toLowerCase().includes(q)))
        .sort((a, b) => (num(a.inscrita) - num(b.inscrita)) || (num(a.status === 'radar') - num(b.status === 'radar')) || (D(a.prazo) - D(b.prazo)));
    $('#rows').innerHTML = list.length ? list.map(v => { const l = safe(v.link); return '<tr><td><label class="chk"><input type="checkbox" data-ins="' + esc(v.id) + '"' + (v.inscrita ? ' checked' : '') + ' aria-label="Já me inscrevi"></label></td><td><b>' + esc(v.titulo) + '</b><br><span class="note">' + esc(v.org) + '</span>' + (v.origem === 'manual' ? ' <span class="mine">sua</span>' : '') + '</td><td>' + esc(v.tipo) + '</td><td>' + esc(v.local) + regTag(v) + '</td><td>' + esc(v.remuneracao) + '</td><td class="nw">' + (v.status === 'radar' ? 'Radar' : v.prazo ? esc(fmt(v.prazo)) : esc(v.prazoTexto || '—')) + '</td><td>' + esc(v.aderencia || '—') + '</td><td>' + (l ? '<a href="' + esc(l) + '" target="_blank" rel="noopener">Abrir</a>' : '—') + (v.descartada ? ' <button class="x" type="button" data-show="' + esc(v.id) + '">restaurar</button>' : v.inscrita ? '' : ' <button class="x" type="button" data-hide="' + esc(v.id) + '" aria-label="Excluir vaga">excluir</button>') + '</td></tr>'; }).join('') : '<tr><td colspan="8" class="note">Nada com esses filtros.</td></tr>';
    const trk = [...ins].sort((a, b) => String(b.inscritaEm || '').localeCompare(String(a.inscritaEm || '')));
    $('#track').innerHTML = trk.length ? trk.map(trackCard).join('') : '<div class="empty">Quando você marcar "Já me inscrevi" em uma vaga, ela aparece aqui para você registrar as fases e as datas.</div>';
    $('#hist').innerHTML = buscas.length ? '<ul>' + buscas.map(b => '<li><b>' + esc(fmt(b.data)) + '</b>: ' + esc(b.resumo) + '</li>').join('') + '</ul>' : 'Nenhuma busca registrada ainda.';
}
// ---------- Gravação ----------
async function save(id, patch, undo) {
    busy.add(id);
    try {
        await db.atualizar(id, patch);
        $('#status').textContent = 'Salvo.';
        return true;
    }
    catch (e) {
        if (undo)
            undo();
        render();
        $('#status').textContent = 'Não consegui salvar agora. Tente de novo em instantes.';
        return false;
    }
    finally {
        busy.delete(id);
    }
}
const achar = (id) => vagas.find(x => x.id === id);
document.addEventListener('change', e => {
    const t = e.target, d = t.dataset || {};
    if (d.ins) {
        const v = achar(d.ins);
        if (!v || busy.has(v.id)) {
            render();
            return;
        }
        const val = t.checked, prev = { inscrita: v.inscrita, inscritaEm: v.inscritaEm, fase: v.fase, etapas: v.etapas };
        const patch = { inscrita: val, inscritaEm: val ? iso(today()) : null };
        if (val && !v.fase)
            patch.fase = 'Inscrita';
        if (val && !(v.etapas || []).length)
            patch.etapas = [{ id: uid(), nome: 'Inscrição enviada', data: iso(today()), feito: true, nota: '' }];
        Object.assign(v, patch);
        render();
        save(v.id, patch, () => Object.assign(v, prev));
    }
    if (d.fase) {
        const v = achar(d.fase);
        if (!v)
            return;
        const p = v.fase;
        v.fase = t.value;
        render();
        save(v.id, { fase: t.value }, () => { v.fase = p; });
    }
    if (d.done) {
        const [id, eid] = d.done.split('|');
        const v = achar(id);
        if (!v)
            return;
        const p = v.etapas;
        v.etapas = (v.etapas || []).map(x => x.id === eid ? Object.assign({}, x, { feito: t.checked }) : x);
        render();
        save(id, { etapas: v.etapas }, () => { v.etapas = p; });
    }
});
document.addEventListener('click', e => {
    const tgt = e.target;
    const ds = tgt.dataset || {};
    const c = tgt.closest && tgt.closest('[data-card]');
    if (c && (ds.tg || (!c.classList.contains('open') && !tgt.closest('a,button,input,label,select')))) {
        const id = c.dataset.card;
        openCards.has(id) ? openCards.delete(id) : openCards.add(id);
        render();
        return;
    }
    if (ds.hide || ds.show) {
        const id = (ds.hide || ds.show), v = achar(id);
        if (!v || busy.has(id))
            return;
        const val = !!ds.hide, p = v.descartada;
        v.descartada = val;
        openCards.delete(id);
        render();
        save(id, { descartada: val, descartadaEm: val ? iso(today()) : null }, () => { v.descartada = p; }).then(ok => { if (ok)
            $('#status').textContent = val ? 'Vaga excluída. Para trazer de volta, use o filtro "Excluídas por mim" em Todas as vagas.' : 'Vaga restaurada.'; });
        return;
    }
    const d = ds.del;
    if (!d)
        return;
    const [id, eid] = d.split('|');
    const v = achar(id);
    if (!v)
        return;
    const p = v.etapas;
    v.etapas = (v.etapas || []).filter(x => x.id !== eid);
    render();
    save(id, { etapas: v.etapas }, () => { v.etapas = p; });
});
document.addEventListener('submit', async (e) => {
    const f = e.target;
    if (f.dataset.addst) {
        e.preventDefault();
        const v = achar(f.dataset.addst);
        if (!v)
            return;
        const fd = new FormData(f);
        const nome = String(fd.get('nome') || '').trim();
        if (!nome)
            return;
        const p = v.etapas;
        v.etapas = [...(v.etapas || []), { id: uid(), nome, data: String(fd.get('data') || ''), nota: String(fd.get('nota') || '').trim(), feito: false }];
        render();
        save(v.id, { etapas: v.etapas }, () => { v.etapas = p; });
        return;
    }
    if (f.id === 'addForm') {
        e.preventDefault();
        const m = $('#addMsg');
        const fd = new FormData(f);
        const g = (k) => String(fd.get(k) || '').trim();
        const link = g('link');
        if (link && !link.startsWith('https://')) {
            m.textContent = 'O link precisa começar com https://';
            return;
        }
        const id = slug(g('org') + '-' + g('titulo'));
        if (!id) {
            m.textContent = 'Preencha nome e organização.';
            return;
        }
        const dup = vagas.find(v => v.id === id || (link && normLink(v.link) === normLink(link)));
        if (dup) {
            m.textContent = 'Essa vaga já está na lista: ' + dup.titulo;
            return;
        }
        m.textContent = 'Salvando…';
        try {
            const nova = await db.criar({ id, titulo: g('titulo'), org: g('org'), tipo: g('tipo'), link, prazo: g('prazo'), prazoTexto: g('prazo') ? '' : 'Sem prazo informado', remuneracao: g('remuneracao'), local: g('local'), modalidade: g('modalidade'), horario: g('horario'), periodo: g('periodo'), porque: g('porque'), encaixe: '', aderencia: '', competencias: [], requisitos: '', fonte: 'Adicionada pela Kat', origem: 'manual', semana: iso(today()), status: 'aberta', inscrita: false });
            vagas.push(nova);
            render();
            f.reset();
            m.textContent = 'Vaga adicionada. Ela está em Todas as vagas.';
        }
        catch (err) {
            m.textContent = err instanceof ErroApi && err.status === 409 ? 'Essa vaga já está na lista.' : 'Não consegui salvar agora. Tente de novo em instantes.';
        }
    }
});
$('#q').addEventListener('input', render);
$('#fTipo').addEventListener('change', render);
$('#fEst').addEventListener('change', render);
$('#fLoc').addEventListener('change', render);
// ---------- Carregamento e atualização automática ----------
const timer = setTimeout(() => { if (!vagas.length)
    $('#status').textContent = 'O banco de dados está demorando para responder. Abra a página de novo em instantes.'; }, 10000);
let carregando = false;
async function carregar() {
    if (carregando || busy.size)
        return;
    carregando = true;
    try {
        const [vs, bs] = await Promise.all([db.vagas(), db.buscas()]);
        clearTimeout(timer);
        if (busy.size)
            return; // não sobrescreve uma gravação em andamento
        vagas = vs;
        buscas = bs.sort((a, b) => String(b.data).localeCompare(String(a.data)));
        const ativo = document.activeElement;
        // evita redesenhar enquanto a pessoa digita num formulário de etapa
        if (ativo && ativo.closest && ativo.closest('form.addst'))
            return;
        render();
    }
    catch (e) {
        if (!(e instanceof ErroApi && e.status === 401)) {
            clearTimeout(timer);
            if (!vagas.length)
                $('#status').textContent = 'Não consegui ler as vagas agora.';
        }
    }
    finally {
        carregando = false;
    }
}
carregar();
setInterval(() => { if (document.visibilityState === 'visible')
    carregar(); }, 60000);
window.addEventListener('focus', () => { carregar(); });
// ---------- Instalar como app (PWA) ----------
(() => {
    if ('serviceWorker' in navigator)
        navigator.serviceWorker.register(window.ESTRELA.sw, { scope: '/' }).catch(() => { });
    const btn = $('#instBtn'), box = $('#inst');
    let pedido = null;
    window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); pedido = ev; btn.textContent = 'Instalar como app'; box.style.display = 'block'; });
    window.addEventListener('appinstalled', () => { box.style.display = 'none'; pedido = null; });
    btn.addEventListener('click', async () => {
        if (!pedido)
            return;
        try {
            await pedido.prompt();
            const r = await pedido.userChoice;
            if (r.outcome === 'accepted')
                box.style.display = 'none';
            pedido = null;
        }
        catch (e) {
            $('#status').textContent = 'Não consegui instalar agora.';
        }
    });
})();
export {};
