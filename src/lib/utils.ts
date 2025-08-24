import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import Plausible from 'plausible-tracker'

const { trackEvent: plausibleTrack } = Plausible({
  domain: import.meta.env.VITE_PLAUSIBLE_DOMAIN,
  apiHost: import.meta.env.VITE_PLAUSIBLE_API_HOST
})

export function trackEvent(eventName: string, props?: Record<string, any>) {
  plausibleTrack(eventName, { props })
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
