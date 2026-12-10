/* Les notes d'évaluation.
   La maîtresse note souvent par compétence, avec des niveaux de 1 à 4 (« accord GN : 2, lexique : 1 »)
   plutôt qu'avec une note chiffrée. normNote(n, ok) range les deux formes :
   - une note chiffrée (15/20) reste telle quelle ;
   - des critères deviennent une note sur 4, la moyenne des niveaux (au quart de point), et chaque critère est gardé.
   preuvesNote(n) dit ce que la note apprend sur chaque objectif du programme : un critère compte pour ses propres objectifs. */
(function(global){
  const DATE=/^\d{4}-\d{2}-\d{2}$/;
  const nombre=v=>{const x=Number(String(v??'').replace(',','.'));return isFinite(x)?x:NaN};

  function normNote(n,ok){
    if(!n||typeof n!=='object')return null;
    const valides=c=>typeof ok==='function'?ok(c):Array.isArray(c)?c:[];
    const criteres=(Array.isArray(n.criteres)?n.criteres:[]).map(c=>{
      if(!c||typeof c!=='object')return null;
      const sur=nombre(c.sur)>0?nombre(c.sur):4,v=nombre(c.valeur);
      return c.nom&&v>=0&&v<=sur?{nom:String(c.nom).trim(),valeur:v,sur,competences:valides(c.competences)}:null}).filter(Boolean);
    let valeur=nombre(n.valeur),sur=nombre(n.sur);
    if(criteres.length){sur=4;valeur=Math.round(criteres.reduce((s,c)=>s+4*c.valeur/c.sur,0)/criteres.length*4)/4}
    if(!(sur>0&&valeur>=0&&valeur<=sur))return null;
    return {intitule:n.intitule?String(n.intitule):'',matiere:n.matiere,valeur,sur,
      commentaire:n.commentaire?String(n.commentaire):'',date:DATE.test(n.date||'')?n.date:null,
      competences:valides(n.competences),criteres};
  }

  // [{id, ok}] : ok entre 0 et 1.
  function preuvesNote(n){
    const cr=(n&&Array.isArray(n.criteres)?n.criteres:[]).filter(c=>(c.competences||[]).length);
    if(cr.length)return cr.flatMap(c=>c.competences.map(id=>({id,ok:c.valeur/(c.sur||4)})));
    return ((n&&n.competences)||[]).map(id=>({id,ok:n.valeur/n.sur}));
  }

  /* Les évaluations notées par critère ne vont pas dans « Mes notes » : elles servent au suivi.
     Elles sont gardées sur la leçon : lecon.evaluations = [{intitule, date, criteres}].
     preuvesLecon(l) : [{id, ok, date, intitule, nom, valeur, sur}], un élément par objectif de chaque critère. */
  function preuvesLecon(l){
    return ((l&&Array.isArray(l.evaluations))?l.evaluations:[]).flatMap(e=>(e.criteres||[]).flatMap(c=>(c.competences||[]).map(id=>
      ({id,ok:c.valeur/(c.sur||4),date:e.date||l.date,intitule:e.intitule||l.titre,nom:c.nom,valeur:c.valeur,sur:c.sur||4}))));
  }
  // Ajoute une évaluation à la liste d'une leçon, sans doublon (même intitulé, même date).
  function ajouterEvaluation(liste,e){
    const autres=(Array.isArray(liste)?liste:[]).filter(x=>!(x.intitule===e.intitule&&x.date===e.date));
    return [...autres,e].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  }

  /* Les évaluations de toutes les leçons, pour « Mes notes » : la plus récente d'abord.
     [{intitule, date, createdAt, matiere, leconId, leconTitre, criteres, valeur, sur}] : valeur sur 4, la moyenne des niveaux,
     sert aux étoiles comme une note. */
  function evaluationsLecons(lecons){
    return (Array.isArray(lecons)?lecons:[]).flatMap(l=>(Array.isArray(l&&l.evaluations)?l.evaluations:[]).map(e=>
      ({intitule:e.intitule||l.titre,date:e.date||l.date,createdAt:e.createdAt,matiere:l.matiere,leconId:l.id,leconTitre:l.titre,criteres:e.criteres||[],
        valeur:(e.criteres||[]).length?e.criteres.reduce((s,c)=>s+4*c.valeur/(c.sur||4),0)/e.criteres.length:0,sur:4})))
      .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  }

  /* Pour les blasons : les 4 sur 4 parmi des notes et des évaluations ({valeur, sur, date, createdAt, matiere}), dans l'ordre des dates.
     serie : le plus grand nombre de 4 sur 4 d'affilée, même si la série est finie ; total ; matieres : combien de matières en ont un ;
     remontee : un 4 sur 4 obtenu après un résultat de 2 sur 4 ou moins dans la même matière. Une évaluation vaut 4 si tous ses critères sont à 4. */
  function palmaresNotes(notes){
    const ns=(Array.isArray(notes)?notes:[]).filter(n=>n&&n.sur>0)
      .sort((a,b)=>String(a.date).localeCompare(String(b.date))||(a.createdAt||0)-(b.createdAt||0));
    const matieres=new Set(),basses=new Set();let serie=0,cours=0,total=0,remontee=false;
    for(const n of ns){
      const p=n.valeur/n.sur;
      if(p>=.999){total++;cours++;serie=Math.max(serie,cours);matieres.add(n.matiere);if(basses.has(n.matiere))remontee=true}
      else{cours=0;if(p<=.5)basses.add(n.matiere)}
    }
    return {serie,total,matieres:matieres.size,remontee};
  }

  /* Un contrôle passé marque « faite » une leçon du programme qui porte sur les mêmes objectifs.
     controles : [{intitule, date, preuves:[{id, ok}]}] (notes chiffrées et évaluations par critère).
     On garde le contrôle le plus récent qui touche un objectif de la leçon, à partir de la date où la leçon commence (debut).
     Il compte s'il n'y a pas de vrai souci : aucun résultat sous la moitié sur ces objectifs (niveau 1 sur 4, moins de 10/20).
     Rend {intitule, date} ou null. */
  function controleLecon(objectifs,controles,debut){
    const obj=new Set(objectifs||[]);
    const vus=(Array.isArray(controles)?controles:[]).filter(c=>c&&DATE.test(c.date||'')&&(!debut||c.date>=debut))
      .map(c=>({c,p:(c.preuves||[]).filter(x=>obj.has(x.id))})).filter(x=>x.p.length)
      .sort((a,b)=>String(b.c.date).localeCompare(String(a.c.date)));
    const d=vus[0];
    return d&&d.p.every(x=>x.ok>=.5)?{intitule:d.c.intitule||'',date:d.c.date}:null;
  }

  const texteCriteres=n=>(n&&n.criteres||[]).map(c=>`${c.nom} ${String(c.valeur).replace('.',',')}`).join(' · ');

  global.normNote=normNote;
  global.preuvesNote=preuvesNote;
  global.texteCriteres=texteCriteres;
  global.preuvesLecon=preuvesLecon;
  global.ajouterEvaluation=ajouterEvaluation;
  global.evaluationsLecons=evaluationsLecons;
  global.palmaresNotes=palmaresNotes;
  global.controleLecon=controleLecon;
})(globalThis);
