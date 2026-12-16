export interface Audience {
  community: boolean
  linguistic: boolean
}

/** Qui écoutera la contribution : dépend uniquement des autorisations accordées. */
export function audienceText(a: Audience, sent: boolean): string {
  const lead = sent ? 'Ta réponse' : 'Si tu l’envoies, ta réponse'
  if (a.community && a.linguistic) return `${lead} sera écoutée par d'autres joueurs, puis vérifiée par un linguiste.`
  if (a.community)
    return `${lead} sera écoutée par d'autres joueurs. Sans ton accord pour la vérification par un linguiste, elle ne pourra pas être validée.`
  if (a.linguistic) return `${lead} sera vérifiée par un linguiste.`
  return sent
    ? 'Ta réponse est conservée de façon privée : personne ne l’écoute sans ton accord.'
    : 'Si tu l’envoies, ta réponse sera conservée de façon privée : personne ne l’écoutera sans ton accord.'
}
