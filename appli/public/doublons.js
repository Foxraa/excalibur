/* Une fiche prise en photo : est-elle déjà dans le cartable, et est-elle remplie ?
   etatFiche(exercices) dit combien de questions ont une réponse écrite.
   dejaRangee(lecon, empreintes, lecons) cherche la même fiche parmi les leçons rangées :
   d'abord la même photo (empreinte du fichier, ou miniature identique pour les leçons d'avant),
   puis le même contenu (mêmes énoncés d'exercices, ou même titre quand il n'y a pas d'exercices). */
(function(global){
  const norm=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9,.]+/g,' ').replace(/\b(le|la|les|l|un|une|des|du|de|d)\b/g,' ').replace(/\s+/g,' ').trim();
  // Ce que l'IA écrit parfois à la place d'une réponse absente.
  const SANS_REPONSE=/^[\s(«"-]*(rien|vide|aucune?|non (fait|rempli|repondu)e?|pas (fait|rempli|de reponse|repondu)e?|neant|\?+|-+|…|\.\.\.)[\s)»".!]*$/i;
  const repondu=x=>{const r=String(x&&x.reponseEleve||'').trim();return !!r&&!SANS_REPONSE.test(norm(r)||r)};

  function etatFiche(exercices){
    const ex=Array.isArray(exercices)?exercices:[];if(!ex.length)return null;
    const faites=ex.filter(repondu).length;
    return {total:ex.length,faites,etat:faites===0?'vierge':faites===ex.length?'complete':'partielle'};
  }

  const mots=s=>new Set(norm(s).split(' ').filter(w=>w.length>2));
  const recouvre=(A,B)=>{if(!A.size||!B.size)return 0;let n=0;A.forEach(w=>{if(B.has(w))n++});return n/Math.min(A.size,B.size)};
  const enonces=ex=>new Set((Array.isArray(ex)?ex:[]).map(x=>norm(x&&x.enonce)).filter(Boolean));

  function dejaRangee(lecon,empreintes,lecons){
    const fp=new Set((empreintes||[]).filter(Boolean));
    const L=(lecons||[]).filter(x=>x&&x.id);
    if(fp.size){const m=L.find(x=>[...(x.empreintes||[]),...(x.thumbs||[])].some(f=>fp.has(f)));if(m)return {lecon:m,par:'photo'}}
    if(!lecon)return null;
    const exN=enonces(lecon.exercices),titre=norm(lecon.titre),motsT=mots(lecon.titre);
    let mieux=null,score=0;
    for(const x of L){
      const exA=enonces(x.exercices);let s=0;
      // Quand les deux ont un texte recopié assez long, c'est lui qui tranche : la même feuille relue un autre jour
      // garde presque le même texte, même avec un autre titre ou une autre matière (une dictée sur la préhistoire) ;
      // deux « Dictée bilan » de semaines différentes, non.
      const tN=mots(lecon.transcription),tA=mots(x.transcription);
      if(tN.size>=25&&tA.size>=25)s=recouvre(tN,tA)>=.7?recouvre(tN,tA):0;
      else if(x.matiere!==lecon.matiere)continue;
      // Deux fiches d'exercices : seuls les énoncés comptent (deux fiches sur les fractions ne sont pas la même fiche).
      else if(exN.size>=2&&exA.size>=2)s=recouvre(exN,exA)>=.6?recouvre(exN,exA):0;
      else if(!exN.size&&!exA.size&&titre)s=norm(x.titre)===titre?1:recouvre(motsT,mots(x.titre))>=.8&&motsT.size>=2?.8:0;
      if(s>score){score=s;mieux=x}
    }
    return mieux?{lecon:mieux,par:'contenu'}:null;
  }

  /* Une page qui continue une leçon (l'IA a mis "suite": true) : où est son début dans le cartable ?
     Même matière, rangée avant (ou le même jour), et un titre ou des notions en commun ; à défaut,
     la dernière leçon de la matière rangée dans les 3 jours d'avant (on suit le cahier page après page). */
  const jours=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/864e5);
  function trouverDebut(page,lecons){
    if(!page)return null;
    const quand=page.date||null,motsP=mots([page.titre,...(page.notions||[])].join(' '));
    const L=(lecons||[]).filter(x=>x&&x.id&&x.matiere===page.matiere&&(!quand||!x.date||x.date<=quand));
    let mieux=null,score=0;
    for(const x of L){const s=recouvre(motsP,mots([x.titre,...(x.notions||[])].join(' ')));
      if(s>=.5&&(s>score||(s===score&&mieux&&x.date>mieux.date))){score=s;mieux=x}}
    if(mieux)return mieux;
    const recentes=L.filter(x=>x.date&&quand&&jours(quand,x.date)<=3).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.createdAt||0)-(a.createdAt||0));
    return recentes[0]||null;
  }

  /* La suite ajoutée à la leçon déjà rangée : le texte et les exercices se mettent bout à bout,
     le cours garde son début et prend les nouvelles parties. */
  function fusionnerSuite(avant,page){
    const uniq=(a,cle=x=>norm(typeof x==='string'?x:JSON.stringify(x)))=>{const vu=new Set;return a.filter(x=>{if(!x)return false;const k=cle(x);if(vu.has(k))return false;vu.add(k);return true})};
    const ca=avant.cours||{},cp=page.cours||{},liste=v=>Array.isArray(v)?v:[];
    const cours={...cp,...ca,
      intro:ca.intro||cp.intro||'',astuce:ca.astuce||cp.astuce||'',
      sections:uniq([...liste(ca.sections),...liste(cp.sections)],s=>norm(s&&s.titre)),
      aRetenir:uniq([...liste(ca.aRetenir),...liste(cp.aRetenir)]),
      motsCles:uniq([...liste(ca.motsCles),...liste(cp.motsCles)],m=>norm(m&&m.mot)),
      erreursFrequentes:uniq([...liste(ca.erreursFrequentes),...liste(cp.erreursFrequentes)])};
    return {...avant,cours,
      notions:uniq([...liste(avant.notions),...liste(page.notions)]),
      transcription:[avant.transcription,page.transcription].filter(Boolean).join('\n\n— suite —\n\n'),
      exercices:[...liste(avant.exercices),...liste(page.exercices)],
      pointsFaibles:uniq([...liste(avant.pointsFaibles),...liste(page.pointsFaibles)]),
      corrections:uniq([...liste(avant.corrections),...liste(page.corrections)]),
      resume:avant.resume||page.resume||''};
  }

  global.etatFiche=etatFiche;
  global.dejaRangee=dejaRangee;
  global.trouverDebut=trouverDebut;
  global.fusionnerSuite=fusionnerSuite;
})(globalThis);
