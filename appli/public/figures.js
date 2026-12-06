/* Figures de géométrie des quiz.
   Mistral ne dessine pas : il décrit la figure (des points nommés et leurs coordonnées, puis ce qu'on trace),
   l'appli la dessine en SVG et calcule ses mesures. Le code vérifie que la figure dit la même chose que la question
   (un « carré ABCD » est bien un carré, l'angle droit annoncé fait bien 90°, la bonne réponse est juste sur le dessin),
   et l'IA qui relit reçoit les mesures calculées, puisqu'elle ne voit pas le dessin.
   Forme décrite à Mistral :
   {"points":{"A":[0,0],"B":[6,0],"C":[0,4]},"segments":["AB"],"droites":["AB"],"demiDroites":["AB"],
    "polygones":["ABC"],"cercles":[{"centre":"O","rayon":3}],"angles":["BAC"],"memeLongueur":[["AB","AC"]],"quadrillage":false}
   L'axe des ordonnées monte, comme sur un quadrillage d'école. */
(function(global){
  const MAX_COORD=20,MAX_POINTS=10;
  // Au-delà d'1° d'écart, un angle n'est plus droit ; jusqu'à 12°, l'œil ne fait pas la différence : la question est refusée.
  const TOL_ANGLE=1,FLOU_ANGLE=12,TOL_LONG=.02,FLOU_LONG=.12;

  /* ---- Lecture de la figure ---- */
  const lettres=s=>String(s??'').toUpperCase().replace(/[^A-Z]/g,'').split('');
  function normaliser(f){
    if(typeof f==='string'){try{f=JSON.parse(f)}catch(e){return {refus:"la figure n'est pas un objet JSON"}}}
    if(!f||typeof f!=='object'||Array.isArray(f))return {refus:"la figure doit être un objet JSON avec des \"points\""};
    const P={};
    let pts=f.points;
    if(Array.isArray(pts))pts=Object.fromEntries(pts.map(p=>[p&&(p.nom??p.name),p&&(Array.isArray(p.xy)?p.xy:[p.x,p.y])]));
    if(!pts||typeof pts!=='object')return {refus:"il faut des \"points\" : {\"A\":[0,0],\"B\":[5,0]}"};
    for(const [n0,c] of Object.entries(pts)){
      const n=String(n0).trim();
      if(!/^[A-Z]$/.test(n))return {refus:`le point « ${n} » doit être nommé par une seule lettre majuscule`};
      const xy=Array.isArray(c)?c.map(Number):[];
      if(xy.length!==2||!xy.every(Number.isFinite))return {refus:`le point ${n} doit avoir deux coordonnées : "${n}":[x,y]`};
      if(xy.some(v=>Math.abs(v)>MAX_COORD))return {refus:`les coordonnées restent entre -${MAX_COORD} et ${MAX_COORD}`};
      if(Object.entries(P).some(([,q])=>Math.hypot(q[0]-xy[0],q[1]-xy[1])<.05))return {refus:`deux points sont au même endroit que ${n}`};
      P[n]=xy;
    }
    const nb=Object.keys(P).length;
    if(nb<2||nb>MAX_POINTS)return {refus:`une figure a entre 2 et ${MAX_POINTS} points`};
    const liste=v=>v==null?[]:Array.isArray(v)?v:[v];
    const noms=(v,k,quoi)=>{
      const out=[];
      for(const s of liste(v)){
        const l=lettres(s);
        if(k?l.length!==k:l.length<3||l.length>6)return {refus:`${quoi} « ${s} » : ${k?`${k} lettres`:'3 à 6 lettres'}`};
        const inconnu=l.find(c=>!P[c]);if(inconnu)return {refus:`${quoi} « ${s} » : le point ${inconnu} n'est pas dans "points"`};
        if(new Set(l).size!==l.length)return {refus:`${quoi} « ${s} » : une même lettre deux fois`};
        out.push(l.join(''));
      }
      return {ok:[...new Set(out)]};
    };
    const fig={points:P};
    for(const [cle,k,quoi] of [['segments',2,'le segment'],['droites',2,'la droite'],['demiDroites',2,'la demi-droite'],['polygones',0,'le polygone'],['angles',3,"l'angle"]]){
      const r=noms(f[cle],k,quoi);if(r.refus)return r;if(r.ok.length)fig[cle]=r.ok;
    }
    for(const p of fig.polygones||[]){
      const pts=lettres(p).map(c=>P[c]);
      if(Math.abs(aire(pts))<.01)return {refus:`le polygone ${p} est aplati : ses points sont alignés`};
      if(seCroise(pts))return {refus:`les côtés du polygone ${p} se croisent : donner les sommets dans l'ordre du tour`};
    }
    const cercles=[];
    for(const c of liste(f.cercles)){
      const o=c&&String(c.centre??'').trim();
      if(!P[o])return {refus:"un cercle a un \"centre\" qui est un point de la figure"};
      if(c.point!=null){const a=String(c.point).trim();if(!P[a]||a===o)return {refus:"le \"point\" d'un cercle est un autre point de la figure"};cercles.push({centre:o,point:a})}
      else{const r=Number(c.rayon);if(!(r>0&&r<=MAX_COORD))return {refus:"un cercle a un \"rayon\" positif, ou un \"point\" par lequel il passe"};cercles.push({centre:o,rayon:r})}
    }
    if(cercles.length)fig.cercles=cercles;
    let ml=liste(f.memeLongueur);
    if(ml.length&&!ml.some(Array.isArray))ml=[ml];
    const groupes=[];
    for(const g of ml){
      const r=noms(g,2,'le segment codé');if(r.refus)return r;
      if(r.ok.length>=2)groupes.push(r.ok);
    }
    if(groupes.length>3)return {refus:'au plus 3 codages de longueurs égales'};
    if(groupes.length)fig.memeLongueur=groupes;
    if(f.quadrillage===true||f.quadrillage==='true')fig.quadrillage=true;
    if(!['segments','droites','demiDroites','polygones','cercles'].some(k=>fig[k]))return {refus:'la figure ne trace rien : ajouter des "segments", "droites", "polygones" ou "cercles"'};
    for(const a of fig.angles||[]){const [x,s,y]=a;if(!trace(fig,s,x)||!trace(fig,s,y))return {refus:`les côtés de l'angle ${a} ne sont pas tracés`}}
    for(const g of fig.memeLongueur||[])for(const s of g)if(!trace(fig,s[0],s[1]))return {refus:`le segment [${s}] codé n'est pas tracé`};
    return {figure:fig};
  }

  /* ---- Mesures ---- */
  const pt=(fig,c)=>fig.points[c];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const long=(fig,s)=>dist(pt(fig,s[0]),pt(fig,s[1]));
  function aire(pts){let s=0;pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length];s+=p[0]*q[1]-q[0]*p[1]});return s/2}
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const coupe=(a,b,c,d)=>{const d1=cross(c,d,a),d2=cross(c,d,b),d3=cross(a,b,c),d4=cross(a,b,d);return ((d1>0&&d2<0)||(d1<0&&d2>0))&&((d3>0&&d4<0)||(d3<0&&d4>0))};
  function seCroise(pts){
    const n=pts.length;
    for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;if(coupe(pts[i],pts[(i+1)%n],pts[j],pts[(j+1)%n]))return true}
    return false;
  }
  // Angle au sommet du milieu, en degrés (0 à 180).
  function angle(fig,a){
    const [x,s,y]=lettres(a).map(c=>pt(fig,c));
    const u=[x[0]-s[0],x[1]-s[1]],v=[y[0]-s[0],y[1]-s[1]];
    return Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v)))))*180/Math.PI;
  }
  // Angle entre deux droites (0 à 90).
  function entreDroites(fig,l1,l2){
    const d=l=>{const a=pt(fig,l[0]),b=pt(fig,l[1]);return Math.atan2(b[1]-a[1],b[0]-a[0])};
    let t=Math.abs(d(l1)-d(l2))*180/Math.PI%180;if(t>90)t=180-t;return t;
  }
  const aligne=(a,b,c)=>Math.abs(cross(a,b,c))/Math.max(dist(a,b),1e-9)<.02;
  // Un tracé passe par les deux points : segment (ou côté de polygone) qui les contient, droite ou demi-droite qui les porte.
  function trace(fig,a,b){
    const A=pt(fig,a),B=pt(fig,b);if(!A||!B)return false;
    const surSeg=(p,q)=>aligne(p,q,A)&&aligne(p,q,B)&&[A,B].every(m=>(m[0]-p[0])*(m[0]-q[0])+(m[1]-p[1])*(m[1]-q[1])<=1e-6);
    const sur=(p,q)=>aligne(p,q,A)&&aligne(p,q,B);
    const cotes=(fig.polygones||[]).flatMap(p=>p.split('').map((c,i)=>c+p[(i+1)%p.length]));
    return [...(fig.segments||[]),...cotes].some(s=>surSeg(pt(fig,s[0]),pt(fig,s[1])))
      ||[...(fig.droites||[]),...(fig.demiDroites||[])].some(s=>sur(pt(fig,s[0]),pt(fig,s[1])));
  }
  // Valeurs à trois états : true, false, ou null quand l'œil ne peut pas trancher.
  const et=(...v)=>v.includes(false)?false:v.includes(null)?null:true;
  const ou=(...v)=>v.includes(true)?true:v.includes(null)?null:false;
  const non=v=>v===null?null:!v;
  const proche=(ecart,tol,flou)=>ecart<=tol?true:ecart<flou?null:false;
  const droit=d=>proche(Math.abs(d-90),TOL_ANGLE,FLOU_ANGLE);
  const plat=d=>proche(180-d,TOL_ANGLE,FLOU_ANGLE);
  const egal=(a,b)=>proche(Math.abs(a-b)/Math.max(a,b),TOL_LONG,FLOU_LONG);
  const NATURE_ANGLE={
    droit:droit,plat:plat,
    aigu:d=>d<90?non(droit(d)):false,
    obtus:d=>d>90?et(non(droit(d)),non(plat(d))):false,
  };
  function verite(fig,kind,nom,prop,en){
    if(kind==='angle'){const f=NATURE_ANGLE[prop];return f?f(angle(fig,nom)):undefined}
    if(kind==='lignes'){
      const t=entreDroites(fig,nom[0],nom[1]);
      if(prop==='perpendiculaires')return proche(Math.abs(90-t),TOL_ANGLE,FLOU_ANGLE);
      if(prop==='paralleles')return proche(t,TOL_ANGLE,FLOU_ANGLE);
      if(prop==='secantes')return non(proche(t,TOL_ANGLE,FLOU_ANGLE));
      return undefined;
    }
    const s=nom.split(''),n=s.length,cote=i=>long(fig,s[i]+s[(i+1)%n]),sommet=i=>angle(fig,s[(i+n-1)%n]+s[i]+s[(i+1)%n]);
    if(kind==='triangle'&&n===3){
      const i=en?s.indexOf(en):-1;if(en&&i<0)return undefined;
      if(prop==='rectangle')return en?droit(sommet(i)):ou(...[0,1,2].map(k=>droit(sommet(k))));
      // Isocèle en A : les deux côtés qui partent de A.
      if(prop==='isocele')return en?egal(cote(i),cote((i+2)%3)):ou(egal(cote(0),cote(1)),egal(cote(1),cote(2)),egal(cote(2),cote(0)));
      if(prop==='equilateral')return et(egal(cote(0),cote(1)),egal(cote(1),cote(2)),egal(cote(2),cote(0)));
      return undefined;
    }
    if(kind==='quad'&&n===4){
      const par=(a,b,c,d)=>proche(entreDroites(fig,a+b,c+d),TOL_ANGLE,FLOU_ANGLE);
      const p1=par(s[0],s[1],s[3],s[2]),p2=par(s[1],s[2],s[0],s[3]);
      const para=et(p1,p2),rect=et(para,...[0,1,2,3].map(k=>droit(sommet(k)))),los=et(egal(cote(0),cote(1)),egal(cote(1),cote(2)),egal(cote(2),cote(3)));
      return {parallelogramme:para,rectangle:rect,losange:los,carre:et(rect,los),trapeze:ou(p1,p2)}[prop];
    }
    return undefined;
  }

  /* ---- Description pour l'IA (elle ne voit pas le dessin) ---- */
  const r1=v=>String(Math.round(v*10)/10).replace('.',',');
  const NOM_PROP={carre:'carré',rectangle:'rectangle',losange:'losange',parallelogramme:'parallélogramme',trapeze:'trapèze'};
  function natureTriangle(fig,p){
    const out=[];
    for(const c of p)if(verite(fig,'triangle',p,'rectangle',c))out.push('rectangle en '+c);
    if(verite(fig,'triangle',p,'equilateral'))out.push('équilatéral');
    else for(const c of p)if(verite(fig,'triangle',p,'isocele',c))out.push('isocèle en '+c);
    return out.length?out.join(', '):'quelconque';
  }
  function natureQuad(fig,p){
    const v=k=>verite(fig,'quad',p,k)===true;
    return v('carre')?'carré':v('rectangle')?'rectangle (pas carré)':v('losange')?'losange (pas carré)':v('parallelogramme')?'parallélogramme':v('trapeze')?'trapèze':'quadrilatère quelconque';
  }
  const anglesDe=fig=>[...new Set([...(fig.angles||[]),...(fig.polygones||[]).flatMap(p=>p.split('').map((c,i)=>p[(i+p.length-1)%p.length]+c+p[(i+1)%p.length]))])];
  const natureAngle=d=>Object.keys(NATURE_ANGLE).find(k=>NATURE_ANGLE[k](d)===true)||'presque droit';
  function decrire(fig){
    const P=fig.points,out=[];
    out.push(`points ${Object.entries(P).map(([n,[x,y]])=>`${n}(${r1(x)} ; ${r1(y)})`).join(', ')}`);
    const traces=[...(fig.segments||[]).map(s=>`segment [${s}]`),...(fig.droites||[]).map(s=>`droite (${s})`),...(fig.demiDroites||[]).map(s=>`demi-droite [${s})`),
      ...(fig.cercles||[]).map(c=>`cercle de centre ${c.centre} ${c.point?`passant par ${c.point}`:`de rayon ${r1(c.rayon)}`}`)];
    if(traces.length)out.push('tracés : '+traces.join(', '));
    for(const p of fig.polygones||[])out.push(p.length===3?`triangle ${p} : ${natureTriangle(fig,p)}`:p.length===4?`quadrilatère ${p} : ${natureQuad(fig,p)}`:`polygone ${p} (${p.length} côtés)`);
    const marques=new Set(fig.angles||[]);
    const ang=anglesDe(fig).map(a=>{const d=angle(fig,a);return `angle ${a} = ${Math.round(d)}° (${natureAngle(d)}${marques.has(a)?(droit(d)?', marqué par un petit carré':', marqué par un arc'):''})`});
    if(ang.length)out.push('angles : '+ang.join(' ; '));
    const segs=[...new Set([...(fig.segments||[]),...(fig.polygones||[]).flatMap(p=>p.split('').map((c,i)=>c+p[(i+1)%p.length]))])];
    if(segs.length)out.push(`longueurs (${fig.quadrillage?'en carreaux':'même unité pour toutes'}) : `+segs.map(s=>`${s} = ${r1(long(fig,s))}`).join(', '));
    for(const g of fig.memeLongueur||[])out.push(`codage : ${g.map(s=>'['+s+']').join(', ')} ont un même petit trait (même longueur)`);
    const lignes=[...(fig.droites||[]),...(fig.demiDroites||[]),...(fig.segments||[])],rel=[];
    for(let i=0;i<lignes.length;i++)for(let j=i+1;j<lignes.length;j++){
      if(verite(fig,'lignes',[lignes[i],lignes[j]],'perpendiculaires'))rel.push(`(${lignes[i]}) et (${lignes[j]}) sont perpendiculaires`);
      else if(verite(fig,'lignes',[lignes[i],lignes[j]],'paralleles'))rel.push(`(${lignes[i]}) et (${lignes[j]}) sont parallèles`);
    }
    if(rel.length)out.push(rel.join(' ; '));
    if(fig.quadrillage)out.push('dessinée sur un quadrillage (1 carreau = 1 unité)');
    return out.join('. ')+'.';
  }

  /* ---- Accord entre la question et la figure ---- */
  const L='(?<!\\p{L})',R='(?!\\p{L})';
  const PROPS={
    angle:{aigu:/^aig[uü]e?s?$/i,droit:/^droite?s?$/i,obtus:/^obtuse?s?$/i,plat:/^plate?s?$/i},
    triangle:{rectangle:/^rectangles?$/i,isocele:/^isoc[èe]les?$/i,equilateral:/^[ée]quilat[ée]ra(?:le?s?|ux)$/i},
    quad:{carre:/^carr[ée]s?$/i,rectangle:/^rectangles?$/i,losange:/^losanges?$/i,parallelogramme:/^parall[ée]logrammes?$/i,trapeze:/^trap[èe]zes?$/i},
    lignes:{perpendiculaires:/^perpendiculaires?$/i,paralleles:/^parall[èe]les?$/i,secantes:/^s[ée]cantes?$/i},
  };
  const propDe=(kind,mot)=>Object.keys(PROPS[kind]).find(k=>PROPS[kind][k].test(mot));
  const MOTS_QUAD='quadrilat[èe]res?|carr[ée]s?|rectangles?|losanges?|parall[ée]logrammes?|trap[èe]zes?|polygones?|figures?';
  const LIGNE='[(\\[]([A-Z]{2})[)\\]]';
  // Les objets nommés dans un texte : {kind, nom, debut, fin, prop?} (prop : « le carré ABCD » suppose un carré).
  function objets(t,fig){
    const out=[];
    const push=(m,kind,nom,prop,en)=>out.push({kind,nom,prop,en,debut:m.index,fin:m.index+m[0].length});
    for(const m of t.matchAll(new RegExp(`${L}angles?\\s+([A-Z])([A-Z])([A-Z])(?![A-Za-z])`,'gu')))push(m,'angle',m[1]+m[2]+m[3]);
    for(const m of t.matchAll(new RegExp(`${L}angles?\\s+(?:en|de sommet|au sommet)\\s+([A-Z])(?![A-Za-z])`,'gu'))){
      const cands=anglesDe(fig).filter(a=>a[1]===m[1]);
      push(m,'angle',cands.length===1?cands[0]:{inconnu:cands.length?`plusieurs angles ont pour sommet ${m[1]} : nommer l'angle avec trois lettres (angle ${cands[0]})`:`aucun angle de sommet ${m[1]} n'est marqué sur la figure : nommer l'angle avec trois lettres`});
    }
    for(const m of t.matchAll(new RegExp(`${L}triangles?\\s+(?:(rectangle|isoc[èe]le|[ée]quilat[ée]ral)\\s+)?([A-Z]{3})(?![A-Za-z])(?:\\s+(rectangle|isoc[èe]le)\\s+en\\s+([A-Z])(?![A-Za-z]))?`,'gu'))){
      const adj=m[1]||m[3];
      push(m,'triangle',m[2],adj?propDe('triangle',adj):undefined,m[4]);
    }
    for(const m of t.matchAll(new RegExp(`${L}(${MOTS_QUAD})\\s+([A-Z]{4})(?![A-Za-z])`,'gu')))push(m,'quad',m[2],propDe('quad',m[1]));
    for(const m of t.matchAll(new RegExp(`(?:${L}(?:droites?|segments?)\\s+)?${LIGNE}\\s+et\\s+(?:(?:la droite|le segment)\\s+)?${LIGNE}`,'gu')))push(m,'lignes',[m[1],m[2]]);
    return out;
  }
  // « L'angle ABC est droit », « (AB) et (CD) ne sont pas parallèles », « ABCD est un carré ».
  function affirmations(t,fig){
    const out=[];
    for(const o of objets(t,fig)){
      if(typeof o.nom!=='string'&&!Array.isArray(o.nom))continue;
      const m=t.slice(o.fin).match(/^\s+(n['’]\s*|ne\s+)?(?:est|sont)\s+(pas\s+)?(?:(?:toujours|bien|aussi|forcément)\s+)?(?:une?\s+)?(?:(?:angle|triangle|quadrilat[èe]re|droites?)\s+)?(\p{L}+)(?:\s+en\s+([A-Z])(?![A-Za-z]))?/u);
      if(!m)continue;
      const prop=propDe(o.kind,m[3]);if(!prop)continue;
      out.push({...o,prop,en:m[4]||o.en,neg:!!(m[1]||m[2]),pose:true});
    }
    // « (AB) est perpendiculaire à (CD) »
    for(const m of t.matchAll(new RegExp(`${LIGNE}\\s+(n['’]\\s*)?est\\s+(pas\\s+)?(perpendiculaire|parall[èe]le)\\s+à\\s+(?:la droite\\s+|le segment\\s+)?${LIGNE}`,'gu')))
      out.push({kind:'lignes',nom:[m[1],m[5]],prop:propDe('lignes',m[4]+'s'),neg:!!(m[2]||m[3]),pose:true});
    return out;
  }
  const NOM_KIND={angle:"l'angle",triangle:'le triangle',quad:'le quadrilatère'};
  const libelle=c=>c.kind==='lignes'?`(${c.nom[0]}) et (${c.nom[1]})`:`${NOM_KIND[c.kind]} ${c.nom}`;
  const libProp=c=>({isocele:'isocèle',equilateral:'équilatéral',carre:'un carré',rectangle:c.kind==='quad'?'un rectangle':'rectangle',losange:'un losange',parallelogramme:'un parallélogramme',trapeze:'un trapèze',paralleles:'parallèles',secantes:'sécantes'}[c.prop]||c.prop)+(c.en?' en '+c.en:'');
  const valeur=(fig,c)=>{const v=verite(fig,c.kind,c.nom,c.prop,c.en);return c.neg?non(v):v};
  // Ce qu'est une réponse (choix de QCM, réponse courte) : une nature (« obtus ») ou un objet (« l'angle ABC »).
  const nettoyer=s=>String(s??'').trim().replace(/^(?:(?:c['’]est|il est|elle est|ils sont|elles sont)\s+)?/i,'').replace(/[.!?\s]+$/,'');
  function reponseNature(kind,s){
    const m=nettoyer(s).replace(/^(?:une?\s+|l['’]\s*|le\s+|la\s+)?(?:(?:angle|triangle|quadrilat[èe]re|droites?)\s+)?/i,'').match(/^(\p{L}+)(?:\s+en\s+([A-Z]))?$/u);
    const prop=m&&propDe(kind,m[1]);
    return prop?{prop,en:m[2]}:null;
  }
  function reponseObjet(kind,s){
    const t=nettoyer(s).replace(/^(?:l['’]\s*|le\s+|la\s+|les\s+)?(?:(?:angle|triangle|quadrilat[èe]re|droites?|segments?)\s+)?/i,'');
    if(kind==='lignes'){const m=t.match(/^[(\[]?([A-Z]{2})[)\]]?\s+et\s+[(\[]?([A-Z]{2})[)\]]?$/);return m?[m[1],m[2]]:null}
    const n={angle:3,triangle:3,quad:4}[kind];
    return new RegExp(`^[A-Z]{${n}}$`).test(t)?t:null;
  }
  const KIND_MOT=[[/^angles?$/i,'angle'],[/^triangles?$/i,'triangle'],[/^(?:quadrilat[èe]res?|figures?)$/i,'quad'],[/^(?:droites?|segments?|côtés?)$/i,'lignes']];

  // Les lettres de la question qui désignent des points doivent être sur la figure.
  function pointsCites(t){
    const out=new Set();
    const add=s=>lettres(s).forEach(c=>out.add(c));
    for(const m of t.matchAll(/[(\[]([A-Z]{2})[)\]]/g))add(m[1]);
    for(const m of t.matchAll(new RegExp(`${L}(?:angles?|triangles?|${MOTS_QUAD}|points?|sommets?|centres?|segments?|droites?|demi-droites?|côtés?|cercles? de centre)\\s+(?:(?:en|de sommet|au sommet|de centre)\\s+)?([A-Z]{1,6})(?![A-Za-z])`,'gu')))add(m[1]);
    return [...out];
  }
  const LONGUEUR=/(?:[(\[]?([A-Z]{2})[)\]]?)\s*(?:=|mesure|fait)\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|dm|m)(?!\p{L})/gu;
  const UNITE={mm:.1,cm:1,dm:10,m:100};

  function controler(x){
    const fig=x.figure;if(!fig)return null;
    const t=String(x.question??'');
    const reps=x.type==='qcm'?(x.choix||[]).map(String):x.type==='courte'?(x.reponses||[]).map(String):[];
    for(const s of [t,...reps]){
      const manque=pointsCites(s).find(c=>!fig.points[c]);
      if(manque)return `le point ${manque} est cité mais n'est pas sur la figure`;
      for(const c of s.match(/^\s*[A-Z]\s*$/)?[s.trim()]:[])if(!fig.points[c])return `le point ${c} n'est pas sur la figure`;
    }
    // Les objets nommés existent bien sur le dessin.
    const tous=[t,...reps].flatMap(s=>objets(s,fig));
    for(const o of tous){
      if(o.nom&&o.nom.inconnu)return o.nom.inconnu;
      const nom=o.nom;
      if(o.kind==='angle'&&!(trace(fig,nom[1],nom[0])&&trace(fig,nom[1],nom[2])))return `l'angle ${nom} n'est pas tracé sur la figure`;
      if(o.kind==='lignes'&&!nom.every(l=>trace(fig,l[0],l[1])))return `${libelle(o)} ne sont pas tracées sur la figure`;
      if(o.kind==='triangle'||o.kind==='quad'){const s=nom.split('');if(!s.every((c,i)=>trace(fig,c,s[(i+1)%s.length])))return `${libelle(o)} n'est pas tracé sur la figure`}
    }
    // Ce que le codage montre est vrai.
    for(const g of fig.memeLongueur||[])for(let i=1;i<g.length;i++)if(egal(long(fig,g[0]),long(fig,g[i]))!==true)return `le codage dit que [${g[0]}] et [${g[i]}] ont la même longueur, mais pas sur la figure : changer les coordonnées`;
    for(const a of fig.angles||[]){const d=angle(fig,a);if(droit(d)===null)return `l'angle ${a} marqué mesure ${Math.round(d)}° : à l'œil, on le prend pour un angle droit. Le faire droit (90°) ou nettement différent`}
    // Les longueurs écrites dans la question sont proportionnelles à celles du dessin.
    const ecrites=[...t.matchAll(LONGUEUR)].filter(m=>fig.points[m[1][0]]&&fig.points[m[1][1]]).map(m=>({s:m[1],ratio:long(fig,m[1])/(Number(m[2].replace(',','.'))*UNITE[m[3]])}));
    for(const e of ecrites.slice(1))if(Math.abs(e.ratio-ecrites[0].ratio)/ecrites[0].ratio>.05)return `les longueurs écrites ne correspondent pas à la figure : ${ecrites[0].s} et ${e.s} n'y ont pas ces proportions. Mettre des coordonnées qui respectent les longueurs`;
    // « Le carré ABCD », « le triangle rectangle ABC » : la figure doit l'être.
    for(const o of objets(t,fig).filter(o=>o.prop)){
      const v=verite(fig,o.kind,o.nom,o.prop,o.en);
      if(v===false)return `la question parle du ${o.kind==='quad'?NOM_PROP[o.prop]:'triangle '+libProp(o)} ${o.nom}, mais sur la figure ce n'en est pas un : corriger les coordonnées`;
      if(v===null)return `${libelle(o)} est presque ${libProp(o)} : à l'œil, on ne peut pas trancher. Le faire vraiment ${libProp(o)}, ou nettement différent`;
    }
    const aff=affirmations(t,fig);
    if(x.type==='vf'){
      if(aff.length){
        const v=et(...aff.map(c=>valeur(fig,c)));
        if(v===null)return `sur la figure, ${aff.map(libelle).join(' et ')} : à l'œil, on ne peut pas trancher. Prendre une figure où la réponse se voit nettement`;
        const bonne=x.bonne===true||x.bonne==='true'||x.bonne==='vrai';
        if(v!==bonne)return `d'après la figure, l'affirmation est ${v?'vraie':'fausse'}, mais la réponse prévue est « ${bonne?'Vrai':'Faux'} »`;
      }
      return null;
    }
    // Ce que la question affirme avant de demander quelque chose est vrai sur la figure.
    for(const c of aff){const v=valeur(fig,c);if(v!==true)return v===null?`${libelle(c)} : à l'œil, on ne peut pas trancher`:`la question dit que ${libelle(c)} ${c.neg?"n'est pas":'est'} ${libProp(c)}, mais pas sur la figure`}
    if(!reps.length||/combien/i.test(t))return null;
    // Quelle réponse est juste d'après la figure ? On ne juge que si chaque réponse se lit (sinon, la relecture s'en charge).
    let juges=null;
    const objQ=objets(t,fig).filter(o=>typeof o.nom==='string'||Array.isArray(o.nom));
    const uniques=[...new Map(objQ.map(o=>[o.kind+JSON.stringify(o.nom),o])).values()];
    if(uniques.length===1){
      // « Quelle est la nature de l'angle ABC ? » → aigu / droit / obtus
      const o=uniques[0],nat=reps.map(r=>reponseNature(o.kind,r));
      if(nat.every(Boolean))juges=nat.map(n=>({kind:o.kind,nom:o.nom,...n}));
    }
    if(!juges){
      // « Quel angle est droit ? » → ABC / BCD / CDA
      const m=t.match(/quel(?:le)?s?\s+(?:sont\s+les\s+|est\s+l['’]\s*|est\s+le\s+)?(\p{L}+)(.*)$/iu);
      const kind=m&&(KIND_MOT.find(([re])=>re.test(m[1]))||[])[1];
      if(kind){
        const props=[...new Set((m[2].match(/\p{L}+/gu)||[]).map(w=>propDe(kind,w)).filter(Boolean))];
        const en=(m[2].match(/\sen\s+([A-Z])(?![A-Za-z])/)||[])[1];
        const obj=reps.map(r=>reponseObjet(kind,r));
        if(props.length===1&&obj.every(Boolean))juges=obj.map(nom=>({kind,nom,prop:props[0],en}));
      }
    }
    if(!juges)return null;
    for(const c of juges){
      const nom=c.nom;
      if(c.kind==='angle'&&!(trace(fig,nom[1],nom[0])&&trace(fig,nom[1],nom[2])))return `l'angle ${nom} proposé n'est pas tracé sur la figure`;
    }
    const v=juges.map(c=>valeur(fig,c));
    if(x.type==='courte'){
      if(v[0]===false)return `d'après la figure, « ${reps[0]} » est faux`;
      if(v[0]===null)return `« ${reps[0]} » : à l'œil, on ne peut pas trancher sur la figure`;
      return null;
    }
    const b=Number(x.bonne);
    const flou=v.findIndex(e=>e===null);
    if(flou>=0)return `« ${reps[flou]} » : à l'œil, on ne peut pas trancher sur la figure. Prendre une figure où chaque choix est nettement juste ou faux`;
    if(!v[b])return `d'après la figure, le choix prévu « ${reps[b]} » est faux${v.includes(true)?` : c'est « ${reps[v.indexOf(true)]} »`:''}`;
    const autre=v.findIndex((e,i)=>e&&i!==b);
    if(autre>=0)return `d'après la figure, deux choix sont justes : « ${reps[b]} » et « ${reps[autre]} »`;
    return null;
  }

  /* ---- Dessin ---- */
  const W=320,H=240,MARGE=26;
  function svg(fig){
    const P=fig.points,ids=Object.keys(P);
    let xs=ids.map(n=>P[n][0]),ys=ids.map(n=>P[n][1]);
    for(const c of fig.cercles||[]){const o=P[c.centre],r=c.point?dist(o,P[c.point]):c.rayon;xs.push(o[0]-r,o[0]+r);ys.push(o[1]-r,o[1]+r)}
    let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    if(fig.droites||fig.demiDroites){const m=Math.max(x1-x0,y1-y0)*.15;x0-=m;x1+=m;y0-=m;y1+=m}
    if(fig.quadrillage){x0=Math.floor(x0)-.5;y0=Math.floor(y0)-.5;x1=Math.ceil(x1)+.5;y1=Math.ceil(y1)+.5}
    const w=Math.max(x1-x0,1),h=Math.max(y1-y0,1),k=Math.min((W-2*MARGE)/w,(H-2*MARGE)/h,48);
    const lw=Math.round(w*k+2*MARGE),lh=Math.round(h*k+2*MARGE);
    const X=x=>MARGE+(x-x0)*k,Y=y=>MARGE+(y1-y)*k,S=p=>[X(p[0]),Y(p[1])];
    const f=v=>Math.round(v*10)/10,ln=(a,b,cls)=>`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}"${cls?` class="${cls}"`:''}/>`;
    const out=[];
    if(fig.quadrillage){
      for(let x=Math.ceil(x0);x<=x1;x++)out.push(ln([X(x),Y(y0)],[X(x),Y(y1)],'q'));
      for(let y=Math.ceil(y0);y<=y1;y++)out.push(ln([X(x0),Y(y)],[X(x1),Y(y)],'q'));
    }
    const loin=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    const ext=lw+lh;
    for(const d of fig.droites||[]){const a=S(P[d[0]]),b=S(P[d[1]]),l=dist(a,b);out.push(ln(loin(a,b,-ext/l),loin(a,b,ext/l)))}
    for(const d of fig.demiDroites||[]){const a=S(P[d[0]]),b=S(P[d[1]]),l=dist(a,b);out.push(ln(a,loin(a,b,ext/l)))}
    for(const s of fig.segments||[])out.push(ln(S(P[s[0]]),S(P[s[1]])));
    for(const p of fig.polygones||[])out.push(`<polygon points="${p.split('').map(c=>S(P[c]).map(f).join(',')).join(' ')}"/>`);
    for(const c of fig.cercles||[]){const o=S(P[c.centre]),r=(c.point?dist(P[c.centre],P[c.point]):c.rayon)*k;out.push(`<circle cx="${f(o[0])}" cy="${f(o[1])}" r="${f(r)}"/>`)}
    const unit=(a,b)=>{const l=dist(a,b)||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]};
    // Deux angles marqués au même sommet : des arcs de rayons différents, pour qu'on les distingue.
    const auSommet={};
    for(const a of fig.angles||[]){
      const [p,s,q]=a.split('').map(c=>S(P[c])),u=unit(s,p),v=unit(s,q),d=angle(fig,a),rang=auSommet[a[1]]=(auSommet[a[1]]??-1)+1;
      const r=Math.min(18,dist(s,p)*.35,dist(s,q)*.35)+rang*9;
      if(droit(d)){const e=Math.min(11,r);out.push(`<path class="m" d="M${f(s[0]+u[0]*e)},${f(s[1]+u[1]*e)} L${f(s[0]+(u[0]+v[0])*e)},${f(s[1]+(u[1]+v[1])*e)} L${f(s[0]+v[0]*e)},${f(s[1]+v[1]*e)}"/>`)}
      else out.push(`<path class="m" d="M${f(s[0]+u[0]*r)},${f(s[1]+u[1]*r)} A${f(r)},${f(r)} 0 0 ${u[0]*v[1]-u[1]*v[0]>0?1:0} ${f(s[0]+v[0]*r)},${f(s[1]+v[1]*r)}"/>`);
    }
    (fig.memeLongueur||[]).forEach((g,gi)=>{for(const s of g){
      const a=S(P[s[0]]),b=S(P[s[1]]),u=unit(a,b),n=[-u[1],u[0]],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      for(let i=0;i<=gi;i++){const o=(i-gi/2)*5,c=[m[0]+u[0]*o,m[1]+u[1]*o];out.push(ln([c[0]-n[0]*6,c[1]-n[1]*6],[c[0]+n[0]*6,c[1]+n[1]*6],'m'))}
    }});
    // Le nom de chaque point, du côté où il ne gêne pas : à l'opposé des tracés qui en partent.
    // Directions des tracés qui partent d'un point (une droite part des deux côtés, une demi-droite continue après son 2e point).
    const directions=n=>{const p=S(P[n]),d=[],vers=c=>{const u=unit(p,S(P[c]));d.push(u);return u};
      for(const s of fig.segments||[])if(s.includes(n))vers(s.replace(n,''));
      for(const s of fig.droites||[])if(s.includes(n)){const u=vers(s.replace(n,''));d.push([-u[0],-u[1]])}
      for(const s of fig.demiDroites||[]){if(s[0]===n)vers(s[1]);if(s[1]===n){const u=vers(s[0]);d.push([-u[0],-u[1]])}}
      for(const q of fig.polygones||[]){const i=q.indexOf(n);if(i>=0){vers(q[(i+1)%q.length]);vers(q[(i+q.length-1)%q.length])}}
      for(const c of fig.cercles||[])if(c.centre===n&&c.point)vers(c.point);
      for(const a of fig.angles||[])if(a[1]===n){vers(a[0]);vers(a[2])}
      return d;};
    const cx=xs.reduce((a,b)=>a+b,0)/xs.length,cy=ys.reduce((a,b)=>a+b,0)/ys.length,c0=S([cx,cy]);
    for(const n of ids){
      const p=S(P[n]),ds=directions(n);let dx=0,dy=0;
      for(const u of ds){dx-=u[0];dy-=u[1]}
      if(Math.hypot(dx,dy)<.3){
        if(ds.length){[dx,dy]=[-ds[0][1],ds[0][0]];if(dx*(p[0]-c0[0])+dy*(p[1]-c0[1])<0){dx=-dx;dy=-dy}}
        else{[dx,dy]=[p[0]-c0[0],p[1]-c0[1]];if(Math.hypot(dx,dy)<1){dx=-.7;dy=-.7}}}
      const l=Math.hypot(dx,dy);dx/=l;dy/=l;
      out.push(`<path class="pt" d="M${f(p[0]-4)},${f(p[1]-4)} L${f(p[0]+4)},${f(p[1]+4)} M${f(p[0]-4)},${f(p[1]+4)} L${f(p[0]+4)},${f(p[1]-4)}"/>`);
      out.push(`<text x="${f(p[0]+dx*15)}" y="${f(p[1]+dy*15)}">${n}</text>`);
    }
    return `<svg class="geo" viewBox="0 0 ${lw} ${lh}" width="${lw}" height="${lh}" role="img" aria-label="Figure de géométrie : points ${ids.join(', ')}" xmlns="http://www.w3.org/2000/svg">${out.join('')}</svg>`;
  }

  global.FIGURES={normaliser,decrire,controler,svg,verite,angle};
})(globalThis);
