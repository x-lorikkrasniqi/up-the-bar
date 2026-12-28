import { link, type Route } from '../logic/routes'

export const go = (route: Route) => {
  window.location.hash = link(route)
}

/** Goes to a page without keeping this one in the history. */
export const goInstead = (route: Route) => window.location.replace(link(route))
