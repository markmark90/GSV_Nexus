import { useEffect, useState } from 'react'
import { Alert, Box } from '@mui/material'
import { apiFetch } from './api/apiClient'
import AppHeader from './components/AppHeader'
import ApplicationsPage from './pages/ApplicationsPage'
import DashboardPage from './pages/DashboardPage'
import DmsPage from './pages/DmsPage'
import LoginPage from './pages/LoginPage'
import PartnersPage from './pages/PartnersPage'
import UsersPage from './pages/UsersPage'
import type { AppView, LocalUser } from './types/auth'
import './styles/layout.css'
import './styles/responsive.css'

function App() {
  const [activeView, setActiveView] = useState<AppView>('apps')
  const [activeDmsSection, setActiveDmsSection] = useState('Ulazna pošta')
  const [currentUser, setCurrentUser] = useState<LocalUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authSetupNeeded, setAuthSetupNeeded] = useState(false)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    void Promise.all([
      apiFetch('/api/auth/me'),
      apiFetch('/api/auth/status'),
    ])
      .then(async ([meResponse, statusResponse]) => {
        if (meResponse.ok) setCurrentUser(await meResponse.json() as LocalUser)
        if (statusResponse.ok) {
          const status = await statusResponse.json() as { hasAccounts: boolean }
          setAuthSetupNeeded(!status.hasAccounts)
        }
      })
      .catch(() => setAuthError('API nije dostupan. Provjerite je li poslužitelj pokrenut.'))
      .finally(() => setAuthLoading(false))
  }, [])

  const handleAuthenticated = (user: LocalUser) => {
    setCurrentUser(user)
    setAuthError('')
    setActiveView('apps')
  }

  const handleLogout = async () => {
    setAuthError('')
    try {
      const response = await apiFetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) throw new Error('Odjava nije uspjela.')
      setCurrentUser(null)
      setActiveView('apps')
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Odjava nije uspjela.')
    }
  }

  const openDashboard = () => {
    if (currentUser?.isAdministrator || currentUser?.applicationPermissions.includes('dashboard')) {
      setActiveView('dashboard')
    }
  }

  const openDms = (section = 'Ulazna pošta') => {
    if (currentUser?.isAdministrator || currentUser?.applicationPermissions.includes('dms')) {
      setActiveDmsSection(section)
      setActiveView('dms')
    }
  }

  const openUsers = () => {
    if (currentUser?.isAdministrator) setActiveView('users')
  }

  const openPartners = () => {
    if (currentUser?.isAdministrator || currentUser?.applicationPermissions.includes('partners')) {
      setActiveView('partners')
    }
  }

  if (authLoading || !currentUser) {
    return (
      <LoginPage
        authLoading={authLoading}
        authSetupNeeded={authSetupNeeded}
        authError={authError}
        onAuthenticated={handleAuthenticated}
      />
    )
  }

  return (
    <Box className={activeView === 'apps' ? 'app-shell launcher-shell' : 'app-shell application-shell'}>
      <Box className="main-shell">
        <AppHeader
          activeView={activeView}
          currentUser={currentUser}
          onBackToApps={() => setActiveView('apps')}
          onLogout={() => void handleLogout()}
          onManageUsers={openUsers}
        />
        <Box component="main" className="content">
          {authError && <Alert severity="error" sx={{ mb: 2 }}>{authError}</Alert>}
          {activeView === 'apps' && (
            <ApplicationsPage
              currentUser={currentUser}
              onOpenDashboard={openDashboard}
              onOpenDms={openDms}
              onOpenUsers={openUsers}
              onOpenPartners={openPartners}
            />
          )}
          {activeView === 'dashboard' && (
            <DashboardPage onBackToApps={() => setActiveView('apps')} />
          )}
          {activeView === 'dms'
            && (currentUser.isAdministrator || currentUser.applicationPermissions.includes('dms')) && (
            <DmsPage
              currentUser={currentUser}
              activeSection={activeDmsSection}
              onSectionChange={setActiveDmsSection}
              onSessionExpired={() => {
                setCurrentUser(null)
              }}
            />
          )}
          {activeView === 'users' && currentUser.isAdministrator && (
            <UsersPage currentUserId={currentUser.id} />
          )}
          {activeView === 'partners'
            && (currentUser.isAdministrator || currentUser.applicationPermissions.includes('partners')) && (
            <PartnersPage />
          )}
        </Box>
      </Box>
    </Box>
  )
}

export default App
