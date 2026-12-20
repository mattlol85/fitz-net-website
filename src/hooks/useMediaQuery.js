import { useEffect, useState } from 'react';

const matches = (query) => window.matchMedia?.(query)?.matches ?? false;

/** Whether a media query matches, kept current as the window changes. Use the queries in constants/breakpoints.js. */
export default function useMediaQuery(query) {
  const [value, setValue] = useState(() => matches(query));

  useEffect(() => {
    const mql = window.matchMedia?.(query);
    if (!mql) return undefined;
    const update = () => setValue(mql.matches);
    update();
    mql.addEventListener?.('change', update);
    return () => mql.removeEventListener?.('change', update);
  }, [query]);

  return value;
}
