import { createContext, useContext } from 'react';

/** Indica si hay que mostrar la pantalla de bienvenida (primera apertura). */
export const AppStartContext = createContext({ needsIntro: false, finishIntro: async () => {} });
export const useAppStart = () => useContext(AppStartContext);
