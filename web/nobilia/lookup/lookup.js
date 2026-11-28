'use strict';
const pageImage = num => globalThis.embeddedPages?.[num] || 'pages/'+num+'.webp';
const byId = id => document.getElementById(id);
const esc = text => String(text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s‐‑–-]+/g,'');
const phrases = Object.keys(terms).sort((a,b)=>b.length-a.length);
const pattern = new RegExp('\\b(?:'+phrases.map(p=>p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\b','gi');
const translate = s => s.replace(pattern, word=>terms[word.toLowerCase()]).replace(/([\u3400-\u9fff]) +(?=[\u3400-\u9fff])/g,'$1');
const entries = catalog.flatMap(page=>page[5].map(([name,desc,box,rows])=>{
  const title=translate(name), config=translate(desc);
  return {page,name,desc,box,rows,title,config,text:normalize([title,config,name,desc].join(' '))};
}));
const aliases={'底柜':'地柜','下柜':'地柜','上柜':'吊柜','壁柜':'吊柜','角柜':'转角','角落':'转角','抽斗':'抽屉','内置':'嵌入式','层板':'搁板','层架':'搁板','水盆':'水槽','冷藏柜':'冰箱','无把手':'无拉手','拉出式':'拉出'};
const vocabulary=[...new Set([...Object.values(terms),...Object.values(aliases),'柜','门'])].sort((a,b)=>b.length-a.length);
function tokens(q){
  for(const [from,to] of Object.entries(aliases)) q=q.replaceAll(from,to);
  const out=[];
  for(let i=0;i<q.length;){
    const rest=q.slice(i), word=vocabulary.find(w=>rest.startsWith(w)) || rest.match(/^[a-z0-9.]+/i)?.[0];
    if(word){out.push(normalize(word));i+=word.length;}else{i++;}
  }
  return [...new Set(out.filter(Boolean))];
}
function search(q){
  const key=normalize(q), hits=[];
  const width=q.match(/(?:宽(?:度)?\s*(\d+(?:\.\d+)?)\s*(厘米|毫米|cm|mm)|(?:(\d+(?:\.\d+)?)\s*(厘米|毫米|cm|mm)\s*宽))/i);
  const widthCm=width?Number(width[1]||width[3])*(/毫米|mm/i.test(width[2]||width[4])?0.1:1):null;
  let description=width?q.replace(width[0],''):q;
  description=description.replace(/带有|带|配有|需要|想要/g,'').replace(/([一二两三四五六七八九]|\d+)\s*(个|块|扇|层|只)?\s*(抽屉|门板|搁板|翻门)/g,(_,n,measure,component)=>(Number(n)||'一二三四五六七八九'.indexOf(n.replace('两','二'))+1)+component);
  const counts=description.match(/\d+(?:抽屉|门板|搁板|翻门)/g)||[];
  const words=tokens(description.toLowerCase());
  if(!key)return [];
  for(const entry of entries){
    const exact=entry.rows.filter(([code,no])=>normalize(code)===key || no===key);
    const family=entry.rows.filter(([code])=>normalize(code.split(' ')[0])===key);
    if(exact.length || family.length){hits.push({entry,rows:exact.length?exact:family,score:exact.length?1000:500});continue;}
    if(/^[a-z0-9-]*\d[a-z0-9-]*$/i.test(q.trim()) || !words.length || !words.every(w=>entry.text.includes(w)))continue;
    if(!counts.every(c=>entry.text.includes(c)))continue;
    const rows=widthCm===null?entry.rows:entry.rows.filter(([code])=>code.split(/\s+/)[1]===String(widthCm));
    if(!rows.length)continue;
    hits.push({entry,rows,score:words.filter(w=>normalize(entry.title).includes(w)).length});
  }
  return hits.sort((a,b)=>b.score-a.score);
}
let hits=[],shown=0;
function renderMore(){
  const fragment=document.createDocumentFragment();
  for(const {entry:e,rows} of hits.slice(shown,shown+12)){
    const [num,file,local,w,h]=e.page,[x,y,bw,bh]=e.box;
    const article=document.createElement('article');
    const priceCount=Math.max(...rows.map(r=>r[2].length));
    const cols=Array.from({length:priceCount},(_,i)=>priceCount===7?'价组 '+(i+1):priceCount===1?'点数':'原表第 '+(i+1)+' 列');
    article.innerHTML='<div class="drawing" style="aspect-ratio:'+bw+'/'+bh+'"><img loading="lazy" alt="原册对应柜体图" src="'+pageImage(num)+'" style="width:'+w/bw*100+'%;transform:translate('+(-x/w*100)+'%,'+(-y/h*100)+'%)"></div><div><small>原册第 '+num+' 页 · 分片 '+file.match(/part(\d+)/)[1]+' 第 '+local+' 页</small><h2>'+esc(e.title)+'</h2><p>'+esc(e.config)+'</p><details><summary>英文原文</summary>'+esc(e.name+' '+e.desc)+'</details><p>手册价格点数（Points）</p><div class="scroll"><table><thead><tr>'+['型号 / 规格','订货号',...cols].map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([code,no,prices])=>'<tr>'+[code,no,...prices].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p><button type="button">查看完整单页</button></p></div>';
    article.querySelector('button').onclick=()=>{byId('caption').textContent='原册第 '+num+' 页 · '+file+' · PDF 第 '+local+' 页';byId('full').src=pageImage(num);byId('viewer').showModal();};
    if (/[a-z]{3}/i.test((e.title+' '+e.config).replace(/Maxi|Cargo|Ambia/gi,'')) && 'Translator' in globalThis) {
      const button=document.createElement('button');
      button.textContent='翻译完整英文说明';
      button.onclick=async()=>{
        button.disabled=true;
        try {
          const translator=await Translator.create({sourceLanguage:'en',targetLanguage:'zh'});
          article.querySelector('h2').textContent=await translator.translate(e.name);
          if(e.desc)article.querySelector('div:nth-child(2) > p').textContent=await translator.translate(e.desc);
          translator.destroy();button.remove();
        } catch {
          button.textContent='浏览器翻译暂不可用，点击重试';button.disabled=false;
        }
      };
      article.querySelector('details').after(button);
    }
    fragment.append(article);
  }
  shown+=12;byId('results').append(fragment);byId('more').hidden=shown>=hits.length;
}
function update(){
  const q=byId('query').value.trim();hits=search(q);shown=0;byId('results').replaceChildren();
  byId('status').textContent=!q?'可按柜体用途、开启方式或完整代码查询。':hits.length?'找到 '+hits.length+' 组柜体配置':'未找到对应配置。可减少描述词，或核对完整型号及后缀。';
  renderMore();
}
byId('more').onclick=renderMore;byId('query').oninput=update;update();
