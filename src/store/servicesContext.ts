import { createContext } from 'react'
import type { CircleApi } from '../lib/api/types'
import type { CircleRealtime } from '../lib/realtime/types'
import type { Viewer } from '../lib/viewer'

export type Services = { api: CircleApi; realtime: CircleRealtime; viewer: Viewer }

export const ServicesContext = createContext<Services | null>(null)
