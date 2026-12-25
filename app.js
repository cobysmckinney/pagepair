(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const pair = [ ...document.querySelectorAll('.editor') ].map(el => ({
    html: el.querySelector('textarea'), url: el.querySelector('.url'), open: el.querySelector('.open'),
    file: el.querySelector('.file'), nums: el.querySelector('.nums'), code: el.querySelector('.code'), color: el.querySelector('.color')
  }));
  const report = $('#findings'), count = $('#count'), save = $('#save'), error = $('#error');
  const text = (tag, value, cls) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.textContent = value;
    return el;
  };
  function icon(name,cls='') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href','#'+name);
    svg.setAttribute('aria-hidden','true');
    if (cls) svg.setAttribute('class',cls);
    svg.append(use);
    return svg;
  }
  let rows = null;
  function mark(html) {
    const out=document.createDocumentFragment();
    const tags=/<\/?[a-zA-Z][^<>]*>/g;
    let from=0;
    for (const tag of html.matchAll(tags)) {
      out.append(html.slice(from,tag.index));
      const span = document.createElement('span');
      span.className='tag';
      const parts=tag[0].split(/("[^"]*"|'[^']*')/g);
      for(let i=0;i<parts.length;i++) span.append(i%2 ? text('span',parts[i],'val') : parts[i]);
      out.append(span);
      from=tag.index+tag[0].length;
    }
    out.append(html.slice(from)+'\n');
    return out;
  }
  function sync(e) {
    e.nums.scrollTop=e.color.scrollTop=e.html.scrollTop;
    e.color.scrollLeft=e.html.scrollLeft;
  }
  function paint(e) {
    const value=e.html.value, large=value.length>24000;
    e.code.classList.toggle('plain',large);
    e.color.replaceChildren(large ? '' : mark(value));
    const lines=value.split('\n',50001).length;
    e.nums.textContent=lines>50000?'':Array.from({length: lines},(_,i)=>i+1).join('\n')+'\n';
    sync(e);
  }
  function reset(reason='Compare the pages to see changes.') {
    error.textContent='';
    save.disabled=true;
    rows=null;
    report.replaceChildren(text('p',reason,'notice'));
    count.textContent='';
  }
  function run() {
    reset();
    try {
      rows=Pagepair.compare(...pair.map(e=>({url:e.url.value.trim(),html:e.html.value})));
      count.textContent=rows.length+(rows.length===1 ? ' finding' : ' findings');
      save.disabled=false;
      report.replaceChildren();
      if (!rows.length) report.append(text('p','No issues found in the checked HTML. Verify live links and submit a test form on staging before launch.','notice'));
      for(const r of rows){
        const row=document.createElement('details'), summary=document.createElement('summary');
        const cls=r.level.toLowerCase();
        const label=text('span',r.level,'priority '+cls);
        label.prepend(icon(cls));
        summary.append(label,text('span',r.title,'finding'),text('span',r.evidence,'evidence'),icon('chevron','caret'));
        row.append(summary,text('p',r.action));
        report.append(row);
      }
    } catch (ex) { error.textContent=ex.message; }
  }
  function set(el, html, url) {
    el.url.value=url;
    el.html.value=html;
    el.html.scrollTop=el.html.scrollLeft=0;
    el.file.value='';
    paint(el);
  }
  function example() {
    set(pair[0],'<title>Garden fences</title>\n<h1>Garden fences</h1>\n<a href="/fences/">Styles</a>\n<a href="/free-quote/">Free quote</a>','https://example.org/');
    set(pair[1],'<title>Garden fences</title>\n<meta name="robots" content="noindex">\n<h1>Garden fences</h1>\n<a href="https://example.org//fences/">Styles</a>','https://example.org/');
    run();
  }
  for(const e of pair) {
    e.html.addEventListener('scroll',()=>sync(e),{passive:true});
    e.html.addEventListener('input',()=>{paint(e);reset()});
    e.url.addEventListener('input',()=>reset());
    e.open.addEventListener('click',()=>e.file.click());
    e.file.addEventListener('change',async()=>{
      const f=e.file.files[0];
      if(!f) return;
      reset();
      if(f.size>2*1024*1024 || !/\.html?$/i.test(f.name)) {
        error.textContent='Choose an .html or .htm file up to 2 MB.';
        e.file.value='';
        return;
      }
      try{
        const input=await f.text();
        if(e.file.files[0]!==f) return;
        set(e,input,e.url.value==='https://example.org/'?'':e.url.value);
        reset('Confirm both page URLs, then compare.');
        e.url.focus();
      } catch {error.textContent='The file could not be read. Open it again or paste its HTML.';}
    });
  }
  $('#load').addEventListener('click',example);
  $('#clear').addEventListener('click',()=>{pair.forEach(el=>set(el,'',''));reset();pair[0].url.focus()});
  $('#pair').addEventListener('submit',ev=>{ev.preventDefault();run()});
  save.addEventListener('click',()=>{
    if(!rows) return;
    const blob=new Blob(['\ufeff',Pagepair.csv(rows)],{type:'text/csv;charset=utf-8'});
    const link=document.createElement('a');
    link.download='pagepair-check.csv';
    link.href=URL.createObjectURL(blob);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  });
  example();
})();
