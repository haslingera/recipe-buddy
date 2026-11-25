import { useEffect, useState } from 'react';

import { useRecipeRepository } from '@/db';

/** Where to load a recipe's cover photo from: null for a recipe without one, and for a moment while it is looked up. */
export function usePhotoUri(imagePath: string | null): string | null {
  const repository = useRecipeRepository();
  const [loaded, setLoaded] = useState<{ path: string; uri: string | null } | null>(null);

  useEffect(() => {
    if (!imagePath) return;
    let active = true;
    repository.photoUrl(imagePath).then((uri) => {
      if (active) setLoaded({ path: imagePath, uri });
    });
    return () => {
      active = false;
    };
  }, [repository, imagePath]);

  // Only a result for the photo asked for counts, so a changed path never shows the previous photo
  return imagePath && loaded?.path === imagePath ? loaded.uri : null;
}
