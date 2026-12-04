import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { mySentLinks, type SendProblem, type SentLink } from './sendRecipe';

/**
 * The account's sent recipes, asked from the server each time the screen shows (`enabled` false while signed out).
 * `links` is null until they are here (or when they couldn't be loaded, then `problem` says why); `reload` asks again
 * after a link was stopped.
 */
export function useSentLinks(enabled: boolean) {
  const [links, setLinks] = useState<SentLink[] | null>(null);
  const [problem, setProblem] = useState<SendProblem | null>(null);

  const reload = useCallback(() => {
    if (!enabled) return;
    mySentLinks().then((answer) => {
      if (answer.links) setLinks(answer.links);
      setProblem(answer.problem);
    });
  }, [enabled]);

  useFocusEffect(reload);
  return { links: enabled ? links : null, problem, reload };
}
