import { config } from '../lib/config'
import { liveApi } from './liveApi'
import { isSample, mockApi } from './mockApi'

export const api = config.mock ? mockApi : liveApi
export const serviceFor = (id: string) => (isSample(id) ? mockApi : api)
