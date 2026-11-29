import { createContext, useContext, type ReactNode } from 'react';
import type { TargetRef } from '@doru/core/model';

type TargetOpener = (target: TargetRef) => void;

const TargetNavigationContext = createContext<TargetOpener | undefined>(undefined);

/** Makes target chips openable from the current editor tab. */
export function TargetNavigationProvider({ openTarget, children }: { openTarget: TargetOpener; children: ReactNode }) {
  return <TargetNavigationContext.Provider value={openTarget}>{children}</TargetNavigationContext.Provider>;
}

/** The target opener of the current editor, or undefined outside a provider. */
export function useTargetOpener(): TargetOpener | undefined {
  return useContext(TargetNavigationContext);
}
