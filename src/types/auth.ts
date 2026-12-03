export type LocalUser = {
  id: string
  userName: string
  displayName: string
  hasUraPermission: boolean
  isAdministrator: boolean
  isActive: boolean
  applicationPermissions: string[]
}

export type AppView = 'apps' | 'dashboard' | 'dms' | 'users' | 'partners'
