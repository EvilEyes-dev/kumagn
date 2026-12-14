export function DataLimitsPage() {
  return (
    <div className="max-w-3xl space-y-10">
      <header>
        <h1 className="font-susu text-3xl font-bold sm:text-4xl">Données, licences et limites</h1>
        <p className="mt-2 text-slate">Ce que fait ce prototype, d'où viennent ses données, et ce qu'il ne fait pas.</p>
      </header>

      <section className="space-y-3">
        <h2 className="font-susu text-2xl font-bold">Ce que fait le prototype</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Il reconnaît 20 expressions soussou prononcées au micro et affiche leur équivalent français.</li>
          <li>
            Il affiche la forme soussou des 21 expressions du lexique et fait entendre un vrai locuteur natif pour les 20
            qui ont des enregistrements. <span lang="sus" className="font-susu">fouyan</span> (zéro), ajouté par l'équipe,
            n'a pas encore d'enregistrement et n'est pas reconnu au micro.
          </li>
          <li>Hors des 20 expressions enregistrées, il doit répondre « non reconnue » ; ce rejet reste imparfait (voir Résultats).</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-susu text-2xl font-bold">Ce qu'il ne fait pas</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Il ne traduit pas de conversations ni de phrases libres, dans aucun sens.</li>
          <li>Il ne synthétise aucune voix : tous les sons soussou entendus sont des enregistrements réels.</li>
          <li>Il n'utilise ni modèle de langue ni modèle de reconnaissance généraliste : son seul modèle entraîné est un petit classifieur sur 20 expressions.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-susu text-2xl font-bold">Méthode</h2>
        <p>
          Les sons sont décrits par des coefficients MFCC, puis comparés par alignement temporel (DTW) aux
          enregistrements de 22 locuteurs de référence.
        </p>
        <p>
          Deux systèmes ont été évalués. Le premier choisit l'expression la plus proche, sans entraînement. Le second
          est un petit modèle entraîné (régression logistique) qui apprend, à partir de ces mêmes comparaisons, à
          reconnaître les 20 expressions et une classe « inconnu » construite avec des énoncés d'autres langues. Il
          rejette mieux ce qui n'est pas dans le vocabulaire. Le système utilisé est indiqué sous chaque résultat.
        </p>
        <p>
          Les locuteurs sont répartis en trois groupes disjoints : références et entraînement, réglages, et test final,
          évalué une seule fois par système.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-susu text-2xl font-bold">Source des données</h2>
        <p>
          <cite>West African Virtual Assistant Speech Recognition Corpus</cite> (OpenSLR 106). Moussa Doumbouya,
          Lisa Einstein et Chris Piech, « Using Radio Archives for Low-Resource Speech Recognition: Towards an
          Intelligent Virtual Assistant for Illiterate Users », <i>AAAI 2021</i>.
        </p>
        <p>
          Licence{' '}
          <a className="underline decoration-mango decoration-2 underline-offset-2" href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">
            Creative Commons BY-SA 4.0
          </a>
          . Utilisé sans modification des enregistrements. Nos ajouts (répartition des locuteurs, lexique, résultats)
          sont diffusés sous la même licence. Source :{' '}
          <span className="break-all">https://www.openslr.org/106/</span>
        </p>
        <p className="text-slate">
          Le corpus compte 2 098 enregistrements soussou de 43 locuteurs ; seuls 7 ont le soussou pour langue
          maternelle.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-susu text-2xl font-bold">Limites connues</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Vocabulaire fermé : 20 expressions reconnues au micro, issues d'un assistant téléphonique.</li>
          <li>
            Le texte et le sens des 21 expressions ont été vérifiés par le porteur du projet, locuteur du soussou. Les
            enregistrements du corpus n'ont pas encore été écoutés un par un par l'équipe : chaque expression indique
            séparément ces deux statuts. Une correction a été apportée au corpus : <span lang="sus" className="font-susu">sese</span> y est traduit par « zéro », mais signifie
            « rien ». Le modèle reconnaît le mot prononcé <span lang="sus" className="font-susu">sese</span> ; seule sa
            traduction a changé. Les résultats mesurés ne sont pas affectés.
          </li>
          <li>
            Le mot soussou pour « zéro », <span lang="sus" className="font-susu">fouyan</span>, n'existe pas dans le
            corpus : il ne sera reconnu qu'après avoir été enregistré, intégré à l'entraînement et évalué.
          </li>
          <li>
            Le rejet a été mesuré sur des énoncés d'autres langues (maninka, pular, français) et des prénoms, pas sur
            des phrases soussou inconnues : en conditions réelles, il peut être moins bon.
          </li>
          <li>Les résultats pour les locuteurs natifs reposent sur seulement 2 personnes dans le jeu de test.</li>
          <li>Les performances avec d'autres micros, du bruit ou des accents absents du corpus n'ont pas été mesurées.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-susu text-2xl font-bold">Confidentialité</h2>
        <p>
          Les enregistrements faits au micro sont envoyés uniquement au service local de cette machine, analysés,
          puis effacés. Aucun son n'est conservé ni transmis sur Internet.
        </p>
      </section>
    </div>
  )
}
