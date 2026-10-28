// Náhrada react-router-dom pro referenční render.
//
// Proč ne instalace balíčku: repozitář má jen závislosti, které appka opravdu
// používá, a referenční stránka je dev artefakt. Upstream skrz router jen čte
// aktuální cestu (useLocation) a odkazuje (Link), takže stačí tohle minimum.
// Navigace nic nedělá: referent je statický snímek jedné stránky.
import { createContext, useContext } from "react";

const LocationContext = createContext({ pathname: "/", search: "", hash: "", key: "memory" });

export function MemoryRouter({ children, initialEntries = ["/"] }) {
  const pathname = typeof initialEntries[0] === "string" ? initialEntries[0] : "/";
  const value = { pathname, search: "", hash: "", key: "memory" };
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocation() {
  return useContext(LocationContext);
}

export function useHistory() {
  const location = useContext(LocationContext);
  return { location, push() {}, replace() {}, go() {} };
}

export function Link({ to = "/", children, ...rest }) {
  return (
    <a href={`#${to}`} {...rest}>
      {children}
    </a>
  );
}

export const NavLink = Link;

export default { MemoryRouter, Link, NavLink, useLocation, useHistory };
