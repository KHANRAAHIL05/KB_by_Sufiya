import {createContext,useContext,type ReactNode} from 'react';
export const OwnerContext=createContext(false);
export function Owner({children}:{children:ReactNode}){
  return useContext(OwnerContext)? <>{children}</>:null;
}
