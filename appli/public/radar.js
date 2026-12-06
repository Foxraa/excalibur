/* Le radar des matières : où en est l'enfant, matière par matière.
   axesRadar(n) prend les compteurs d'une matière ({acquis, progres, vu, fragile, avenir, total}) :
   - vus : les objectifs déjà vus en classe (tout sauf « Pas encore vu ») ;
   - maitrise : la part de ces objectifs qui est sue, de 0 à 1, « En bonne voie » comptant pour moitié ;
     null tant que moins de MIN_VUS objectifs sont vus (un seul objectif su donnerait 100 %, ce qui ne dit rien).
   On rapporte à ce qui a été vu, pas à tout le programme : en début d'année, le radar serait sinon écrasé au centre.
   radarSVG(axes) le dessine : axes = [{nom, c, maitrise, sous, titre, avant}], trois axes au moins ; sous est la petite ligne sous le nom.
   avant (facultatif) : la maîtrise à une date passée. Si au moins une matière en a une, la forme d'avant est dessinée
   en pointillé sous la zone verte, et l'écart en points s'affiche à côté du pourcentage. */
(function(global){
  const MIN_VUS=3;
  function axesRadar(n){
    const t=n&&n.total||0,vus=t-(n&&n.avenir||0);
    const su=(n&&n.acquis||0)+.5*(n&&n.progres||0);
    return {vus,total:t,maitrise:vus>=MIN_VUS?Math.round(1000*su/vus)/1000:null};
  }

  const echap=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const borne=v=>Math.max(0,Math.min(1,v||0));
  const aVal=v=>v!==null&&v!==undefined;
  // L'écart en points de pourcentage, arrondis comme les pourcentages affichés ; null s'il n'y a rien à comparer.
  const ecart=a=>aVal(a.maitrise)&&aVal(a.avant)?Math.round(100*a.maitrise)-Math.round(100*a.avant):null;
  const signe=d=>d>0?'+'+d:'−'+(-d);

  function radarSVG(axes,{taille=340}={}){
    if(!Array.isArray(axes)||axes.length<3)return '';
    const W=taille+280,H=taille+90,cx=W/2,cy=H/2,R=taille/2-6,k=axes.length;
    const ang=i=>-Math.PI/2+2*Math.PI*i/k;
    const pt=(i,v)=>[cx+R*v*Math.cos(ang(i)),cy+R*v*Math.sin(ang(i))].map(x=>Math.round(x*10)/10);
    const poly=vals=>vals.map((v,i)=>pt(i,borne(v)).join(',')).join(' ');
    const anneaux=[.25,.5,.75,1].map(f=>`<polygon points="${poly(axes.map(()=>f))}" fill="none" stroke="var(--line)" stroke-dasharray="${f===1?'0':'3 4'}"/>`).join('');
    const rayons=axes.map((_,i)=>{const [x,y]=pt(i,1);return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--line)"/>`}).join('');
    const pcts=[.5,1].map(f=>`<text x="${cx+4}" y="${Math.round(cy-R*f+12)}" class="rd-pct">${f*100} %</text>`).join('');
    const noms=axes.map((a,i)=>{const [x,y]=pt(i,1.12);const c=Math.cos(ang(i)),s=Math.sin(ang(i));
      const ta=Math.abs(c)<.2?'middle':c>0?'start':'end',dy=s<-.5?-14:s>.5?12:0,vide=!aVal(a.maitrise),d=ecart(a);
      return `<text x="${x}" y="${y+dy}" text-anchor="${ta}" class="rd-nom"${vide?' opacity=".55"':''}><title>${echap(a.titre||a.nom)}</title>`
        +`<tspan x="${x}" style="fill:${echap(a.c||'var(--ink)')}">${echap(a.nom)}${vide?'':` <tspan class="rd-val">${Math.round(100*a.maitrise)} %</tspan>`}${d?`<tspan class="rd-ecart ${d>0?'rd-plus':'rd-moins'}"> ${signe(d)}</tspan>`:''}</tspan>`
        +(a.sous?`<tspan x="${x}" dy="15" class="rd-sous">${echap(a.sous)}</tspan>`:'')+`</text>`}).join('');
    const points=axes.map((a,i)=>{if(!aVal(a.maitrise))return '';const [x,y]=pt(i,borne(a.maitrise));
      return `<circle cx="${x}" cy="${y}" r="5" fill="${echap(a.c||'var(--ok)')}" stroke="var(--surface)" stroke-width="2"><title>${echap(a.titre||a.nom)}</title></circle>`}).join('');
    const desc=axes.map(a=>{const d=ecart(a);return `${a.nom} : ${aVal(a.maitrise)?Math.round(100*a.maitrise)+' % su':'pas encore de pourcentage'}${d?`, ${signe(d)} point${Math.abs(d)>1?'s':''}`:''}${a.sous?' ('+a.sous+')':''}`}).join(' ; ');
    const avant=axes.some(a=>aVal(a.avant))?`<polygon class="rd-avant" points="${poly(axes.map(a=>a.avant))}" fill="none" stroke="var(--ink-soft)" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>`:'';
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${echap('Ce qui est su dans chaque matière, parmi ce qui a été vu en classe. '+desc)}">${anneaux}${rayons}${pcts}${avant}
      <polygon points="${poly(axes.map(a=>a.maitrise))}" fill="var(--ok)" fill-opacity=".28" stroke="var(--ok)" stroke-width="2.5" stroke-linejoin="round"/>
      ${points}${noms}</svg>`;
  }

  Object.assign(global,{axesRadar,radarSVG});
})(globalThis);
