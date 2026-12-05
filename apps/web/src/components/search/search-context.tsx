'use client';

import { createContext, useContext } from 'react';

const Ctx = createContext<{ searchId?: string }>({});
export const SearchContextProvider = ({
  searchId,
  children,
}: {
  searchId?: string;
  children: React.ReactNode;
}) => <Ctx.Provider value={{ searchId }}>{children}</Ctx.Provider>;
export const useSearchContext = () => useContext(Ctx);
