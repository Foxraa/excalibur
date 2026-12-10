/* Le lien entre une leçon du cahier et celles du programme, pour clore la première avec les secondes.
   On compte les objectifs du programme en commun, dans la même matière. La leçon principale est celle qui en partage le plus ;
   à égalité, elles comptent toutes (une dictée travaille les accords et les homophones : il faut les deux).
   Un lien trop faible est écarté : il faut au moins la moitié des objectifs que la leçon du cahier a dans sa matière. */
(function(global){
  function leconsLiees(lecon,programme){
    const obj=new Set(((lecon&&lecon.competences)||[]).filter(id=>String(id).startsWith(lecon.matiere+'-')));
    if(!obj.size)return [];
    const n=(programme||[]).filter(c=>c.matiere===lecon.matiere).map(c=>({c,n:new Set((c.objectifs||[]).filter(id=>obj.has(id))).size}));
    const max=Math.max(0,...n.map(x=>x.n));
    return max&&max*2>=obj.size?n.filter(x=>x.n===max).map(x=>x.c):[];
  }
  /* Close quand toutes ses leçons liées le sont. dateCloture(c) rend la date de clôture d'une leçon du programme, ou null.
     Une leçon du cahier faite après cette date reste ouverte : c'est du nouveau travail, pas encore révisé.
     Rend {date, lecons} ou null. */
  function clotureCahier(lecon,programme,dateCloture){
    const lecons=leconsLiees(lecon,programme);if(!lecons.length)return null;
    const dates=lecons.map(dateCloture);
    return dates.every(d=>d&&(!lecon.date||d>=lecon.date))?{date:dates.sort().pop(),lecons}:null;
  }
  Object.assign(global,{leconsLiees,clotureCahier});
})(globalThis);
