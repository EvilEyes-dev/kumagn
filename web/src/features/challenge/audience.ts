export interface Audience {
  community: boolean
  linguistic: boolean
}

/**
 * Ce que devient la réponse, dit simplement : avant l'envoi (une invitation),
 * puis après (où elle part, et où la suivre). Dépend uniquement des
 * autorisations accordées.
 */
export function audienceText(a: Audience, sent: boolean): string {
  const guardians = 'les Gardiens des voix'
  if (a.community && a.linguistic) {
    return sent
      ? `Ta réponse part chez ${guardians}, puis chez un linguiste. Suis son parcours dans ta Collection.`
      : `Elle te plaît ? Envoie-la : ${guardians} l'écouteront, puis un linguiste la validera.`
  }
  if (a.community) {
    return sent
      ? `Ta réponse part chez ${guardians}. Sans ton accord pour la validation linguistique, elle ne pourra pas être validée.`
      : `Elle te plaît ? Envoie-la : ${guardians} l'écouteront. Sans ton accord pour la validation linguistique, elle ne pourra pas être validée.`
  }
  if (a.linguistic) {
    return sent
      ? 'Ta réponse part chez un linguiste, qui la validera. Suis son parcours dans ta Collection.'
      : "Elle te plaît ? Envoie-la : un linguiste l'écoutera pour la valider."
  }
  return sent
    ? 'Ta réponse est conservée de façon privée : personne ne l’écoute sans ton accord.'
    : 'Elle te plaît ? Envoie-la : elle restera privée, personne ne l’écoutera sans ton accord.'
}
