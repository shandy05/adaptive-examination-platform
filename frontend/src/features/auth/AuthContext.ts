
import { useContext } from 'react'

import {
  AuthContext,
} from './authContextStore'

export {
  AuthProvider,
} from './AuthProvider'

export type {
  AuthContextType,
} from './authContextStore'

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth must be used within an AuthProvider',
    )
  }

  return context
}
