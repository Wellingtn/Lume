'use strict';
// Autoteste: roda o app de verdade, importa livros de exemplo, abre, vira página,
// desenha e tira prints em scripts/shots/. Uso: npm run selftest -- [pdf] [epub]
const path = require('node:path');
const fs = require('node:fs');

const SHOTS = process.env.ESTANTE_SHOTS || path.join(__dirname, 'shots');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function selftest(win, { importFiles }) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const wc = win.webContents;
  const js = (code) => wc.executeJavaScript(code, true);
  const shot = async (name) => {
    const img = await wc.capturePage();
    fs.writeFileSync(path.join(SHOTS, name + '.png'), img.toPNG());
    console.log('[selftest] print', name);
  };
  const errors = [];
  wc.on('console-message', (e) => {
    const { level, message } = e;
    if (level === 'error' || level === 3) errors.push(message);
    console.log('[renderer]', message);
  });

  try {
    await new Promise((r) => (wc.isLoading() ? wc.once('did-finish-load', r) : r()));
    await wait(800);
    const samples = process.argv.filter((a) => /\.(pdf|epub)$/i.test(a));
    if (samples.length) {
      await importFiles(samples);
      await js(`__estante.library.refresh()`);
      await wait(5000);
    }
    await shot('01-estante');

    // ESTANTE_TEST_ONLY=leitura: só a parte de leitura e metas (sem simular mouse).
    const only = process.env.ESTANTE_TEST_ONLY;
    if (!only) {
    // Menu de 3 pontos
    await js(`document.querySelector('.kebab')?.click()`);
    await wait(300);
    await shot('02-menu');
    await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);

    // Entrada real (mouse/teclado) no PDF: clique na lateral, espaço e caneta.
    if (await js(`!!__estante.library.books.find(b=>b.format==='pdf')`)) {
      await js(`(()=>{const b=__estante.library.books.find(b=>b.format==='pdf'); document.getElementById('library-view').hidden=true; return __estante.reader.open(b)})()`);
      await wait(2000);
      await js(`__estante.reader.setDouble(false)`);
      await wait(800);
      const label = () => js(`document.getElementById('page-label').textContent`);
      const rect = await js(`(()=>{const r=document.getElementById('book').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}})()`);
      const click = async (x, y) => {
        wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
        wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
      };
      const p0 = await label();
      await click(Math.round(rect.x + rect.w * 0.85), Math.round(rect.y + rect.h / 2));
      await wait(1200);
      const p1 = await label();
      wc.sendInputEvent({ type: 'keyDown', keyCode: 'Space' });
      wc.sendInputEvent({ type: 'char', keyCode: ' ' });
      wc.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
      await wait(1200);
      const p2 = await label();
      await click(Math.round(rect.x + rect.w * 0.15), Math.round(rect.y + rect.h / 2));
      await wait(1200);
      const p3 = await label();
      console.log('[selftest] navegação:', JSON.stringify([p0, p1, p2, p3]));
      if (!(p1 !== p0 && p2 !== p1 && p3 === p1)) errors.push('navegação por clique/espaço não andou como esperado');

      await js(`document.querySelector('.tool[data-tool=pen]').click()`);
      const y = Math.round(rect.y + rect.h * 0.5);
      wc.sendInputEvent({ type: 'mouseDown', x: Math.round(rect.x + rect.w * 0.2), y, button: 'left', clickCount: 1 });
      for (let i = 1; i <= 12; i++) {
        wc.sendInputEvent({ type: 'mouseMove', x: Math.round(rect.x + rect.w * (0.2 + i * 0.05)), y: y + Math.round(Math.sin(i) * 20), button: 'left', modifiers: ['leftButtonDown'] });
        await wait(20);
      }
      wc.sendInputEvent({ type: 'mouseUp', x: Math.round(rect.x + rect.w * 0.8), y, button: 'left', clickCount: 1 });
      await wait(300);
      const strokes = await js(`(()=>{const r=__estante.reader; return r.store.get(r.boxes[0].key).strokes.length})()`);
      console.log('[selftest] traços desenhados com o mouse:', strokes);
      if (strokes !== 1) errors.push('caneta com mouse não gravou o traço');
      await shot('05-pdf-caneta-mouse');
      wc.sendInputEvent({ type: 'keyDown', keyCode: 'z', modifiers: ['control'] });
      await wait(200);
      const afterUndo = await js(`(()=>{const r=__estante.reader; return r.store.get(r.boxes[0].key).strokes.length})()`);
      if (afterUndo !== 0) errors.push('Ctrl+Z não desfez o traço');
      await js(`document.querySelector('.tool[data-tool=nav]').click(); __estante.reader.close()`);
      await wait(800);
    }

    // Persistência: desenha, avança, volta, fecha e reabre — o desenho tem que continuar lá.
    for (const fmt of ['pdf', 'epub']) {
      const has = await js(`!!__estante.library.books.find(b=>b.format==='${fmt}')`);
      if (!has) continue;
      const openIt = `(()=>{const b=__estante.library.books.find(b=>b.format==='${fmt}'); document.getElementById('library-view').hidden=true; return __estante.reader.open(b)})()`;
      await js(openIt);
      await wait(2000);
      for (const dbl of [false, true]) {
        await js(`__estante.reader.setDouble(${dbl})`);
        await wait(1000);
        await js(`__estante.reader.turn('next')`);
        await wait(1300);
        const key0 = await js(`__estante.reader.boxes[0].key`);
        await js(`(()=>{const r=__estante.reader,b=r.boxes[0],s=r.store.snapshot([b.key]);
          r.store.edit(b.key).strokes.push({tool:'pen',color:'#b3261e',width:0.006,points:[[0.2,0.4],[0.6,0.45]]}); r.store.commit(s);})()`);
        for (const d of ['next', 'next', 'prev', 'prev']) {
          await js(`__estante.reader.turn('${d}')`);
          await wait(1300);
        }
        const back = await js(`(()=>{const r=__estante.reader; return {key:r.boxes[0].key, n:r.store.get(r.boxes[0].key).strokes.length}})()`);
        console.log(`[selftest] persistência ${fmt} ${dbl ? 'duas' : 'uma'}:`, key0, '→', JSON.stringify(back));
        if (back.n < 1) errors.push(`${fmt}/${dbl ? 'duas' : 'uma'}: desenho sumiu ao voltar para a página`);
      }
      await js(`__estante.reader.close()`);
      await wait(800);
      await js(openIt);
      await wait(2500);
      const n = await js(`Object.keys(__estante.reader.store.pages).length`);
      const vis = await js(`__estante.reader.boxes.map(b=>__estante.reader.store.get(b.key).strokes.length)`);
      console.log(`[selftest] reaberto ${fmt}: páginas com anotação=${n}, traços visíveis=${JSON.stringify(vis)}`);
      if (!vis.some((x) => x > 0)) errors.push(`${fmt}: desenho sumiu ao reabrir o livro`);
      await js(`__estante.reader.close()`);
      await wait(800);
    }

    for (const fmt of ['pdf', 'epub']) {
      const has = await js(`!!__estante.library.books.find(b=>b.format==='${fmt}')`);
      if (!has) continue;
      await js(`(()=>{const b=__estante.library.books.find(b=>b.format==='${fmt}'); document.getElementById('library-view').hidden=true; return __estante.reader.open(b)})()`);
      await wait(2500);
      await js(`__estante.reader.setDouble(true)`);
      await wait(1500);
      await shot(`10-${fmt}-duas-paginas`);

      // virada animada: print no meio da animação
      js(`__estante.reader.turn('next')`);
      await wait(420);
      await shot(`11-${fmt}-virando`);
      await wait(1200);
      await shot(`12-${fmt}-depois`);

      // desenho + marca-texto + post-it via API interna
      await js(`(async()=>{
        const r=__estante.reader; const b=r.boxes[r.boxes.length-1];
        const s=r.store.snapshot([b.key]);
        r.store.edit(b.key).strokes.push({tool:'pen',color:'#b3261e',width:0.006,points:[[0.15,0.3],[0.3,0.35],[0.5,0.3],[0.7,0.38]]});
        r.store.edit(b.key).strokes.push({tool:'highlighter',color:'#ffe14d',width:0.03,points:[[0.12,0.2],[0.8,0.2]]});
        r.store.edit(b.key).strokes.push({tool:'line',color:'#1f5fae',width:0.004,points:[[0.12,0.25],[0.8,0.25]]});
        r.store.edit(b.key).notes.push({id:'t1',x:0.5,y:0.55,w:0.3,h:0.2,color:'#fde68a',text:'Rever este trecho'});
        r.store.commit(s);
      })()`);
      await wait(400);
      await shot(`13-${fmt}-anotacoes`);

      await js(`__estante.reader.zoomTo(2)`);
      await wait(1500);
      await shot(`14-${fmt}-zoom-minimapa`);
      // Virada com zoom: a animação tem que acontecer e a página tem que andar.
      const before = await js(`document.getElementById('page-label').textContent`);
      js(`__estante.reader.turn('next')`);
      await wait(400);
      const overlay = await js(`!!document.querySelector('.flip-overlay')`);
      await shot(`14b-${fmt}-zoom-virando`);
      await wait(1300);
      const after = await js(`document.getElementById('page-label').textContent`);
      console.log(`[selftest] virada com zoom ${fmt}: animação=${overlay}`, before, '→', after);
      if (!overlay) errors.push(`${fmt}: sem animação com zoom`);
      if (before === after) errors.push(`${fmt}: virada com zoom não andou`);
      await js(`__estante.reader.turn('prev')`);
      await wait(1300);
      await js(`__estante.reader.zoomTo(1)`);
      await js(`__estante.reader.setDouble(false)`);
      await wait(1200);
      js(`__estante.reader.turn('prev')`);
      await wait(380);
      await shot(`15-${fmt}-uma-pagina-voltando`);
      await wait(1200);

      // Luz da leitura: abajur seguindo o mouse, foto da virada sem o escuro, foco no livro.
      await js(`__estante.reader.setDouble(true)`);
      await wait(1500);
      await js(`document.getElementById('btn-light').click()`);
      await wait(250);
      if (fmt === 'pdf') await shot('16-menu-luz');
      await js(`document.querySelector('.popover [role=menuitemradio]:nth-child(2)').click()`);
      const br = await js(`(()=>{const r=document.getElementById('book').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}})()`);
      const mx = Math.round(br.x + br.w * 0.3);
      const my = Math.round(br.y + br.h * 0.4);
      wc.sendInputEvent({ type: 'mouseMove', x: mx, y: my });
      await wait(300);
      const lamp = await js(`(()=>{const a=__estante.reader.ambient; return {on:a.isLamp, x:a.x, y:a.y, canvas:!document.querySelector('.lamp-dark').hidden}})()`);
      console.log(`[selftest] abajur ${fmt}:`, JSON.stringify(lamp), 'mouse', mx, my);
      if (!lamp.on || !lamp.canvas) errors.push(`${fmt}: abajur não ligou`);
      if (Math.abs(lamp.x - mx) > 2 || Math.abs(lamp.y - my) > 2) errors.push(`${fmt}: a luz não seguiu o mouse`);
      await shot(`16-${fmt}-abajur`);
      // A foto tirada com o abajur, depois de limpa, tem que bater com a página sem abajur.
      const diff = await js(`(async()=>{
        const r=__estante.reader, a=r.ambient;
        const b=document.getElementById('book').getBoundingClientRect();
        const rect={x:b.x,y:b.y,width:b.width,height:b.height};
        const lit=await a.capture(rect,(q)=>window.estante.capture(q));
        a.setActive(false);
        await new Promise(res=>setTimeout(res,250));
        const plain=await window.estante.capture(rect);
        a.setActive(true);
        const px=async(u)=>{const i=new Image(); i.src=u; await i.decode(); const c=document.createElement('canvas'); c.width=i.naturalWidth; c.height=i.naturalHeight; const x=c.getContext('2d'); x.drawImage(i,0,0); return x.getImageData(0,0,c.width,c.height).data;};
        const A=await px(lit), B=await px(plain);
        let s=0,n=0; for(let k=0;k<Math.min(A.length,B.length);k+=4){s+=Math.abs(A[k]-B[k])+Math.abs(A[k+1]-B[k+1])+Math.abs(A[k+2]-B[k+2]);n+=3;}
        return Math.round(s/n*10)/10;
      })()`);
      console.log(`[selftest] foto com abajur limpa ${fmt}: diferença média por canal = ${diff}`);
      if (!(diff < 10)) errors.push(`${fmt}: foto da virada sai escurecida pelo abajur (${diff})`);
      js(`__estante.reader.turn('next')`);
      await wait(420);
      await shot(`16b-${fmt}-abajur-virando`);
      await wait(1200);
      await js(`__estante.reader.ambient.setMode('focus')`);
      await wait(700);
      await shot(`17-${fmt}-foco-no-livro`);
      await js(`__estante.reader.ambient.setMode('focus')`);
      const off = await js(`__estante.reader.prefs.light.mode`);
      if (off !== 'off') errors.push('luz não voltou ao normal');
      await js(`__estante.reader.close()`);
      await wait(800);
    }
    await shot('20-estante-final');

    }
    // Leitura: o que o leitor contou de verdade, depois dias de exemplo para a página.
    const real = await js(`window.estante.getStats().then(s=>JSON.stringify(Object.values(s.days).reduce((a,d)=>({sec:a.sec+d.sec,pages:a.pages+d.pages}),{sec:0,pages:0})))`);
    console.log('[selftest] leitura contada no teste:', real);
    if (!only && !JSON.parse(real).pages) errors.push('páginas lidas não foram contadas');
    await js(`(async()=>{
      const ids=__estante.library.books.map(b=>b.id); const t=new Date();
      const mins=[22,35,0,18,41,25,30,12,0,27,33,45,20,8];
      for(let i=13;i>=1;i--){const d=new Date(t-i*864e5); const k=d.toISOString().slice(0,10); const m=mins[13-i]; if(!m) continue;
        await window.estante.addStats(k, ids[i%ids.length], m*60, Math.round(m*(0.7+((i*37)%10)/20)));}
      await window.estante.addStats(new Date(t.getTime()-t.getTimezoneOffset()*6e4).toISOString().slice(0,10), ids[0], 14*60, 11);
      const b=__estante.library.books[0];
      await window.estante.update(b.id,{goal:{until:new Date(Date.now()+12*864e5).toISOString().slice(0,10),from:0,set:new Date(Date.now()-5*864e5).toISOString().slice(0,10)}});
      __estante.library.books=await window.estante.list();
      __estante.library.filter='stats'; __estante.library.render();
    })()`);
    await wait(900);
    const hero = await js(`[...document.querySelectorAll('.hero-value')].map(e=>e.textContent).join(' | ')`);
    console.log('[selftest] destaque da Leitura:', hero);
    if (!/h|min/.test(hero) || /—/.test(hero)) errors.push('números da Leitura vazios: ' + hero);
    await shot('23-leitura');
    await js(`document.getElementById('lib-scroll').scrollTop=9999`);
    await wait(300);
    await shot('24-leitura-ritmo');
    await js(`window.estante.setTheme('dark')`);
    await wait(600);
    await js(`document.getElementById('lib-scroll').scrollTop=0`);
    await shot('25-leitura-escuro');
    await js(`window.estante.setTheme('light')`);
    await js(`__estante.library.filter='all'; __estante.library.render()`);
    await wait(400);
    await shot('26-biblioteca-meta');

    // Barrinha da meta no canto do leitor, e páginas contadas ao virar.
    await js(`(()=>{const b=__estante.library.books.find(b=>b.format==='pdf')||__estante.library.books[0]; document.getElementById('library-view').hidden=true; return __estante.reader.open(b)})()`);
    await wait(2500);
    await js(`__estante.reader.tracker.turned(3)`);
    const meter = await js(`(()=>{const m=document.getElementById('goal-meter'); return JSON.stringify({hidden:m.hidden, goal:m.style.getPropertyValue('--goal'), title:m.title})})()`);
    console.log('[selftest] barrinha da meta:', meter);
    if (JSON.parse(meter).hidden) errors.push('barrinha da meta não apareceu');
    await shot('27-leitor-meta');
    await js(`__estante.reader.close()`);
    await wait(800);
    const after = await js(`window.estante.getStats().then(s=>{const d=new Date(); const k=new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10); return JSON.stringify(s.days[k])})`);
    console.log('[selftest] hoje depois de fechar:', after.slice(0, 120));
    if (JSON.parse(after).pages < 14) errors.push('páginas viradas não foram somadas ao fechar');

    // Modo escuro: biblioteca e EPUB com página escura.
    await js(`window.estante.setTheme('dark')`);
    await wait(600);
    const dark = await js(`matchMedia('(prefers-color-scheme: dark)').matches`);
    if (!dark) errors.push('modo escuro não ligou');
    await shot('21-escuro-biblioteca');
    if (await js(`!!__estante.library.books.find(b=>b.format==='epub')`)) {
      await js(`(()=>{const b=__estante.library.books.find(b=>b.format==='epub'); document.getElementById('library-view').hidden=true; return __estante.reader.open(b)})()`);
      await wait(2500);
      await shot('22-escuro-leitor-epub');
      await js(`__estante.reader.close()`);
      await wait(600);
    }
    await js(`window.estante.setTheme(localStorage.getItem('lume.theme') || 'system')`);
  } catch (err) {
    console.error('[selftest] falhou', err);
    errors.push(String(err));
  }
  console.log('[selftest] erros:', errors.length ? errors : 'nenhum');
  setTimeout(() => process.exit(errors.length ? 1 : 0), 200);
};
