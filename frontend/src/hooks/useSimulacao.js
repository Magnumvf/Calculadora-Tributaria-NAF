import { createContext, useContext } from "react";

export const SimulacaoContext = createContext(null);

export default function useSimulacao() {
  return useContext(SimulacaoContext);
}
